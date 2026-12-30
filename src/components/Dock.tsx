"use client";

import { useEffect, useRef, useState } from "react";

const SECTIONS = [
  { id: "top", label: "Home" },
  { id: "work", label: "Work" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "education", label: "Education" },
];

const RELEASES = ["wheel", "touchmove", "keydown", "pointerdown"]; // any of these may be the reader scrolling

/** Section links that stay at the bottom of the screen. The light pill marks the section being read. */
export function Dock() {
  const [active, setActive] = useState("top");
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const chosen = useRef(false); // a click decides the section until the reader scrolls again

  useEffect(() => {
    let frame = 0;
    const locate = () => {
      frame = 0;
      if (chosen.current) return;
      const view = window.innerHeight;
      const left = document.documentElement.scrollHeight - view - window.scrollY;
      // The reading line sits a third of the way down, and slides to the bottom as the page runs out,
      // so the short sections at the end get their turn.
      const line = view * (0.35 + 0.65 * Math.max(0, 1 - left / (view * 0.6)));
      let current = "top";
      for (const { id } of SECTIONS) {
        const heading = document.getElementById(id);
        if (heading && window.scrollY > 0 && heading.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    const scroll = () => { frame ||= requestAnimationFrame(locate); };
    const release = () => { chosen.current = false; };
    locate();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    for (const type of RELEASES) window.addEventListener(type, release, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      for (const type of RELEASES) window.removeEventListener(type, release);
    };
  }, []);

  useEffect(() => {
    const box = nav.current;
    const mark = pill.current;
    if (!box || !mark) return;
    const place = () => {
      const link = box.querySelector<HTMLElement>("[aria-current]");
      if (!link) return;
      mark.style.width = `${link.offsetWidth}px`;
      mark.style.transform = `translateX(${link.offsetLeft}px)`;
    };
    place();
    const sized = new ResizeObserver(place);
    sized.observe(box);
    return () => sized.disconnect();
  }, [active]);

  return (
    <nav className="dock" aria-label="Sections" ref={nav}>
      <span className="dock-pill" ref={pill} aria-hidden="true" />
      {SECTIONS.map(({ id, label }) => (
        <a key={id} href={`#${id}`} aria-current={id === active ? "true" : undefined} onClick={() => { chosen.current = true; setActive(id); }}>{label}</a>
      ))}
    </nav>
  );
}
