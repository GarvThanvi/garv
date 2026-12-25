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

/** Sky, stars, and the sun or moon. */
export function paintSky(ctx: CanvasRenderingContext2D, w: number, h: number, hour: number, look: Look) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.82);
  sky.addColorStop(0, css(look.top));
  sky.addColorStop(0.45, css(mixAll(look.top, look.low, 0.3)));
  sky.addColorStop(1, css(look.low));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  let seed = 91; // the same stars on every visit
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(random() * w);
    const y = Math.floor(random() ** 1.4 * h * 0.62);
    const bright = random() ** 3;
    ctx.fillStyle = css(random() > 0.8 ? [255, 226, 196] : [206, 220, 255], (0.16 + bright * 0.84) * look.stars);
    ctx.fillRect(x, y, 1, 1);
    if (bright > 0.75) {
      ctx.fillStyle = css([206, 220, 255], 0.22 * look.stars);
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
  }

  const sunUp = hour > 5.6 && hour < 18.9;
  // Both cross the sky from left to right: the sun from dawn to dusk, the moon from dusk to dawn.
  const along = sunUp ? (hour - 5.6) / 13.3 : ((hour + 24 - 18.9) % 24) / 10.7;
  const x = 278 + along * 146; // stays clear of the knight, and in view on phones
  const y = 100 - Math.sin(along * Math.PI) * 72;
  const low = Math.abs(along - 0.5) * 2;
  const color: RGB = sunUp ? [255, mix(244, 196, low), mix(222, 132, low)] : [222, 230, 246];
  const halo = ctx.createRadialGradient(x, y, 4, x, y, sunUp ? 74 : 46);
  halo.addColorStop(0, css(color, sunUp ? 0.6 : 0.26));
  halo.addColorStop(0.35, css(color, sunUp ? 0.18 : 0.08));
  halo.addColorStop(1, css(color, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = css(color);
  ctx.beginPath();
  ctx.arc(x, y, sunUp ? 9.5 : 8, 0, 7);
  ctx.fill();
  if (!sunUp) {
    // Seas on the moon
    ctx.fillStyle = css([150, 162, 190], 0.45);
    for (const [dx, dy, r] of [[-2, -2, 2.6], [2.4, 1, 1.8], [-1.4, 3.4, 1.5], [3, -3.6, 1.2]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, 7);
      ctx.fill();
    }
  }
}
