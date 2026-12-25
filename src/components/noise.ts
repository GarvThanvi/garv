/** Smooth value noise, 0 to 1. Values are looked up instead of computed. */
const LATTICE = Float32Array.from({ length: 4096 }, (_, i) => {
  const n = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
});
export function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let u = x - xi;
  let v = y - yi;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = LATTICE[(xi + yi * 57) & 4095];
  const b = LATTICE[(xi + 1 + yi * 57) & 4095];
  const c = LATTICE[(xi + (yi + 1) * 57) & 4095];
  const d = LATTICE[(xi + 1 + (yi + 1) * 57) & 4095];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
