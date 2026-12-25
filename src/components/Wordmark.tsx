"use client";

import { useEffect, useRef } from "react";
import { onTheme } from "./clock";
import { noise } from "./noise";

const GLYPHS = ".:-=+*x%#@";
const FRAME = 50; // ms

type Cell = { x: number; y: number; cover: number; grain: number };
type Ripple = { x: number; y: number; born: number };

/**
 * A faint word built from small characters. It stays quiet until touched: the pointer pushes the characters
 * aside like water, and clicking sends out a ring.
 */
export function Wordmark({ text }: { text: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stamps = document.createElement("canvas"); // every glyph, drawn once
    let cells: Cell[] = [];
    let cols = 0;
    let rows = 0;
    let size = 8; // one cell, in device pixels
    let near = false; // nothing is worked out until it's about to be seen
    let visible = false;
    let greeted = false;
    let timer = 0;
    let frame = 0;
    let presence = 0; // eases in while the pointer is over the word
    let pointer: { x: number; y: number } | null = null;
    const at = { x: 0, y: 0 }; // trails the pointer a little
    const ripples: Ripple[] = [];

    const draw = () => {
      const now = performance.now() / 1000;
      const t = still.matches ? 0 : now;
      if (pointer) {
        const ease = presence < 0.05 ? 1 : 0.35;
        at.x += (pointer.x - at.x) * ease;
        at.y += (pointer.y - at.y) * ease;
      }
      presence += ((pointer ? 1 : 0) - presence) * 0.14;
      while (ripples.length && now - ripples[0].born > 1.6) ripples.shift();

      const reach = cols * 0.13;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const c of cells) {
        let tone = 0.2 + noise(c.x * 0.07 + t * 0.22, c.y * 0.12 - t * 0.12) * 0.5 + c.grain * 0.12;

        let dx = 0;
        let dy = 0;
        if (presence > 0.02) {
          const ax = c.x - at.x;
          const ay = c.y - at.y;
          const d = Math.hypot(ax, ay);
          if (d < reach * 1.5) {
            // Hollow under the pointer, a bright crest around it
            const push = Math.exp(-((d / (reach * 0.55)) ** 2)) * presence;
            const crest = Math.exp(-(((d - reach * 0.75) / (reach * 0.3)) ** 2)) * presence;
            dx += (ax / (d + 1)) * push * 3.2;
            dy += (ay / (d + 1)) * push * 3.2;
            tone += crest * 0.6 - push * 0.45;
          }
        }
        for (const r of ripples) {
          const age = now - r.born;
          if (age < 0) continue;
          const ax = c.x - r.x;
          const ay = c.y - r.y;
          const d = Math.hypot(ax, ay);
          const ring = Math.exp(-(((d - age * cols * 0.6) / 4) ** 2)) * (1 - age / 1.6);
          tone += ring;
          dx += (ax / (d + 1)) * ring * 1.6;
          dy += (ay / (d + 1)) * ring * 1.6;
        }

        tone = Math.min(0.999, Math.max(0, tone * (0.55 + c.cover * 0.45) * Math.min(1, 0.4 + Math.abs(c.y / rows - 0.38) * 2.6))); // dimmer behind the links
        const glyph = Math.floor(Math.min(0.75, tone) * GLYPHS.length) * size;
        ctx.globalAlpha = Math.min(1, 0.13 + tone * 0.12 + Math.max(0, tone - 0.55) * 0.5);
        ctx.drawImage(stamps, glyph, 0, size, size, Math.round((c.x + dx * 0.5) * size), Math.round((c.y + dy * 0.5) * size), size, size);
      }
    };

    const build = () => {
      if (!near) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const cell = width < 440 ? 3.6 : width < 700 ? 5 : width / 112;
      size = Math.max(4, Math.round(cell * Math.min(window.devicePixelRatio || 1, 2)));
      cols = Math.floor(width / cell);
      rows = Math.floor(height / cell);
      canvas.width = cols * size;
      canvas.height = rows * size;

      stamps.width = GLYPHS.length * size;
      stamps.height = size;
      const s = stamps.getContext("2d")!;
      s.font = `700 ${size * 1.35}px ui-monospace, Consolas, monospace`;
      s.textAlign = "center";
      s.textBaseline = "middle";
      s.fillStyle = getComputedStyle(canvas).color;
      [...GLYPHS].forEach((g, i) => s.fillText(g, (i + 0.5) * size, 0.5 * size));

      // Draw the word at one pixel per cell, stretched so its ink runs from one edge of the column to the other
      const mask = document.createElement("canvas");
      mask.width = cols;
      mask.height = rows;
      const m = mask.getContext("2d", { willReadFrequently: true })!;
      m.font = `700 100px ${getComputedStyle(document.body).fontFamily}`;
      m.fontKerning = "none";
      m.letterSpacing = "7px";
      const ink = m.measureText(text);
      const scale = Math.min(cols / (ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight), rows / (ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent));
      m.setTransform(scale, 0, 0, scale, 0, 0);
      m.fillText(text, ink.actualBoundingBoxLeft, ink.actualBoundingBoxAscent);
      const data = m.getImageData(0, 0, cols, rows).data;
      cells = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const cover = data[(y * cols + x) * 4 + 3] / 255;
          if (cover > 0.35) cells.push({ x, y, cover, grain: Math.random() - 0.5 });
        }
      }
      draw();
    };

    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    const loop = () => {
      draw();
      timer = window.setTimeout(() => { frame = requestAnimationFrame(loop); }, FRAME);
    };
    const start = () => {
      stop();
      if (visible && !document.hidden && !still.matches) frame = requestAnimationFrame(loop);
    };
    const locate = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const inside = e.clientX > box.left - 30 && e.clientX < box.right + 30 && e.clientY > box.top - 10 && e.clientY < box.bottom + 10;
      return inside ? { x: ((e.clientX - box.left) / box.width) * cols, y: ((e.clientY - box.top) / box.height) * rows } : null;
    };
    const move = (e: PointerEvent) => { if (e.pointerType !== "touch") pointer = locate(e); };
    const press = (e: PointerEvent) => {
      const spot = locate(e);
      if (!spot) return;
      if (ripples.length > 3) ripples.shift();
      ripples.push({ ...spot, born: performance.now() / 1000 });
    };
    const leave = () => { pointer = null; };

    const sized = new ResizeObserver(build);
    sized.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      // A ring runs through the word the first time it comes into view
      if (visible && !greeted && !still.matches && rows) {
        greeted = true;
        ripples.push({ x: 0, y: rows * 0.4, born: performance.now() / 1000 + 0.35 });
      }
      start();
    });
    seen.observe(canvas);
    const coming = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near = true;
      coming.disconnect();
      document.fonts.ready.then(build);
    }, { rootMargin: "600px" });
    coming.observe(canvas);
    let recolor = 0;
    const unTheme = onTheme(() => {
      clearTimeout(recolor);
      recolor = window.setTimeout(build, 450); // once the page has finished changing colour
    });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", start);
    still.addEventListener("change", start);
    return () => {
      stop();
      unTheme();
      clearTimeout(recolor);
      sized.disconnect();
      seen.disconnect();
      coming.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", start);
      still.removeEventListener("change", start);
    };
  }, [text]);

  return <canvas ref={ref} className="wordmark" aria-hidden="true" />;
}
