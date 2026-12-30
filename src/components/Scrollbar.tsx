"use client";

import { useEffect, useRef } from "react";

/**
 * A thin scrollbar that floats over the page, so the background reaches the edge of the screen. It shows while the page
 * is moving or the mouse is beside it, and can be dragged. Only for a mouse: phones already have one like it.
 */
export function Scrollbar() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = ref.current!;
    const thumb = bar.firstElementChild as HTMLElement;
    const page = document.documentElement;
    let frame = 0;
    let timer = 0;
    let length = 0;
    let held: { y: number; top: number } | null = null;

    const view = () => window.innerHeight;
    const beyond = () => page.scrollHeight - view(); // how far the page can scroll
    const place = () => {
      frame = 0;
      const left = beyond();
      bar.hidden = left < 2;
      if (bar.hidden) return;
      length = Math.max(44, (view() * view()) / page.scrollHeight);
      thumb.style.height = `${length}px`;
      thumb.style.transform = `translateY(${(Math.min(1, Math.max(0, window.scrollY / left)) * (view() - length)).toFixed(1)}px)`;
    };
    const update = () => { frame ||= requestAnimationFrame(place); };
    const scroll = () => {
      update();
      bar.dataset.moving = "";
      clearTimeout(timer);
      timer = window.setTimeout(() => { delete bar.dataset.moving; }, 900);
    };
    const press = (e: PointerEvent) => {
      if (e.button) return;
      e.preventDefault(); // or it would select the text it passes
      if (e.target !== thumb) {
        window.scrollBy({ top: Math.sign(e.clientY - thumb.getBoundingClientRect().top) * view() * 0.9 });
        return;
      }
      held = { y: e.clientY, top: window.scrollY };
      bar.setPointerCapture(e.pointerId);
      bar.dataset.held = "";
    };
    const drag = (e: PointerEvent) => {
      if (held) window.scrollTo({ top: held.top + ((e.clientY - held.y) / (view() - length)) * beyond(), behavior: "instant" });
    };
    const release = () => {
      held = null;
      delete bar.dataset.held;
    };

    place();
    const sized = new ResizeObserver(update); // the page grows when a job is opened
    sized.observe(document.body);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", update);
    bar.addEventListener("pointerdown", press);
    bar.addEventListener("pointermove", drag);
    bar.addEventListener("lostpointercapture", release);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      sized.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", update);
      bar.removeEventListener("pointerdown", press);
      bar.removeEventListener("pointermove", drag);
      bar.removeEventListener("lostpointercapture", release);
    };
  }, []);

  return <div ref={ref} className="scrollbar" aria-hidden="true" hidden><span /></div>;
}
