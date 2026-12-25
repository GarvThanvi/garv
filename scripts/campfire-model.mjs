// The banner's knight, seat, shield and fire pit as signed distance fields.
// Units: x runs right, y is height above the ground, z comes toward the viewer.

export const MAT = { none: 0, ground: 1, steel: 2, cloth: 3, wood: 4, dark: 5, stone: 6, gold: 7, plume: 8, bark: 9, coal: 10, leather: 11, mail: 12, rings: 13, blade: 14 };

const { hypot, abs, max, min, sin, cos, sqrt, atan2, floor, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fract = (v) => v - floor(v);

const hash = (x, y, z) => { const n = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - floor(n); };
export function noise(x, y, z = 0) {
  const X = floor(x), Y = floor(y), Z = floor(z);
  let u = x - X, v = y - Y, w = z - Z;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
    l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
}

const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };

function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
  const k0 = sqrt(a * a + b * b + c * c);
  const k1 = sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2);
  return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

/** Tapered capsule. Leaves the position along it in `along`. */
let along = 0;
function cone(x, y, z, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  along = t;
  return hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}

/** Overlapping plates: each one flares out toward its lower edge, then steps back in. */
const lame = (t, count, depth) => { const f = fract(t * count); return depth * (f < 0.86 ? f / 0.86 : (1 - f) / 0.14); };

// ---- joints ----
const NEAR = { hip: [104.5, 14.6, 4.6], knee: [117.2, 16.4, 7.4], ankle: [115.6, 2.9, 7.2], toe: [123.6, 0.9, 8.6] };
const FAR = { hip: [104.5, 14.6, -4.6], knee: [119.6, 17, -6], ankle: [120.8, 2.9, -6], toe: [129, 0.9, -7] };
export const SWORD = { x: 126.5, top: 38.6 };

function leg(x, y, z, L, side, out) {
  const { hip, knee, ankle, toe } = L;
  if (hypot(x - knee[0], y - 9, z - knee[2]) > 28) return out(hypot(x - knee[0], y - 9, z - knee[2]) - 22, MAT.steel);
  // Cuisse, with tasset plates hanging over the top of it
  out(cone(x, y, z, hip, knee, 4, 3), MAT.steel);
  const tas = [hip[0] + 6.6, hip[1] + 1.6, hip[2] + side * 0.9];
  let d = cone(x, y, z, [hip[0] - 1, hip[1] + 0.6, hip[2] + side * 0.4], tas, 4.7, 4.4);
  out(d - lame(along, 3, 0.5), along > 0.93 ? MAT.gold : MAT.steel);
  // Knee: pointed cop with a side wing, one plate above and one below
  d = ell(x, y, z, knee[0] + 0.5, knee[1] + 0.2, knee[2], 3.5, 3.5, 3.5);
  d = smin(d, cone(x, y, z, knee, [knee[0] + 3.7, knee[1] + 1.7, knee[2]], 2, 0.4), 1.4);
  out(d, MAT.steel);
  const wx = x - knee[0] + 1.2, wy = y - knee[1] + 0.2, wz = z - knee[2] - side * 3.1;
  d = ell(wx, wy, wz, 0, 0, 0, 3.1, 3, 0.75);
  out(d, hypot(wx, wy) > 2.45 ? MAT.gold : MAT.steel);
  out(ell(wx, wy, wz, 0, 0, side * 0.6, 0.8, 0.8, 0.7), MAT.gold);
  out(cone(x, y, z, [knee[0] - 3.4, knee[1] - 0.4, knee[2]], [knee[0] - 1.6, knee[1], knee[2]], 3.5, 3.75), MAT.steel);
  out(cone(x, y, z, [knee[0] + 0.1, knee[1] - 3.9, knee[2]], [knee[0] + 0.3, knee[1] - 2.2, knee[2]], 3, 3.4), MAT.steel);
  // Greave with a ridge down the shin and a calf behind it
  d = cone(x, y, z, [knee[0], knee[1] - 2.6, knee[2]], ankle, 2.7, 1.75);
  d = smin(d, ell(x, y, z, (knee[0] * 2 + ankle[0]) / 3 - 1, 9.6, knee[2], 2.7, 4.6, 2.6), 1.2);
  const ridge = max(0, 0.45 - abs(z - knee[2]) * 0.5) * (x > ankle[0] ? 1 : 0);
  out(d - ridge, MAT.steel);
  out(cone(x, y, z, [ankle[0], ankle[1] + 0.9, ankle[2]], [ankle[0], ankle[1] + 0.3, ankle[2]], 2.3, 2.5), MAT.gold);
  // Sabaton
  d = smin(ell(x, y, z, ankle[0] - 0.3, 1.8, ankle[2], 2.6, 2.1, 2), cone(x, y, z, [ankle[0] + 0.4, 1.7, ankle[2]], toe, 2, 0.6), 0.8);
  out(max(d - lame(along, 5, 0.32), -y), MAT.steel);
}

function arm(x, y, z, side, out) {
  const s = [107.2, 31, side * 7.4], e = side > 0 ? [112.8, 22.6, 10.4] : [115, 23.4, -9.2];
  const w = side > 0 ? [122.8, 29.4, 3.4] : [123, 32.6, -3.2];
  out(cone(x, y, z, s, e, 2.7, 2.3), MAT.mail);
  let d = cone(x, y, z, [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2, (s[2] + e[2]) / 2], e, 2.9, 2.7);
  out(d - lame(along, 2, 0.25), MAT.steel);
  // Forearm guard, opening into a flared cuff
  d = cone(x, y, z, e, w, 2.6, 1.8);
  out(d, MAT.steel);
  const c = [e[0] + (w[0] - e[0]) * 0.68, e[1] + (w[1] - e[1]) * 0.68, e[2] + (w[2] - e[2]) * 0.68];
  d = cone(x, y, z, w, c, 1.9, 3);
  out(d, along > 0.86 ? MAT.gold : MAT.steel);
  // Elbow cop and its fan
  d = smin(ell(x, y, z, e[0], e[1], e[2], 3, 3, 3), cone(x, y, z, e, [e[0] - 1.6, e[1] - 3.6, e[2]], 1.6, 0.3), 1.2);
  out(d, MAT.steel);
  const fx = x - e[0] - 0.7, fy = y - e[1] - 0.6, fz = z - e[2] - side * 2.5;
  out(ell(fx, fy, fz, 0, 0, 0, 2.7, 2.7, 0.7), hypot(fx, fy) > 2.05 ? MAT.gold : MAT.steel);
  // Gauntlet closed around the grip
  const hy = side > 0 ? 30.2 : 33.8;
  d = ell(x, y, z, SWORD.x - 0.4, hy, side * 0.7, 2.7, 1.95, 2.5);
  d = smin(d, cone(x, y, z, w, [SWORD.x - 0.6, hy, side * 0.8], 1.8, 1.8), 0.7);
  const finger = x > SWORD.x - 1.6 ? abs(sin((y - hy) * 3.1)) * 0.28 : 0;
  out(d + 0.28 - finger - lame(clamp((x - w[0]) / 5, 0, 1), 3, 0.2), MAT.steel);
  // Pauldron: a deep shoulder cap over three plates running down the arm
  if (hypot(x - s[0], y - s[1], z - s[2]) < 16) {
    const ax = x - s[0], ay = y - s[1], az = z - s[2];
    d = ell(ax, ay, az, -0.2, 0.9, side * 0.6, 5.5, 4.7, 4.6);
    out(d, ay < -0.6 && ay > -1.25 ? MAT.gold : MAT.steel);
    d = cone(x, y, z, [s[0] + 0.4, s[1] - 0.4, s[2] + side * 0.6], [s[0] + 3.2, s[1] - 5.2, s[2] + side * 1.8], 4.5, 3.3);
    out(d - lame(along, 3, 0.5), MAT.steel);
    // Raised guard beside the neck
    d = ell(ax, ay, az, 0.6, 5, -side * 1.2, 4, 2.4, 0.75);
    out(d, ay > 6.3 ? MAT.gold : MAT.steel);
  }
}

const HELM = { x: 111.7, y: 41.9, tilt: -0.12 };
function helm(X, Y, z, out) {
  const px = X - HELM.x, py = Y - HELM.y;
  if (hypot(px, py, z) > 14) return out(hypot(px, py, z) - 10, MAT.steel);
  const c = cos(HELM.tilt), s = sin(HELM.tilt);
  const x = px * c + py * s, y = -px * s + py * c, n = abs(z);
  // Skull with a low comb
  let d = ell(x, y, z, -0.5, 0.3, 0, 4.9, 5.6, 4.3);
  d = smin(d, ell(x, y, z, -0.7, 0.8, 0, 5, 5.9, 0.5), 0.5);
  const lower = cone(x, y, z, [-0.6, -2, 0], [0, -5.2, 0], 4.2, 3.7);
  d = smin(d, lower, 1);
  const eye = max(abs(y - 0.6) - 0.68, 0.7 - x, 0.55 - n);
  out(max(d, -eye, x > 0.9 && y < 2 ? x - 0.9 : -9), y < -4.7 ? MAT.gold : MAT.steel);
  // Visor: a tall flat face drawn to a ridge down the middle, with an eye slit and breathing slots either side
  let v = ell(x, y, n, 0.4, -1.2, -1.4, 5.9, 7.4, 6);
  v = max(v, -(x + 0.1 + y * 0.05), -y - 6.3 + x * 0.12, (x * 0.93 + y * 0.37) - 5.75, (x * 0.95 - y * 0.3) - 6.5);
  const slot = y < -1.5 && y > -4.6 && x > 1.5 && x < 5.1 && n > 0.8 && fract((x - 1.5) / 1.2) < 0.42;
  if (eye < 0) out(v + 0.7, MAT.dark);
  else if (slot) out(v + 0.6, MAT.dark);
  else out(v, (y > 1.5 && y < 2.6) || (n < 0.55 && x > 3) ? MAT.gold : MAT.steel);
  // Hinge
  out(ell(x, y, n, -0.2, 1.7, 4.5, 1.15, 1.15, 0.6), MAT.gold);
  // Tail plates over the back of the neck
  d = cone(x, y, z, [-2.2, -3.4, 0], [-4.4, -6.6, 0], 3.7, 3.4);
  out(d - lame(along, 2, 0.4), MAT.steel);
  out(cone(x, y, z, [-1.4, 5.6, 0], [-1.7, 7.2, 0], 0.9, 0.7), MAT.gold);
}

const PLUME = [[110.6, 48.8, 1], [107.6, 50, 2.2], [103.8, 48.8, 3], [100.6, 44.8, 3.1], [98.2, 39.8, 2.8], [96, 34.6, 2], [92.6, 29.6, 0.3]];
function plume(x, y, z, out) {
  if (x > 116 || x < 88 || y < 25) return out(hypot(max(0, x - 113, 93 - x), max(0, 30 - y)) + 1, MAT.plume);
  let best = 99, bt = 0;
  for (let i = 1; i < PLUME.length; i++) {
    const a = PLUME[i - 1], b = PLUME[i];
    const d = cone(x, y, z * 1.35, [a[0], a[1], 0], [b[0], b[1], 0], a[2], b[2]);
    if (d < best) { best = d; bt = i - 1 + along; }
  }
  const i = min(PLUME.length - 2, floor(bt)), a = PLUME[i], b = PLUME[i + 1];
  const nx = -(b[1] - a[1]), ny = b[0] - a[0], len = hypot(nx, ny);
  const across = ((x - a[0]) * nx + (y - a[1]) * ny) / len;
  const hair = sin(across * 4.6 + z * 3 + bt * 1.7) * 0.22 + (noise(across * 2.4 + 20, bt * 1.6, z * 1.2) - 0.5) * 0.95 * min(1, bt * 0.6);
  out((best - hair) * 0.62, MAT.plume);
}

function cape(x, y, z, out) {
  if (y > 36 || x > 112 || x < 74) return out(hypot(max(0, y - 34), max(0, x - 106), max(0, 78 - x)) + 1, MAT.cloth);
  const h = clamp(y / 33, 0, 1), f = 1 - h;
  const cx = 105.2 - 5 * f - 9.5 * f * f, flare = max(0, 1 - y / 4);
  const rx = 5 + 3.8 * f + flare * flare * 2.6, rz = 8 + 3.6 * f + flare * 1.2;
  const u = (x - cx) / rx, v = z / rz, a = atan2(v, -u);
  const folds = sin(a * 6.2 + 0.6 + f * 0.9) * 0.95 + sin(a * 13 + 2 + f * 2.2) * 0.4 + (noise(a * 3, y * 0.13, 4) - 0.5) * 1.5;
  let d = (hypot(u, v) - 1) * min(rx, rz) - folds * (0.12 + f * 0.95);
  const torn = 0.2 + max(0, noise(a * 7.5, 1.5, 2) - 0.42) * 7 + max(0, noise(a * 23, 7, 2) - 0.5) * 2.6;
  d = max(d, torn - y, y - 34.5, x - cx - rx * 0.35);
  out(d * 0.6, MAT.cloth);
}

function shield(X, Y, Z, out) {
  const x = X - 81.5, py = Y - 9.6, pz = Z - 14.5, t = 0.2;
  if (hypot(x, py, pz) > 16) return out(hypot(x, py, pz) - 11, MAT.wood);
  const yaw = 0.42; // turned a little toward the fire
  const x1 = x * cos(yaw) - pz * sin(yaw), z1 = x * sin(yaw) + pz * cos(yaw);
  const y = py * cos(t) + z1 * sin(t), z = -py * sin(t) + z1 * cos(t);
  const r = hypot(x1, y), dome = z + r * r * 0.012;
  const board = x1 * cos(0.12) + y * sin(0.12);
  const gap = abs(fract(board / 3.1 + 0.5) - 0.5) < 0.05 ? 0.3 : 0;
  out(max(abs(dome) - 0.55 + gap, r - 9), MAT.wood);
  const nick = max(0, noise(atan2(y, x1) * 4, 3, 1) - 0.72) * 1.6;
  out(hypot(max(0, abs(r - 8.8) - 0.55), dome) - 0.8 + nick, MAT.steel);
  out(ell(x1, y, z, 0, 0, 0.4, 2.7, 2.7, 1.9), MAT.steel);
  out(max(r - 3.6, abs(dome - 0.55) - 0.25), MAT.steel);
  const k = atan2(y, x1), kk = (floor((k / PI) * 5) + 0.5) * (PI / 5);
  out(hypot(x1 - cos(kk) * 8.8, y - sin(kk) * 8.8, dome - 0.8) - 0.5, MAT.gold);
}

function seat(x, y, z, out) {
  // A felled log, its sawn end toward the viewer
  const r = hypot(x - 103, y - 5.4), a = atan2(y - 5.4, x - 103);
  const bark = noise(a * 5, z * 0.25, 1) * 0.9 + sin(a * 22 + noise(a * 3, z * 0.3) * 4) * 0.16;
  const side = r - 5.2 - bark * 0.7;
  out(max(side, abs(z) - 13) * 0.8, z > 12.75 && r < 5 ? MAT.rings : MAT.bark);
}

const STONES = [];
for (let i = 0; i < 11; i++) {
  const a = (i / 11) * PI * 2 + 0.2, k = hash(i, 3, 1);
  STONES.push([153 + cos(a) * (11.4 + k), 0.8, 2 + sin(a) * 9.5, 2.3 + k * 1.1, 1.7 + hash(i, 9, 2) * 1.1, 2 + hash(i, 5, 7) * 0.7]);
}
const FUEL = [[[143.5, 0.9, 5], [156, 6.4, 1]], [[162.5, 0.9, 6], [150, 6.8, 1.6]], [[147, 0.9, 9.6], [155.5, 5.6, -0.5]], [[160, 0.8, -4], [150, 5.6, 4]], [[145, 0.9, -1], [160, 1.4, 7]]];
function pit(x, y, z, out) {
  const away = hypot(x - 153, y - 3, z - 2);
  if (away > 24) return out(away - 18, MAT.stone);
  const rough = (noise(x * 0.8, y * 0.8, z * 0.8) - 0.5) * 0.8;
  for (const s of STONES) out((ell(x, y, z, ...s) - rough) * 0.8, MAT.stone);
  for (const [a, b] of FUEL) out((cone(x, y, z, a, b, 1.35, 1.05) - (noise(x, y * 1.4, z) - 0.5) * 0.7) * 0.8, MAT.coal);
}

function sword(x, y, z, out) {
  const dx = x - SWORD.x;
  if (abs(dx) > 9 || abs(z) > 9) return out(hypot(max(0, abs(dx) - 7), max(0, abs(z) - 7)) + 1, MAT.steel);
  // Blade turned three-quarters, so both the flat and an edge show
  const t = 0.5, u = dx * cos(t) + z * sin(t), v = -dx * sin(t) + z * cos(t);
  const wide = 2.15 - 0.45 * smooth(26, 4, y) - 1.6 * smooth(4, 0, y);
  const fuller = abs(u) < 0.55 && y > 7 ? 0.42 : 0;
  out(max((abs(v) / 1.5 + abs(u) / wide - 1) * 0.75 + fuller, y - 26, -y), MAT.blade);
  // Guard, swept toward the blade at the tips
  const g = hypot(y - 26.4 + u * u * 0.032, v) - 0.72 + abs(u) * 0.02;
  out(max(g, abs(u) - 6.2), MAT.gold);
  out(hypot(abs(u) - 6.1, y - 25.1, v) - 0.95, MAT.gold);
  out(ell(u, y, v, 0, 26.3, 0, 1.6, 1.3, 1.2), MAT.gold);
  out(cone(x, y, z, [SWORD.x, 26.5, 0], [SWORD.x, 36.4, 0], 0.85, 0.75) - abs(sin(y * 3)) * 0.12, MAT.leather);
  // Wheel pommel with a red stone
  out(ell(u, y, v, 0, 37.6, 0, 1.9, 1.9, 1.05), MAT.gold);
  out(ell(u, y, v, 0, 37.6, 0.8, 0.8, 0.8, 0.6), MAT.plume);
}

function body(x, y, z, out) {
  if (hypot(x - 107, y - 24, z) > 24) return out(hypot(x - 107, y - 24, z) - 18, MAT.steel);
  // Local frame leaning with the spine
  const t = 0.27, px = x - 104.2, py = y - 14, u = px * cos(t) - py * sin(t), v = px * sin(t) + py * cos(t);
  // Breastplate with a keel, over a narrow waist
  let d = ell(u, v, z, 0.3, 13.2, 0, 6.1, 7.6, 7.2);
  d = smin(d, ell(u, v, z, 0, 6, 0, 4.7, 4.6, 5.6), 2);
  d -= u > 0 ? max(0, 0.7 - abs(z) * 0.28) : 0;
  const edge = v - 9.4 + z * z * 0.09;
  out(d - (edge > 0 && edge < 0.7 ? 0.28 : 0), edge > 0 && edge < 0.7 ? MAT.gold : MAT.steel);
  // Belt and skirt of plates
  out(max(hypot(u * 1.1, z * 0.94) - 5.8, abs(v - 4.3) - 0.85), MAT.leather);
  out(ell(u, v, z, 5.2, 4.3, 0, 0.8, 1.3, 1.5), MAT.gold);
  d = cone(u, v, z * 0.82, [0, 4, 0], [0.4, -1.4, 0], 5.1, 6.3);
  out(d - lame(along, 3, 0.55), MAT.steel);
  // Throat plates
  d = cone(x, y, z, [109, 31, 0], [111, 36.4, 0], 5, 3.7);
  out(d - lame(1 - along, 3, 0.4), MAT.steel);
}

let D = 0, M = 0;
const keep = (d, m) => { if (d < D) { D = d; M = m; } };
/** Distance to everything but the ground, which is handled on its own. */
export function map(x, y, z) {
  D = 60; M = 0;
  if (x > 135) { pit(x, y, z, keep); if (x > 142) return D; }
  leg(x, y, z, NEAR, 1, keep); leg(x, y, z, FAR, -1, keep);
  body(x, y, z, keep); arm(x, y, z, 1, keep); arm(x, y, z, -1, keep);
  helm(x, y, z, keep); plume(x, y, z, keep); cape(x, y, z, keep);
  sword(x, y, z, keep); seat(x, y, z, keep); shield(x, y, z, keep);
  if (x > 125) pit(x, y, z, keep);
  return D;
}
export const materialAt = (x, y, z) => { map(x, y, z); return M; };
export const groundHeight = (x, z) => (noise(x * 0.11, z * 0.13, 8) - 0.5) * 1.1 + (noise(x * 0.6, z * 0.7, 3) - 0.5) * 0.55 + (noise(x * 2, z * 2, 5) - 0.5) * 0.25;
