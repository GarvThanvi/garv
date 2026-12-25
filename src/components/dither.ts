/** Ordered dithering: brightness is held to a few steps, and a fixed 4 x 4 pattern of dots blends between them. */

export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

// Closer together in the dark, where the eye notices steps most. Fewer steps make the dots stronger.
export const STEPS = [0, 11, 20, 32, 48, 70, 96, 124, 154, 186, 220, 255];

// For each place in the pattern and each brightness, how much to scale the color by to land on a step.
const SCALE = new Float32Array(16 * 256);
for (let p = 0; p < 16; p++) {
  for (let v = 1; v < 256; v++) {
    const k = STEPS.findIndex((s) => s >= v);
    const between = (v - STEPS[k - 1]) / (STEPS[k] - STEPS[k - 1]);
    SCALE[p * 256 + v] = STEPS[between > BAYER[p] ? k : k - 1] / v;
  }
}

/** Dithers RGBA pixels in place. Hue is kept, so colors stay clean instead of speckling. */
export function dither(px: Uint8ClampedArray, width: number) {
  for (let i = 0, n = 0; i < px.length; i += 4, n++) {
    const x = n % width;
    const y = (n / width) | 0;
    const s = SCALE[((y & 3) * 4 + (x & 3)) * 256 + Math.max(px[i], px[i + 1], px[i + 2])];
    px[i] *= s;
    px[i + 1] *= s;
    px[i + 2] *= s;
  }
}
