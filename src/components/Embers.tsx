"use client";

import { useEffect, useRef } from "react";
import { onTheme, theme } from "./clock";

// Cooling as they climb. In the light they burn darker than the page, and end as ash.
const COLORS = {
  morning: ["#e2701f", "#c9622f", "#8f8a86"],
  evening: ["#ffc987", "#ff8a4c", "#c24a4a"],
  night: ["#ffc46b", "#ef8a3c", "#a94c2a"],
};
const MAX_PIXELS = 5_000_000; // caps canvas resolution on very large displays

/** A fixed random number, 0 to 1, for each seed. */
const random = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Background: sparks from the campfire rising up the page. They lean away from the pointer. The glow below them is CSS. */
export function Embers() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const pause = touch ? 50 : 26; // ms between frames; easier on phone batteries
    let width = 0;
    let height = 0;
    let frame = 0;
    let timer = 0;
    let last = 0;
    let colors = COLORS[theme()];
    let time = 20; // start with sparks already in the air
    const pointer = { x: -9999, y: -9999 };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const count = Math.round(Math.min(190, 40 + width / 13));
      for (let i = 0; i < count; i++) {
        const life = (time * (0.025 + random(i + 0.4) * 0.045) + random(i + 0.7)) % 1;
        const y = height * (1.03 - life * (0.55 + random(i + 0.2) * 0.5));
        let x = random(i) * width + Math.sin(time * 0.5 + i * 2.1 + life * 7) * 22;
        const dx = x - pointer.x;
        x += Math.sign(dx) * Math.exp(-(dx * dx + (y - pointer.y) ** 2) / 9000) * 26;
        const size = random(i + 0.9) > 0.75 ? 3 : 2;
        ctx.fillStyle = colors[life < 0.35 ? 0 : life < 0.7 ? 1 : 2];
        ctx.globalAlpha = Math.sin(Math.min(1, life * 1.08) * Math.PI) * (0.6 + 0.4 * Math.sin(time * 3 + i * 5) ** 2);
        ctx.fillRect(x, y, size, size);
      }
    };

    const loop = (now: number) => {
      time += Math.min(0.1, (now - last) / 1000);
      last = now;
      draw();
      timer = window.setTimeout(() => { frame = requestAnimationFrame(loop); }, pause);
    };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    const start = () => {
      stop();
      if (still.matches || document.hidden) return draw();
      last = performance.now();
      frame = requestAnimationFrame(loop);
    };
    const resize = () => {
      // The stylesheet makes the canvas as tall as the screen gets once a phone's address bar has slid away,
      // so it always reaches the bottom, and the sparks hold steady while the bar moves.
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h || (w === width && h === height)) return;
      width = w;
      height = h;
      const ratio = Math.min(touch ? 1 : 2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (w * h)));
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };

    const recolor = () => {
      colors = COLORS[theme()];
      draw();
    };

    resize();
    start();
    const unTheme = onTheme(recolor);
    window.addEventListener("resize", resize);
    if (!touch) window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", start);
    still.addEventListener("change", start);
    return () => {
      stop();
      unTheme();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", start);
      still.removeEventListener("change", start);
    };
  }, []);

  return <canvas ref={ref} className="embers" aria-hidden="true" />;
}
