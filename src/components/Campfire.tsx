"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import sheet from "@/assets/campfire.webp";
import { knight } from "@/data/content";
import { moment, onTurn } from "./clock";
import { lookAt, paintSky } from "./daylight";
import { dither } from "./dither";
import { burn, FLAME_H, FLAME_W } from "./flame";
import { noise } from "./noise";
import { bodies, findStage, setStage } from "./orbit";
import { Speech, speechTime } from "./Speech";

// The artwork is rendered from a 3D model by scripts/render-campfire.mjs. Its five tiles are the far trees,
// near trees and foreground in neutral daylight, then the near trees and foreground lit by the fire alone.
const W = 560;
const H = 156;
const FIRE = { x: 306, y: 133 };
const WAIST = 50; // the knight breathes above this row of the finished picture
const FRAME = 66; // ms

// The scene is laid out at W x H, but painted and dithered at half that so the pixels are big enough to see.
const OUT_W = W / 2;
const OUT_H = H / 2;

// Mist is soft, so it's worked out at a quarter of the size and stretched.
const FOG_W = W / 4;
const FOG_H = H / 4;
const FOG_LOOP = FOG_W * 2;

// Tap the knight and he shares a thought.
const isKnight = (x: number, y: number) => x > 160 && x < 262 && y > 34 && y < 142;

// Three quick taps put the fire out. The knight has something to say about it, then it catches again.
const isFire = (x: number, y: number) => x > 274 && x < 338 && y > 66 && y < 148;
const OUT = 100; // frames, about six and a half seconds

/** A strip of mist, twice the banner's width, that wraps around so it can drift forever. */
function fogStrip(scale: number, seed: number) {
  const strip = new Float32Array(FOG_LOOP * FOG_H);
  const wave = (x: number, y: number, s: number) => {
    const blend = x / FOG_LOOP;
    const here = noise(x * s + seed, y * s * 3 + seed);
    return here * (1 - blend) + noise((x - FOG_LOOP) * s + seed, y * s * 3 + seed) * blend;
  };
  for (let y = 0; y < FOG_H; y++) {
    for (let x = 0; x < FOG_LOOP; x++) {
      strip[y * FOG_LOOP + x] = wave(x, y, scale) * 0.62 + wave(x, y, scale * 2.7) * 0.38;
    }
  }
  return strip;
}

function surface(width: number, height: number, willReadFrequently = false) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d", { willReadFrequently })!] as const;
}

/** A soft round glow, used for the fire's halo and its smoke. */
function glowSprite(size: number, stops: [number, string][]) {
  const [canvas, ctx] = surface(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

/** A nudge given to the mist. It spreads, drifts the way it was pushed, and fades. */
type Puff = { x: number; y: number; vx: number; vy: number; age: number };
const PUFF_LIFE = 70; // frames, four and a half seconds

type Spark = { x: number; y: number; vx: number; vy: number; life: number; full: number };
type Smoke = { x: number; y: number; age: number; seed: number };
const SMOKE_LIFE = 130;

/** Banner: a knight resting beside a campfire. */
export function Campfire() {
  const router = useRouter();
  const ref = useRef<HTMLCanvasElement>(null);
  const [line, setLine] = useState({ id: 0, text: "" });
  preload(sheet.src, { as: "image" });

  useEffect(() => {
    const canvas = ref.current;
    const screen = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !screen) return;

    const [, ctx] = surface(OUT_W, OUT_H, true); // the picture before dithering
    ctx.scale(0.5, 0.5);

    const art = new Image();
    const [tiles, tilesCtx] = surface(OUT_W, OUT_H * 5, true);
    const [back, backCtx] = surface(OUT_W, OUT_H, true); // sky and far trees
    const [near, nearCtx] = surface(OUT_W, OUT_H, true);
    const [front, frontCtx] = surface(OUT_W, OUT_H, true);
    const [flame, flameCtx] = surface(FLAME_W, FLAME_H, true);
    const flameData = flameCtx.createImageData(FLAME_W, FLAME_H);
    const mists = [0, 1, 2].map(() => {
      const [layer, layerCtx] = surface(FOG_W, FOG_H, true);
      return { layer, ctx: layerCtx, data: layerCtx.createImageData(FOG_W, FOG_H) };
    });
    const strips = [fogStrip(0.05, 11), fogStrip(0.068, 47)];
    const halo = glowSprite(256, [[0, "#ff9a3c88"], [0.18, "#ff7a2448"], [0.5, "#d8481418"], [1, "#a0300000"]]);
    const smokePuff = glowSprite(48, [[0, "#b9b4b422"], [0.5, "#a8a4a610"], [1, "#a0a0a000"]]);
    const sparks: Spark[] = [];
    const smoke: Smoke[] = [];
    const puffs: Puff[] = [];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let { hour } = moment();
    let turning = false;
    let trail = 0; // hours that went by in the last frame or so
    let wind = 0; // how far the mist has blown; it races along with the clock
    let stepped = 0;
    let raced = 0;
    let halfway = false;
    let look = lookAt(hour);
    let visible = true;
    let timer = 0;
    let frame = 0;
    let tick = 0;
    let glow = 1;
    let lit = still.matches ? 1 : 0; // the fire catches as the page loads

    const said = { thoughts: 0, dark: 0 };
    let quietAt = 0; // when he will have finished speaking
    let taps = 0;
    let tapped = 0;
    let out = 0; // frames until the fire is lit again
    let rest = 0;
    let reply = 0;

    // Matches object-fit: cover and object-position in the stylesheet
    setStage(() => {
      const box = canvas.getBoundingClientRect();
      const scale = Math.max(box.width / W, box.height / H);
      return { x: box.left + (box.width - W * scale) * 0.44, y: box.top + (box.height - H * scale) * 0.5, scale, w: window.innerWidth, h: window.innerHeight };
    });

    /** Colors the daylight tiles for the time of day. Only needed when the hour changes. */
    const tinted = (to: CanvasRenderingContext2D, tile: number) => {
      to.globalCompositeOperation = "source-over";
      to.clearRect(0, 0, OUT_W, OUT_H);
      to.drawImage(tiles, 0, -tile * OUT_H);
      to.globalCompositeOperation = "multiply";
      to.fillStyle = `rgb(${look.light.map((v) => Math.round(v * 255)).join(" ")})`;
      to.fillRect(0, 0, OUT_W, OUT_H);
      to.globalCompositeOperation = "destination-in"; // the fill covered the gaps too
      to.drawImage(tiles, 0, -tile * OUT_H);
      to.globalCompositeOperation = "source-over";
    };
    const relight = () => {
      tinted(nearCtx, 0);
      backCtx.save();
      backCtx.scale(0.5, 0.5);
      const { x, y, scale } = findStage();
      paintSky(backCtx, W, H, hour, look, trail, bodies(hour).map((b) => ({ ...b, x: (b.x - x) / scale, y: (b.y - y) / scale, r: b.r / scale })));
      backCtx.restore();
      backCtx.drawImage(near, 0, 0);
      tinted(nearCtx, 1);
      tinted(frontCtx, 2);
    };

    /** Three sheets of mist: behind the near trees, in front of them, and low over the ground. */
    const drift = () => {
      const [r, g, b] = look.mist;
      const warmth = lit * look.fire * glow;
      const slide = [wind * 0.055, wind * 0.1, wind * 0.16];
      for (let y = 0; y < FOG_H; y++) {
        const rows = [
          Math.max(0, 1 - Math.abs(y - 26) / 17) * 1.25,
          Math.max(0, 1 - Math.abs(y - 29) / 9) * 0.85,
          Math.max(0, 1 - Math.abs(y - 35) / 6) * 0.5,
        ];
        for (let x = 0; x < FOG_W; x++) {
          let ox = 0;
          let oy = 0;
          let density = look.thick;
          for (const p of puffs) {
            const t = p.age / PUFF_LIFE;
            const radius = 5 + 17 * Math.sqrt(t);
            const dx = x - p.x;
            const dy = (y - p.y) * 1.5;
            const d = Math.hypot(dx, dy);
            if (d > radius * 1.6) continue;
            const fade = Math.min(1, p.age / 6) * (1 - t) ** 1.5;
            const core = Math.exp(-((d / radius) ** 2) * 2.2) * fade;
            ox += (dx / (d + 3)) * 6 * core + p.vx * 8 * core;
            oy += (dy / (d + 3)) * 2.5 * core + p.vy * 4 * core;
            density *= 1 - 0.75 * core;
            density += 0.3 * Math.exp(-(((d - radius) / 4.5) ** 2)) * fade;
          }
          const w = Math.max(0, 1 - Math.hypot(x - FIRE.x / 4, (y - 27) * 1.3) / 34) ** 2 * warmth;
          const row = Math.min(FOG_H - 1, Math.max(0, Math.round(y - oy))) * FOG_LOOP;
          const i = (y * FOG_W + x) * 4;
          for (let k = 0; k < 3; k++) {
            const px = mists[k].data.data;
            if (!rows[k]) { px[i + 3] = 0; continue; }
            // Blend two neighbours so slow drifting stays smooth
            const at = x - ox - slide[k] + FOG_LOOP * 4096;
            const whole = Math.floor(at);
            const strip = strips[k ? 1 : 0];
            const a = strip[row + (whole % FOG_LOOP)];
            const value = a + (strip[row + ((whole + 1) % FOG_LOOP)] - a) * (at - whole);
            px[i] = r + w * 110;
            px[i + 1] = g + w * 34;
            px[i + 2] = b - w * 26;
            px[i + 3] = Math.min(0.85, Math.max(0, value - 0.26) * 1.55 * density * rows[k]) * 255;
          }
        }
      }
      for (const m of mists) m.ctx.putImageData(m.data, 0, 0);
    };

    const paint = () => {
      const power = Math.min(1, glow * lit * look.fire);
      const breath = still.matches || tick % 72 < 38 ? 0 : 1;
      const mist = (k: number) => ctx.drawImage(mists[k].layer, 0, 0, W, H);
      const foreground = (from: CanvasImageSource, top: number) => {
        ctx.drawImage(from, 0, top + WAIST - breath, OUT_W, OUT_H - WAIST + breath, 0, (WAIST - breath) * 2, W, H - (WAIST - breath) * 2);
        ctx.drawImage(from, 0, top + breath, OUT_W, WAIST - breath, 0, 0, W, (WAIST - breath) * 2);
      };

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.drawImage(back, 0, 0, W, H);
      mist(0);
      ctx.drawImage(near, 0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = power;
      ctx.drawImage(tiles, 0, OUT_H * 3, OUT_W, OUT_H, 0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      mist(1);
      for (const s of smoke) {
        const t = s.age / SMOKE_LIFE;
        const size = 14 + t * 46;
        ctx.globalAlpha = Math.sin(Math.min(1, t * 1.2) * Math.PI) * 0.8;
        ctx.drawImage(smokePuff, s.x - size / 2, s.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      foreground(front, 0);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = power;
      foreground(tiles, OUT_H * 4);
      const spread = 250 + glow * 40;
      ctx.drawImage(halo, FIRE.x - spread / 2, FIRE.y - 26 - spread / 2, spread, spread);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.globalAlpha = Math.min(1, lit * 4);
      ctx.drawImage(flame, FIRE.x - FLAME_W, FIRE.y + 1 - FLAME_H * 2, FLAME_W * 2, FLAME_H * 2);
      for (const s of sparks) {
        const left = s.life / s.full;
        ctx.globalAlpha = Math.min(1, left * 1.6);
        ctx.fillStyle = left > 0.6 ? "#ffe2a0" : left > 0.3 ? "#ff9a3c" : "#c8431a";
        ctx.fillRect(Math.round(s.x / 2) * 2, Math.round(s.y / 2) * 2, 2, 2);
      }
      ctx.globalAlpha = 1;
      mist(2);

      const picture = ctx.getImageData(0, 0, OUT_W, OUT_H);
      dither(picture.data, OUT_W);
      screen.putImageData(picture, 0, 0);
    };

    const step = () => {
      tick++;
      wind += 1 + trail * 14;
      if (tick % 200 === 0 && !turning) {
        const now = moment().hour;
        if (now !== hour) {
          look = lookAt((hour = now));
          relight();
        }
      }
      if (out && --out === 0) rekindle();
      lit += out ? -lit * 0.3 : (1 - lit) * 0.055;
      // Firelight wavers slowly, with quick flutters on top
      const t = (tick * FRAME) / 1000;
      glow = 0.8 + noise(t * 2.1, 5) * 0.2 + noise(t * 7.5, 21) * 0.13;
      for (let i = puffs.length - 1; i >= 0; i--) if (++puffs[i].age >= PUFF_LIFE) puffs.splice(i, 1);
      if (lit > 0.5 && sparks.length < 16 && Math.random() < 0.24) {
        const full = 26 + Math.random() * 44;
        sparks.push({ x: FIRE.x + Math.random() * 22 - 11, y: FIRE.y - 22 - Math.random() * 20, vx: Math.random() - 0.5, vy: -0.9 - Math.random() * 1.2, life: full, full });
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.vx = s.vx * 0.94 + (noise(s.x * 0.06, s.y * 0.06 - t) - 0.46) * 0.34;
        s.vy *= 0.988;
        s.x += s.vx;
        s.y += s.vy;
        if (--s.life <= 0) sparks.splice(i, 1);
      }
      const steaming = out > OUT - 26; // the wood hisses as it goes out
      if (tick % (steaming ? 3 : 11) === 0) smoke.push({ x: FIRE.x + (out ? Math.random() * 16 - 8 : 0), y: FIRE.y - (out ? 12 : 58), age: 0, seed: Math.random() * 50 });
      for (let i = smoke.length - 1; i >= 0; i--) {
        const s = smoke[i];
        s.y -= 0.62;
        s.x += 0.16 + (noise(s.age * 0.03, s.seed) - 0.5) * 0.7;
        if (++s.age >= SMOKE_LIFE) smoke.splice(i, 1);
      }
    };

    const rekindle = () => {
      out = 0;
      delete document.documentElement.dataset.fire;
    };
    const speak = (about: "thoughts" | "dark") => {
      const text = knight[about][said[about]++ % knight[about].length];
      quietAt = performance.now() + speechTime(text);
      setLine((last) => ({ id: last.id + 1, text }));
    };
    const muse = () => {
      if (!out && performance.now() > quietAt) speak("thoughts");
    };
    /** Three quick taps anywhere but the fire, and you walk into the picture (see World.tsx). */
    let steps = 0;
    let steppedIn = 0;
    const enter = () => {
      const now = performance.now();
      steps = now - steppedIn < 800 ? steps + 1 : 1;
      steppedIn = now;
      if (steps === 1) {
        router.prefetch("/world");
        void import("@/world/game"); // it's large, so it only starts to load once somebody taps
      } else if (steps === 2) {
        clearTimeout(reply);
        quietAt = now + speechTime(knight.leaving);
        setLine((last) => ({ id: last.id + 1, text: knight.leaving }));
      } else {
        steps = 0;
        document.documentElement.dataset.leaving = "";
        away = window.setTimeout(() => {
          setLine((last) => ({ ...last, text: "" })); // or he'd say it again on the way back
          router.push("/world");
        }, still.matches ? 0 : 420);
      }
    };
    /** Each tap makes the flames duck and spit. The third in a row puts them out. */
    const smother = () => {
      if (out) return;
      const now = performance.now();
      taps = now - tapped < 1200 ? taps + 1 : 1;
      tapped = now;
      lit *= 0.6;
      for (let i = 0; i < 5 && !still.matches; i++) {
        const full = 18 + Math.random() * 22;
        sparks.push({ x: FIRE.x + Math.random() * 20 - 10, y: FIRE.y - 24, vx: Math.random() * 3 - 1.5, vy: -1.6 - Math.random() * 1.4, life: full, full });
      }
      if (taps < 3) return;
      taps = 0;
      out = OUT;
      document.documentElement.dataset.fire = "out"; // the embers on the page die down with it
      setLine((last) => ({ ...last, text: "" }));
      reply = window.setTimeout(() => speak("dark"), 900);
      if (!still.matches) return;
      lit = 0;
      render();
      rest = window.setTimeout(() => { rekindle(); lit = 1; render(); }, 6600);
    };

    const burnAndDrift = () => {
      burn(flameData.data, still.matches ? 4 : (tick * FRAME) / 1000, lit);
      flameCtx.putImageData(flameData, 0, 0);
      if (tick % 2 === 0 || puffs.length) drift();
    };
    const render = () => {
      burnAndDrift();
      paint();
    };
    /** Time racing by: the sun or moon goes down, the stars wheel past, and the light follows. */
    const race = () => {
      ({ hour, trail, turning } = moment());
      look = lookAt(hour);
      relight();
    };
    const loop = (now: number) => {
      if (turning) {
        // Fast while the sky moves; the fire and mist keep their own pace
        frame = requestAnimationFrame(loop);
        // Thirty pictures a second is plenty here. The work is split over two frames, so neither runs late.
        if (!halfway) {
          if (now - raced < 29) return;
          raced = now;
          halfway = true;
          race();
        } else {
          halfway = false;
          if (now - stepped >= FRAME - 8) {
            stepped = now;
            step();
            burnAndDrift();
          }
          paint();
        }
        return;
      }
      step();
      render();
      timer = window.setTimeout(() => { frame = requestAnimationFrame(loop); }, FRAME - 8);
    };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    const start = () => {
      stop();
      if (!canvas.dataset.ready) return;
      if (still.matches) {
        lit = 1;
        tick = 0;
        render();
      } else if (visible && !document.hidden) {
        frame = requestAnimationFrame(loop);
      }
    };

    const turn = () => {
      ({ hour, trail, turning } = moment());
      look = lookAt(hour);
      if (!canvas.dataset.ready) return;
      relight();
      start();
    };
    const unTurn = onTurn(turn);

    // Click to part the mist, or press and drag to sweep it along.
    let held: { x: number; y: number } | null = null;
    let tap: (() => void) | null = null;
    let away = 0;
    const locate = (e: PointerEvent) => {
      const { x, y, scale } = findStage();
      return { x: (e.clientX - x) / scale / 4, y: (e.clientY - y) / scale / 4 }; // in mist cells
    };
    const puff = (x: number, y: number, vx: number, vy: number) => {
      if (still.matches) return;
      if (puffs.length > 5) puffs.shift();
      puffs.push({ x, y, vx, vy, age: 0 });
    };
    const press = (e: PointerEvent) => {
      held = locate(e);
      const [x, y] = [held.x * 4, held.y * 4];
      tap = isFire(x, y) && !out ? smother : isKnight(x, y) ? () => { muse(); enter(); } : enter;
      if (tap === enter) puff(held.x, held.y, 0, 0);
    };
    const drag = (e: PointerEvent) => {
      if (!held) return;
      const to = locate(e);
      const dx = to.x - held.x;
      const dy = to.y - held.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) return;
      tap = null;
      puff(to.x, to.y, dx / d, dy / d);
      held = to;
    };
    const release = (e: PointerEvent) => {
      if (held && e.type === "pointerup" && canvas.dataset.ready) tap?.();
      held = null;
      tap = null;
    };
    canvas.addEventListener("pointerdown", press);
    canvas.addEventListener("pointermove", drag);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);

    let gone = false;
    art.src = sheet.src;
    art.decode().then(() => {
      if (gone) return;
      tilesCtx.drawImage(art, 0, 0, OUT_W, OUT_H * 5);
      relight();
      render();
      canvas.dataset.ready = "true";
      start();
    }, () => {}); // without the artwork, the banner stays a plain night sky

    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) rekindle(); // nobody is there to see it catch
      start();
    });
    watcher.observe(canvas);
    document.addEventListener("visibilitychange", start);
    still.addEventListener("change", start);
    return () => {
      gone = true;
      stop();
      clearTimeout(rest);
      clearTimeout(reply);
      clearTimeout(away);
      delete document.documentElement.dataset.leaving;
      rekindle();
      unTurn();
      watcher.disconnect();
      canvas.removeEventListener("pointerdown", press);
      canvas.removeEventListener("pointermove", drag);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      document.removeEventListener("visibilitychange", start);
      still.removeEventListener("change", start);
    };
  }, [router]);

  return (
    <div className="banner">
      <Link className="enter" href="/world" prefetch={false}>Walk into the forest</Link>
      <canvas
        ref={ref}
        width={OUT_W}
        height={OUT_H}
        role="img"
        aria-label="Pixel art of a knight in armor sitting beside a campfire in a misty forest"
      />
      {line.text && <Speech key={line.id} text={line.text} onDone={() => setLine((now) => (now.id === line.id ? { ...now, text: "" } : now))} />}
      <span className="sr-only" role="status">{line.text}</span>
    </div>
  );
}
