// Renders the banner's artwork from the 3D model in campfire-model.mjs.
//   node scripts/render-campfire.mjs            writes src/assets/campfire.webp
//   node scripts/render-campfire.mjs preview    also writes a lit preview (path as next argument)
// Two lightings are stored apart, so the site can recolor daylight and flicker the fire:
// "ambient" is neutral light from the sky, "fire" is the light of the flames alone.
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { groundHeight, map, MAT, materialAt, noise } from "./campfire-model.mjs";

export const W = 560, H = 156;
const SCALE = 2, BASE = 68; // pixels per unit, and the screen height (in units) of the ground at z = 0
const TILT = (11 * Math.PI) / 180, CT = Math.cos(TILT), ST = Math.sin(TILT);
const DIR = [0, -ST, -CT], VIEW = [0, ST, CT];
const SPP = Number(process.env.SPP ?? 4);
const { hypot, max, min, abs } = Math;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a + (b - a) * t;
const sat = (v) => max(0, min(1, v));
const step = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const FLAMES = [[152, 5, 12], [154, 9, 22], [151, 13, 16], [153, 18, 26]];
const KEY = norm([-0.5, 0.78, 0.2]);

//                 base color            metal  rough
const SURFACE = {
  [MAT.ground]: [[0.2, 0.17, 0.12], 0, 1], [MAT.steel]: [[0.62, 0.65, 0.7], 1, 0.3], [MAT.cloth]: [[0.4, 0.035, 0.04], 0, 0.9],
  [MAT.wood]: [[0.34, 0.2, 0.1], 0, 0.8], [MAT.dark]: [[0.006, 0.006, 0.008], 0, 1], [MAT.stone]: [[0.24, 0.23, 0.22], 0, 0.9],
  [MAT.gold]: [[0.86, 0.56, 0.2], 1, 0.28], [MAT.plume]: [[0.52, 0.04, 0.035], 0, 0.8], [MAT.bark]: [[0.17, 0.11, 0.07], 0, 1],
  [MAT.coal]: [[0.06, 0.045, 0.04], 0, 0.9], [MAT.leather]: [[0.16, 0.08, 0.045], 0, 0.6], [MAT.mail]: [[0.3, 0.31, 0.34], 1, 0.5],
  [MAT.blade]: [[0.8, 0.83, 0.88], 1, 0.2], [MAT.rings]: [[0.5, 0.33, 0.18], 0, 0.9],
};

function shadow(p, to, from = 0.5) {
  const l = hypot(to[0] - p[0], to[1] - p[1], to[2] - p[2]), d = [(to[0] - p[0]) / l, (to[1] - p[1]) / l, (to[2] - p[2]) / l];
  let t = from, lit = 1;
  for (let i = 0; i < 70 && t < l - 1; i++) {
    const x = p[0] + d[0] * t;
    // The fuel sits inside the flames, so it casts no shadow of its own
    if (x > 140) break;
    const h = map(x, p[1] + d[1] * t, p[2] + d[2] * t);
    if (h < 0.02) return 0;
    lit = min(lit, (h * 9) / t);
    t += max(0.12, h * 0.8);
  }
  return sat(lit);
}
function occlusion(p, n) {
  let o = 0, k = 1;
  for (const h of [0.35, 0.9, 2, 4]) { o += max(0, h - min(map(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h), p[1] + n[1] * h + 0.3)) * k; k *= 0.5; }
  return max(0.06, 1 - o * 0.55);
}
/** What polished metal sees around it: bright overhead, a dark treeline, dim ground. */
function surroundings(r) {
  const sky = 0.2 + 0.85 * step(0.05, 0.9, r[1]);
  const trees = 1 - 0.65 * step(0.32, 0.02, abs(r[1] - 0.02));
  const strip = 1.5 * step(0.72, 0.97, dot(r, norm([-0.55, 0.7, 0.45]))) + 0.5 * step(0.8, 1, dot(r, norm([0.75, 0.45, 0.45])));
  return (r[1] > 0 ? sky : 0.2 + r[1] * 0.1) * trees + strip;
}

function shade(p, m, n) {
  let [base, metal, rough] = SURFACE[m];
  let glow = [0, 0, 0];
  const [x, y, z] = p;
  if (m === MAT.steel) { // brushed, scuffed, darker in the pits
    const wear = noise(x * 1.3, y * 1.3, z * 1.3) * 0.6 + noise(x * 4, y * 3, z * 4) * 0.4;
    rough += (wear - 0.5) * 0.22;
    const s = 0.78 + wear * 0.42;
    base = base.map((c) => c * s);
  } else if (m === MAT.blade) { // polish that comes and goes along its length
    const s = 0.5 + 0.75 * noise(y * 0.24 + x * 0.35, 4) + 0.2 * noise(y * 1.1, x * 2);
    base = base.map((c) => c * s);
  } else if (m === MAT.wood) {
    const s = 0.6 + noise(x * 0.9, y * 0.22, 3) * 0.5 + noise(x * 5, y * 0.5, 7) * 0.4;
    base = base.map((c) => c * s);
  } else if (m === MAT.rings) {
    const r = hypot(x - 103, y - 5.4) + noise(x * 0.5, y * 0.5) * 0.7, s = 0.62 + 0.5 * abs(Math.sin(r * 3.1)) - (abs(Math.sin(Math.atan2(y - 5.4, x - 103) * 2.5 + 1)) < 0.05 ? 0.35 : 0);
    base = base.map((c) => c * s);
  } else if (m === MAT.bark || m === MAT.stone) {
    const s = 0.55 + noise(x * 1.1, y * 1.1, z * 1.1) * 0.9;
    base = base.map((c) => c * s);
  } else if (m === MAT.ground) {
    const g = noise(x * 0.16, z * 0.2, 9), s = 0.55 + noise(x * 0.9, z * 1.1, 2) * 0.55 + noise(x * 3, z * 3, 6) * 0.35;
    const ash = step(17, 9, hypot(x - 153, (z - 2) * 1.15));
    base = [mix(0.15, 0.2, g), mix(0.17, 0.16, g), mix(0.09, 0.1, g)].map((c) => mix(c * s, 0.05 * s, ash * 0.85));
  } else if (m === MAT.cloth || m === MAT.plume) {
    const s = 0.75 + noise(x * 2.2, y * 1.2, z * 2) * 0.5;
    base = base.map((c) => c * s);
  } else if (m === MAT.coal) { // embers showing through the cracks
    const crack = step(0.56, 0.72, noise(x * 1.5, y * 1.8, z * 1.5)) * step(12, 4, hypot(x - 153, y - 3));
    glow = [crack * 1.6, crack * 0.42, crack * 0.06];
  }

  const ao = occlusion(p, n), up = 0.5 + n[1] * 0.5;
  const nv = max(0.02, dot(n, VIEW));
  const R = [2 * nv * n[0] - VIEW[0], 2 * nv * n[1] - VIEW[1], 2 * nv * n[2] - VIEW[2]];
  const fresnel = (1 - nv) ** 4;
  const nk = dot(n, KEY), keyLit = nk > 0 ? shadow(p, [x + KEY[0] * 40, y + KEY[1] * 40, z + KEY[2] * 40]) : 0;
  const a2 = max(0.08, rough) ** 4;
  const lobe = (l) => { const h = norm([l[0] + VIEW[0], l[1] + VIEW[1], l[2] + VIEW[2]]); const nh = max(0, dot(n, h)); return a2 / (Math.PI * (nh * nh * (a2 - 1) + 1) ** 2); };

  let sky;
  if (metal) {
    const s = surroundings(R) * 0.5 * (0.35 + 0.65 * ao) + 0.09 * up * ao + min(3, lobe(KEY)) * max(0, nk) * keyLit * 0.35 + max(0, nk) * keyLit * 0.12;
    sky = base.map((c) => c * s * (m === MAT.blade ? 1.7 : 1) + fresnel * 0.12 * ao);
  } else {
    const s = (0.16 + 0.5 * up) * ao + max(0, nk) * keyLit * 0.75;
    sky = base.map((c) => c * s);
  }

  const heat = [0, 0, 0];
  if (m !== MAT.coal || y < 6) for (const f of FLAMES) {
    const to = [f[0] - x, f[1] - y, f[2] - z], dist = hypot(...to), l = [to[0] / dist, to[1] / dist, to[2] / dist];
    const nl = dot(n, l);
    if (nl <= -0.25) continue;
    const s = shadow([x + n[0] * 0.15, y + n[1] * 0.15, z + n[2] * 0.15], f);
    if (!s) continue;
    const power = (2.5 / (1 + (dist / 27) ** 2)) * s * (m === MAT.ground ? step(135, 25, dist) : 1);
    const diffuse = metal ? max(0, nl) * (m === MAT.blade ? 0.36 : 0.3) : max(0, (nl + 0.2) / 1.2);
    const spec = metal ? min(4, lobe(l)) * max(0, nl) * 0.8 + fresnel * max(0, nl) * 0.8 : fresnel * 0.08;
    const tint = [1, 0.5, 0.17];
    for (let i = 0; i < 3; i++) heat[i] += (tint[i] * power * (base[i] * (diffuse + (metal ? spec : 0)) + (metal ? 0 : spec))) / FLAMES.length * 2.2;
  }
  const soft = 0.25 + 0.75 * ao;
  return [sky, heat.map((h, i) => h * soft + glow[i])];
}

function trace(sx, sy) {
  const v = BASE - sy, o = [sx + 1e-3, v * CT, -v * ST];
  let t = -75;
  const at = (k) => [o[0] + DIR[0] * k, o[1] + DIR[1] * k, o[2] + DIR[2] * k];
  if (sx > 66 && sx < 172) {
    for (let i = 0; i < 170 && t < 40; i++) {
      const p = at(t);
      if (p[1] < -1.5) break;
      const d = map(...p);
      if (d < 0.02) {
        if (p[1] < groundHeight(p[0], p[2])) break;
        const m = materialAt(...p), e = 0.07;
        const n = norm([
          map(p[0] + e, p[1], p[2]) - map(p[0] - e, p[1], p[2]),
          map(p[0], p[1] + e, p[2]) - map(p[0], p[1] - e, p[2]),
          map(p[0], p[1], p[2] + e) - map(p[0], p[1], p[2] - e)]);
        return shade(p, m, n);
      }
      t += max(0.015, d * 0.72);
    }
  }
  // Ground, seen at a shallow angle; it stops where the trees begin
  const hit = v * (CT + (ST * ST) / CT);
  const z = -v / ST;
  if (hit > 200 || z < -27 + noise(sx * 0.5, 1) * 3) return null;
  let p = [sx, 0, z];
  const h = groundHeight(sx, z);
  p = [sx, h, z + h * (CT / ST) * 0.25];
  const e = 0.25, k = 0.8;
  const n = norm([-(groundHeight(p[0] + e, p[2]) - groundHeight(p[0] - e, p[2])) / (2 * e) * k, 1, -(groundHeight(p[0], p[2] + e) - groundHeight(p[0], p[2] - e)) / (2 * e) * k]);
  return shade(p, MAT.ground, n);
}

const encode = (v) => 255 * min(1, (v / (1 + v * 0.18)) ** (1 / 2.2));

function row(y) {
  const out = new Float32Array(W * 7);
  for (let x = 0; x < W; x++) {
    let hits = 0; const sum = [0, 0, 0, 0, 0, 0];
    for (let j = 0; j < SPP; j++) for (let i = 0; i < SPP; i++) {
      const r = trace((x + (i + 0.5) / SPP) / SCALE, (y + (j + 0.5) / SPP) / SCALE);
      if (!r) continue;
      hits++;
      for (let c = 0; c < 3; c++) { sum[c] += min(2.5, r[0][c]); sum[c + 3] += min(2.5, r[1][c]); }
    }
    if (hits >= (SPP * SPP) / 2) { for (let c = 0; c < 6; c++) out[x * 7 + c] = encode(sum[c] / hits); out[x * 7 + 6] = 1; }
  }
  return out;
}

if (!isMainThread) {
  for (const y of workerData) parentPort.postMessage({ y, data: row(y) });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { finish } = await import("./campfire-assemble.mjs");
  const front = new Float32Array(W * H * 7), n = max(1, cpus().length - 4);
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((done, fail) => {
    const rows = []; for (let y = k; y < H; y += n) rows.push(y);
    new Worker(fileURLToPath(import.meta.url), { workerData: rows }).on("message", (r) => front.set(r.data, r.y * W * 7)).on("error", fail).on("exit", done);
  })));
  await finish(front, W, H, process.argv.slice(2));
}
