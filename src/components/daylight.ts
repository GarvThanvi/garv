import type { Body } from "./orbit";

/** How the banner's sky, light and mist look at a given hour. */

export type RGB = [number, number, number];
export type Look = {
  top: RGB; // sky overhead
  low: RGB; // sky at the horizon
  light: RGB; // daylight falling on the scene, 0 to 1
  mist: RGB;
  thick: number; // how dense the mist is
  fire: number; // how much the firelight stands out
  stars: number;
};

const NIGHT: Look = { top: [9, 12, 26], low: [38, 47, 74], light: [0.2, 0.25, 0.38], mist: [82, 97, 130], thick: 1.2, fire: 1, stars: 1 };
const DAWN: Look = { top: [58, 66, 112], low: [232, 152, 122], light: [0.66, 0.54, 0.58], mist: [206, 164, 166], thick: 1.15, fire: 0.8, stars: 0.15 };
const DAY: Look = { top: [78, 126, 168], low: [178, 204, 210], light: [0.94, 0.96, 0.93], mist: [208, 220, 224], thick: 0.8, fire: 0.42, stars: 0 };
const DUSK: Look = { top: [58, 42, 92], low: [234, 118, 72], light: [0.66, 0.47, 0.47], mist: [192, 124, 116], thick: 1, fire: 0.85, stars: 0.12 };

const HOURS: [number, Look][] = [
  [0, NIGHT], [4.7, NIGHT], [6.2, DAWN], [8.2, DAY], [16.6, DAY], [18.4, DUSK], [19.8, NIGHT], [24, NIGHT],
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixAll = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function lookAt(hour: number): Look {
  const i = Math.max(1, HOURS.findIndex(([h]) => h >= hour));
  const [from, a] = HOURS[i - 1];
  const [to, b] = HOURS[i];
  const t = (hour - from) / (to - from);
  return {
    top: mixAll(a.top, b.top, t),
    low: mixAll(a.low, b.low, t),
    light: mixAll(a.light, b.light, t),
    mist: mixAll(a.mist, b.mist, t),
    thick: mix(a.thick, b.thick, t),
    fire: mix(a.fire, b.fire, t),
    stars: mix(a.stars, b.stars, t),
  };
}

/** The visitor's own clock. Add ?hour=18.5 to the address to preview another time. */
export function currentHour() {
  const preview = new URLSearchParams(window.location.search).get("hour");
  if (preview !== null && preview !== "" && Number.isFinite(Number(preview))) {
    return ((Number(preview) % 24) + 24) % 24;
  }
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

const css = (c: RGB, alpha = 1) => `rgb(${c.map(Math.round).join(" ")} / ${alpha})`;

/** A fixed scatter of stars around a pole, `near` to `far` away from it. */
function scatter(count: number, near: number, far: number, seed = 91) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => ({
    angle: random() * Math.PI * 2,
    radius: near + Math.sqrt(random()) * (far - near),
    bright: random() ** 3,
    warm: random() > 0.8,
  }));
}
const BANNER_STARS = scatter(1500, 205, 455);
export const PAGE_STARS = scatter(1300, 0, 1);

/** Moves time from one hour to a later one, lingering over dawn and dusk. `t` runs from 0 to 1. */
export function travel(from: number, by: number, t: number) {
  const pace = (h: number) => ((h %= 24), (h > 4.7 && h < 8.2) || (h > 16.6 && h < 20.2) ? 3 : 1);
  const step = by / 240;
  if (from !== trip.from || by !== trip.by) {
    trip = { from, by, costs: Array.from({ length: 240 }, (_, i) => pace(from + (i + 0.5) * step)) };
  }
  let left = t * trip.costs.reduce((a, b) => a + b);
  for (let i = 0; i < 240; i++) {
    const cost = trip.costs[i];
    if (left <= cost) return from + (i + left / cost) * step;
    left -= cost;
  }
  return from + by;
}
let trip = { from: 0, by: 0, costs: [] as number[] }; // worked out once per turn

/** The banner's sky. Bodies are given in its own units. `trail` is how many hours the stars smear while time is racing. */
export function paintSky(ctx: CanvasRenderingContext2D, w: number, h: number, hour: number, look: Look, trail: number, up: Body[]) {
  paintAir(ctx, w, h, look, h * 0.82);
  paintStars(ctx, w, h * 0.7, BANNER_STARS, { x: 250, y: 330 }, 1, hour, look, trail);
  for (const body of up) {
    paintHalo(ctx, body);
    paintDisc(ctx, body);
  }
}

/** The same sky, as large as the page, for behind the words while the earth turns. The sun and moon go on top (see Sky.tsx). */
export function paintPageSky(ctx: CanvasRenderingContext2D, w: number, h: number, hour: number, trail: number, up: Body[]) {
  const look = lookAt(hour);
  paintAir(ctx, w, h, look, h);
  paintStars(ctx, w, h, PAGE_STARS, { x: w * 0.5, y: h * 1.05 }, Math.hypot(w * 0.5, h * 1.05), hour, look, trail);
  for (const body of up) {
    ctx.globalAlpha = body.lifted; // while it's in the banner, so is its glow
    paintHalo(ctx, body);
  }
  ctx.globalAlpha = 1;
}

export const middle = (look: Look) => mixAll(look.top, look.low, 0.3);

function paintAir(ctx: CanvasRenderingContext2D, w: number, h: number, look: Look, horizon: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, css(look.top));
  sky.addColorStop(0.45, css(middle(look)));
  sky.addColorStop(1, css(look.low));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
}

/** The stars wheel once a day around a point below the horizon, rising on the left like the sun and moon. */
function paintStars(ctx: CanvasRenderingContext2D, w: number, horizon: number, stars: typeof BANNER_STARS, pole: { x: number; y: number }, scale: number, hour: number, look: Look, trail: number) {
  if (look.stars <= 0) return;
  const turned = (hour / 24) * Math.PI * 2;
  const smear = (trail / 24) * Math.PI * 2;
  ctx.lineWidth = 1;
  for (const star of stars) {
    const angle = star.angle + turned;
    const radius = star.radius * scale;
    const x = Math.round(pole.x + Math.cos(angle) * radius);
    const y = Math.round(pole.y + Math.sin(angle) * radius);
    if (x < -20 || x > w + 20 || y < 0 || y > horizon) continue;
    const height = Math.min(1, (1 - y / horizon) * 2.5); // lost in the haze near the ground
    const color = css(star.warm ? [255, 226, 196] : [206, 220, 255], (0.16 + star.bright * 0.84) * look.stars * height);
    if (smear * radius > 1.5) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(pole.x, pole.y, radius, angle - smear, angle);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
    if (star.bright > 0.75) {
      ctx.fillStyle = css([206, 220, 255], 0.22 * look.stars * height);
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
  }
}

export const glare = ({ sun, low }: Body): RGB => (sun ? [255, mix(244, 196, low), mix(222, 132, low)] : [222, 230, 246]);

function paintHalo(ctx: CanvasRenderingContext2D, body: Body) {
  const { x, y, r, sun } = body;
  const color = glare(body);
  const reach = r * (sun ? 7.8 : 5.75);
  const halo = ctx.createRadialGradient(x, y, r * 0.45, x, y, reach);
  halo.addColorStop(0, css(color, sun ? 0.6 : 0.26));
  halo.addColorStop(0.35, css(color, sun ? 0.18 : 0.08));
  halo.addColorStop(1, css(color, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
}

export function paintDisc(ctx: CanvasRenderingContext2D, body: Body) {
  const { x, y, r, sun } = body;
  ctx.fillStyle = css(glare(body));
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
  if (sun) return;
  // Seas on the moon
  ctx.fillStyle = css([150, 162, 190], 0.45);
  for (const [dx, dy, size] of [[-2, -2, 2.6], [2.4, 1, 1.8], [-1.4, 3.4, 1.5], [3, -3.6, 1.2]]) {
    ctx.beginPath();
    ctx.arc(x + (dx * r) / 8, y + (dy * r) / 8, (size * r) / 8, 0, 7);
    ctx.fill();
  }
}
