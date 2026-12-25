import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { noise } from "./campfire-model.mjs";

/** Paints the spruces, then stacks five tiles into one image:
 *  far trees, near trees, foreground (daylight), near trees, foreground (firelight). */
export async function finish(front, W, H, [mode, previewPath]) {
  let seed = 77;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const GROUND = 128, FIRE = 306;
  const empty = () => new Float32Array(W * H * 7);
  const far = empty(), near = empty();

  const put = (layer, x, y, sky, fire) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 7;
    for (let c = 0; c < 3; c++) { layer[i + c] = sky[c]; layer[i + 3 + c] = fire[c]; }
    layer[i + 6] = 1;
  };
  /** One spruce: a trunk with whorls of boughs all around it, painted from the lowest up so each whorl overlaps the one below.
   *  Boughs droop, lift again at the tips, and carry hanging needles that are bright on top and dark underneath. */
  const spruce = (layer, x, base, height, color, warmth, wide) => {
    const key = random() * 90, lean = (random() - 0.5) * height * 0.03;
    const close = Math.max(0, 1 - Math.abs(x - FIRE) / 340), toFire = Math.sign(FIRE - x);
    const axis = (y) => x + lean * (1 - y / height); // y runs from the tip down
    const reach = (y) => 1.2 + height * wide * (y / height) ** 0.82;
    const skirt = height * 0.93; // bare trunk below this
    const paint = (px, y, lit, side) => {
      const f = warmth * close * close * lit * Math.max(0.12, 0.55 + side * toFire * 0.75) * (0.35 + (y / height) * 0.95);
      put(layer, px, base - height + y, color.map((c) => c * lit), [150 * f, 72 * f, 24 * f]);
    };
    for (let y = height * 0.5; y < height; y++) {
      const r = Math.max(1, height * 0.017 * (y / height));
      for (let k = -r; k <= r; k++) {
        const f = warmth * close * close * Math.max(0, 0.5 + (k / r) * toFire * 0.7);
        put(layer, axis(y) + k, base - height + y, [58, 50, 44].map((c) => c * (0.7 + noise(k * 2 + key, y * 0.4) * 0.6)), [120 * f, 58 * f, 22 * f]);
      }
    }
    // Shade inside the crown, so gaps between boughs read as depth rather than sky
    for (let y = 3; y < skirt; y++) {
      const half = reach(y) * (0.4 + noise(y * 0.3, key) * 0.2);
      for (let k = -half; k <= half; k++) paint(axis(y) + k, y, 0.26 + noise(k * 0.4 + key, y * 0.4) * 0.14, k / half);
    }
    const gap = Math.max(5, height * 0.088);
    for (let y = skirt - gap * 0.6; y > 2; y -= gap * (0.55 + 0.45 * (y / height)) * (0.85 + random() * 0.3)) {
      const long = reach(y), count = Math.round(6 + long * 0.22), turn = random() * 6.28;
      const boughs = Array.from({ length: count }, (_, i) => turn + (i / count) * 6.28 + (random() - 0.5) * 0.5).sort((p, q) => Math.sin(p) - Math.sin(q)); // far side first
      for (const angle of boughs) {
        const out = Math.cos(angle), front = Math.sin(angle);
        const length = long * (0.62 + random() * 0.56), start = y + (random() - 0.5) * gap * 0.5;
        const droop = length * (0.3 + random() * 0.16) * (0.35 + (y / height) * 0.75);
        const thick = 1.4 + gap * 0.5, steps = Math.ceil(length * 1.6);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const bx = axis(y) + out * length * t;
          // Down along the bough, up at its tip; those facing us hang lower on screen
          const by = start + droop * (t * 1.5 - t ** 3 * 0.62) + front * length * t * 0.2;
          const hang = thick * (0.5 + Math.sin(Math.min(1, t * 1.15) * 2.7) * 0.6) * (0.65 + noise(i * 0.55, angle * 9 + key) * 0.8) * (t > 0.86 ? (1 - t) / 0.14 : 1);
          for (let d = 0; d <= hang; d++) {
            const under = d / (hang + 0.6);
            const clump = noise(bx * 0.34 + key, (by + d) * 0.34);
            const lit = (1.62 - under * 1.22) * (0.66 + clump * 0.56) * (0.74 + front * 0.2 + t * 0.26) * (out < 0 ? 1.08 : 0.94);
            if (by + d < height - 1) paint(bx, by + d, lit, out * t);
          }
        }
      }
    }
    for (let y = -2; y < 5; y++) paint(axis(0), y, 0.9, 0);
  };

  for (let x = -10; x < W + 16; x += 10 + random() * 11) spruce(far, x, GROUND + 4, 40 + random() * 42, [104, 128, 132], 0, 0.27);
  // Smaller ones first, so the tall trees stand in front
  for (const [x, h] of [[46, 92], [133, 84], [428, 82], [506, 94], [2, 124], [92, 116], [468, 118], [550, 128]]) {
    spruce(near, x, GROUND + 5, h, [54, 82, 68], 1, 0.29);
  }
  // Grass along the edge of the clearing
  for (let i = 0; i < 520; i++) {
    const x = random() * W, tall = 1 + random() * 5 * noise(x * 0.05, 2), away = Math.abs(x - FIRE);
    const f = Math.max(0, 1 - away / 260) ** 1.5 * (0.6 + random() * 0.6);
    for (let k = 0; k < tall; k++) put(near, x + (k * (random() - 0.5)) / 2, GROUND + 2 - k, [92 + k * 6, 98 + k * 7, 60], [120 * f, 62 * f, 22 * f]);
  }

  const tile = (layer, from, opaque) => {
    const b = Buffer.alloc(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      for (let c = 0; c < 3; c++) b[i * 4 + c] = Math.min(255, layer[i * 7 + from + c]);
      b[i * 4 + 3] = opaque ? 255 : layer[i * 7 + 6] * 255;
    }
    return b;
  };
  const tiles = [tile(far, 0), tile(near, 0), tile(front, 0), tile(near, 3, true), tile(front, 3, true)];
  const out = fileURLToPath(new URL("../src/assets/", import.meta.url));
  await mkdir(out, { recursive: true });
  const sheet = sharp(Buffer.concat(tiles), { raw: { width: W, height: H * 5, channels: 4 } });
  // The banner is painted at half size, so that's all it needs to download
  const info = await sheet.clone().resize(W / 2, (H * 5) / 2, { kernel: "linear" }).webp({ quality: 90, alphaQuality: 100, effort: 6, smartSubsample: true }).toFile(out + "campfire.webp");
  console.log("campfire.webp", Math.round(info.size / 1024), "KB");
  if (mode === "preview") await sheet.png().toFile(previewPath);
}
