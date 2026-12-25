import { noise } from "./noise";

// Shapes are laid out on a 60 x 88 grid, but only every other point is worked out, since the picture is shown at half size.
const GRID_W = 60;
const GRID_H = 88;
export const FLAME_W = GRID_W / 2;
export const FLAME_H = GRID_H / 2;

// Heat to color: clear, deep red, orange, amber, near white.
const STOPS: [number, number, number, number, number][] = [
  [0, 90, 14, 4, 0], [0.14, 140, 26, 8, 70], [0.3, 214, 62, 14, 190], [0.5, 250, 122, 28, 240], [0.72, 255, 190, 74, 255], [1, 255, 246, 206, 255],
];
const PALETTE = new Uint8ClampedArray(256 * 4);
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  const k = Math.max(1, STOPS.findIndex((s) => s[0] >= t));
  const [a, b] = [STOPS[k - 1], STOPS[k]];
  const f = (t - a[0]) / (b[0] - a[0]);
  for (let c = 0; c < 4; c++) PALETTE[i * 4 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * f;
}

// Tongues of flame: where they stand, half their width, height, speed of sway
const TONGUES = [[0, 8.5, 0.96, 0.9], [-8, 6.5, 0.7, 1.3], [8.5, 6.5, 0.76, 1.1], [14.5, 4.6, 0.42, 1.6], [-14.5, 4.8, 0.44, 1.9], [3, 5, 0.6, 2.1]];

/** Fills `out` with the fire at time `t` (seconds). `lit` runs from 0 to 1 as it catches. */
export function burn(out: Uint8ClampedArray, t: number, lit: number) {
  const tongues = TONGUES.map(([at, width, height, speed], i) => ({
    at,
    width,
    height: height * (0.6 + 0.6 * noise(t * 1.9 * speed, i * 9.3)) * (0.25 + 0.75 * lit),
    seed: i * 13.7,
    sway: 6 + i,
  }));
  for (let y = 0; y < FLAME_H; y++) {
    const up = (GRID_H - 1.5 - y * 2) / GRID_H;
    const gust = (noise(up * 2.2 - t * 1.1, 3) - 0.5) * 14 * up;
    // Each tongue leans and curls by itself
    const centers = tongues.map((f) => f.at * (1 - up * 0.45) + gust + (noise(up * 5.5 - t * 2.3, f.seed) - 0.5) * f.sway * 3.4 * up);
    for (let x = 0; x < FLAME_W; x++) {
      const px = x * 2 - GRID_W / 2 + 1;
      let body = 0;
      for (let k = 0; k < tongues.length; k++) {
        const f = tongues[k];
        const h = up / f.height;
        if (h >= 1) continue;
        // Pinched at the fuel, fullest a quarter of the way up, then drawn to a point
        const w = f.width * (0.62 + 1.5 * h) * (1 - h) ** 0.85 * 1.3 + 0.12;
        const d = (px - centers[k]) / w;
        if (d < -1 || d > 1) continue;
        body += (1 - d * d) * (0.92 - h * 0.42);
      }
      let heat = 0;
      if (body > 0) {
        body = body / (0.55 + body * 0.62); // overlapping tongues glow hotter, but level off
        const curl = (noise(px * 0.13 + 9, up * 6 - t * 2.6) - 0.5) * 6;
        const licks = noise((px + curl) * 0.24, up * 6.5 - t * 4.2) * 0.62 + noise((px + curl) * 0.6 + 40, up * 15 - t * 7) * 0.38;
        heat = body * 1.02 - (1 - licks) * (0.5 + up * 0.75) - Math.max(0, up - 0.6) * 1.4;
        // Thin and rounded where it leaves the wood
        heat *= Math.min(1, (up + 0.02) * 9 + 0.1) * Math.max(0, 1 - Math.max(0, Math.abs(px) - 15 - up * 40) / 6);
      }
      const i = (y * FLAME_W + x) * 4;
      const p = Math.max(0, Math.min(255, (heat * 255) | 0)) * 4;
      out[i] = PALETTE[p];
      out[i + 1] = PALETTE[p + 1];
      out[i + 2] = PALETTE[p + 2];
      out[i + 3] = PALETTE[p + 3];
    }
  }
}
