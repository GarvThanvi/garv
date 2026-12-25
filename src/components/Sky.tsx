"use client";

import { useEffect, useRef } from "react";
import { moment, onTurn } from "./clock";
import { paintDisc, paintPageSky } from "./daylight";
import { dither } from "./dither";
import { type Body, bodies, findStage } from "./orbit";
import { glSky, type PageSky } from "./skygl";

const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/**
 * While the earth turns, the banner's sky fills the whole page: the light changes, the stars wheel, and the sun and moon
 * pass between the banner and the page (see orbit.ts). It clears again when the new part of the day has settled.
 */
export function Sky() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const [canvas, ...discs] = ref.current!.querySelectorAll("canvas");
    let paint: PageSky | null = null;
    let lost = false;
    /** Uses the graphics chip, or the processor where that's not possible. */
    const prepare = () => {
      if (paint || lost) return;
      paint = glSky(canvas);
      const ctx = paint ? null : canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      paint = (hour, trail, up) => {
        paintPageSky(ctx, canvas.width, canvas.height, hour, trail, up);
        const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
        dither(picture.data, canvas.width);
        ctx.putImageData(picture, 0, 0);
      };
    };
    // Phones may take the graphics chip back while the page is in the background
    const lose = (e: Event) => {
      e.preventDefault();
      paint = null;
      lost = true;
    };
    const regain = () => {
      lost = false;
      prepare();
    };
    canvas.addEventListener("webglcontextlost", lose);
    canvas.addEventListener("webglcontextrestored", regain);
    const early = window.setTimeout(prepare, 2500); // ready before it's needed, but out of the way of the page loading
    const touch = window.matchMedia("(pointer: coarse)").matches;
    let frame = 0;
    let strength = 0;
    let pixel = 4;

    const drawn = new Map<HTMLCanvasElement, string>(); // what each disc shows, so it's only redrawn when that changes

    /** Draws a body in the banner's own pixels, on the banner's own grid, so it lines up as it crosses the edge. */
    const drawDisc = (disc: HTMLCanvasElement, body: Body | undefined) => {
      if (!body) {
        disc.style.opacity = "0";
        return;
      }
      const stage = findStage();
      const unit = stage.scale * 2; // one banner pixel on screen
      const x = Math.round(((body.x - stage.x) / unit) * 2) / 2;
      const y = Math.round(((body.y - stage.y) / unit) * 2) / 2;
      const r = Math.round((body.r / unit) * 8) / 8;
      const left = Math.floor((x - r - 1) / 4) * 4; // the dither repeats every four pixels
      const top = Math.floor((y - r - 1) / 4) * 4;
      const size = Math.ceil((r * 2 + 6) / 4) * 4;
      const shows = [body.sun, x - left, y - top, r, size, unit, Math.round(body.low * 24)].join();
      if (drawn.get(disc) !== shows) {
        drawn.set(disc, shows);
        if (disc.width !== size || disc.style.width !== `${size * unit}px`) {
          disc.width = disc.height = size;
          disc.style.width = disc.style.height = `${size * unit}px`;
        }
        const c = disc.getContext("2d", { willReadFrequently: true })!;
        c.clearRect(0, 0, size, size);
        paintDisc(c, { ...body, x: x - left, y: y - top, r });
        const picture = c.getImageData(0, 0, size, size);
        dither(picture.data, size);
        c.putImageData(picture, 0, 0);
      }
      disc.style.transform = `translate(${stage.x + left * unit}px, ${stage.y + top * unit}px)`;
      // Dims behind the words, but not until it's well clear of the banner
      const column = 1 - smooth((Math.abs(body.x - stage.w / 2) - 280 * stage.scale) / 90);
      const clear = smooth((body.y - stage.y - 156 * stage.scale) / 110);
      disc.style.opacity = String(body.lifted * (1 - 0.45 * column * clear));
    };

    /** On phones, whatever is below the screen is skipped while the sky moves. Its height is held, so nothing shifts. */
    const parts = [...document.querySelectorAll<HTMLElement>("main > section, footer")];
    const rest = (on: boolean) => {
      if (!touch) return;
      const heights = on ? parts.map((part) => part.offsetHeight) : [];
      parts.forEach((part, i) => {
        part.style.containIntrinsicSize = on ? `${heights[i]}px` : "";
        part.style.contentVisibility = on ? "auto" : "";
      });
    };

    const draw = () => {
      const { hour, trail, t, turning } = moment();
      const up = turning ? bodies(hour) : [];
      discs.forEach((disc, i) => drawDisc(disc, up[i]));
      const falling = 1 - smooth((t - 0.76) / 0.24);
      // Rises from where it is, so pressing again half way doesn't blink
      strength = turning ? Math.min(falling, Math.max(strength, smooth(t / 0.16))) : 0;
      if (!turning) {
        canvas.style.opacity = "0";
        // What was skipped takes on its new colours first, while fades are still off
        rest(false);
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            frame = 0;
            if (moment().turning) start();
            else delete document.documentElement.dataset.turning;
          });
        });
        return;
      }
      frame = requestAnimationFrame(draw);
      // On phones the column covers the whole width, so its thinning is done here instead of with a mask
      canvas.style.opacity = String((paint ? strength : 0) * (findStage().w <= 600 ? 0.6 : 1));
      paint?.(hour, trail, up.map((b) => ({ ...b, x: b.x / pixel, y: b.y / pixel, r: b.r / pixel })));
    };
    const start = () => {
      if (!moment().turning) return;
      prepare();
      pixel = window.innerWidth < 600 ? 3 : Math.max(4, Math.round(window.innerWidth / 480));
      const width = Math.ceil(canvas.clientWidth / pixel);
      const height = Math.ceil(canvas.clientHeight / pixel);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (!frame) rest(true);
      document.documentElement.dataset.turning = "";
      frame ||= requestAnimationFrame(draw);
    };
    const unTurn = onTurn(start);
    return () => {
      clearTimeout(early);
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.removeEventListener("webglcontextrestored", regain);
      unTurn();
      cancelAnimationFrame(frame);
      rest(false);
      delete document.documentElement.dataset.turning;
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true">
      <canvas className="sky" width={0} height={0} />
      {/* More than two only if the switch is pressed again mid-turn */}
      {[0, 1, 2, 3].map((i) => <canvas key={i} className="disc" width={0} height={0} />)}
    </div>
  );
}
