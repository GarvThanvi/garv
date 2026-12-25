"use client";

import { useEffect, useRef } from "react";
import { moment, onTurn } from "./clock";
import { paintDisc, paintPageSky } from "./daylight";
import { dither } from "./dither";
import { type Body, bodies, findStage } from "./orbit";
import { myTurn } from "./pace";

const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/**
 * While the earth turns, the banner's sky fills the whole page: the light changes, the stars wheel, and the sun and moon
 * pass between the banner and the page (see orbit.ts). It clears again when the new part of the day has settled.
 */
export function Sky() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const [canvas, ...discs] = ref.current!.querySelectorAll("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    let frame = 0;
    let strength = 0;
    let pixel = 4;

    /** Draws a body in the banner's own pixels, on the banner's own grid, so it lines up as it crosses the edge. */
    const drawDisc = (disc: HTMLCanvasElement, body: Body | undefined) => {
      disc.hidden = !body;
      if (!body) return;
      const stage = findStage();
      const unit = stage.scale * 2; // one banner pixel on screen
      const x = (body.x - stage.x) / unit;
      const y = (body.y - stage.y) / unit;
      const r = body.r / unit;
      const left = Math.floor((x - r - 1) / 4) * 4; // the dither repeats every four pixels
      const top = Math.floor((y - r - 1) / 4) * 4;
      const size = Math.ceil((r * 2 + 6) / 4) * 4;
      if (disc.width !== size) disc.width = disc.height = size;
      const c = disc.getContext("2d", { willReadFrequently: true })!;
      c.clearRect(0, 0, size, size);
      paintDisc(c, { ...body, x: x - left, y: y - top, r });
      const picture = c.getImageData(0, 0, size, size);
      dither(picture.data, size);
      c.putImageData(picture, 0, 0);
      disc.style.width = disc.style.height = `${size * unit}px`;
      disc.style.transform = `translate(${stage.x + left * unit}px, ${stage.y + top * unit}px)`;
      // Dims behind the words, but not until it's well clear of the banner
      const column = 1 - smooth((Math.abs(body.x - window.innerWidth / 2) - 280 * stage.scale) / 90);
      const clear = smooth((body.y - stage.y - 156 * stage.scale) / 110);
      disc.style.opacity = String(body.lifted * (1 - 0.45 * column * clear));
    };

    const draw = (now: number) => {
      const { hour, trail, t, turning } = moment();
      const up = turning ? bodies(hour) : [];
      discs.forEach((disc, i) => drawDisc(disc, up[i]));
      const falling = 1 - smooth((t - 0.76) / 0.24);
      // Rises from where it is, so pressing again half way doesn't blink
      strength = turning ? Math.min(falling, Math.max(strength, smooth(t / 0.16))) : 0;
      if (!turning) {
        canvas.style.opacity = "0";
        canvas.width = 0; // nothing is kept while it rests
        delete document.documentElement.dataset.turning;
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(draw);
      if (!myTurn(now, 0)) return;
      // On phones the column covers the whole width, so its thinning is done here instead of with a mask
      canvas.style.opacity = String(strength * (window.innerWidth <= 600 ? 0.6 : 1));
      paintPageSky(ctx, canvas.width, canvas.height, hour, trail, up.map((b) => ({ ...b, x: b.x / pixel, y: b.y / pixel, r: b.r / pixel })));
      const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
      dither(picture.data, canvas.width);
      ctx.putImageData(picture, 0, 0);
    };
    const start = () => {
      if (!moment().turning) return;
      pixel = window.innerWidth < 600 ? 3 : Math.max(4, Math.round(window.innerWidth / 480));
      const width = Math.ceil(canvas.clientWidth / pixel);
      const height = Math.ceil(canvas.clientHeight / pixel);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      document.documentElement.dataset.turning = "";
      frame ||= requestAnimationFrame(draw);
    };
    const unTurn = onTurn(start);
    return () => {
      unTurn();
      cancelAnimationFrame(frame);
      delete document.documentElement.dataset.turning;
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true">
      <canvas className="sky" width={0} height={0} />
      {/* More than two only if the switch is pressed again mid-turn */}
      {[0, 1, 2, 3].map((i) => <canvas key={i} className="disc" hidden />)}
    </div>
  );
}
