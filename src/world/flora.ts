import * as THREE from "three";
import { noise } from "@/components/noise";
import { box, Builder, cyl, dice, gem, lump, type Paints, turnTo } from "./kit";
import { EDGE, type Land, toLevel, toPath, toWater } from "./land";

/** Everything that grows, and the rocks between. Each kind is one model drawn many times. */

export type Trunk = { x: number; z: number; r: number };

type Seen = { x: number; z: number; fx: number; fz: number; spread: number; walker: THREE.Vector3; near: number; reach: number };

/** Many copies of one model, of which only those in view are drawn. Far ones can use a simpler model. */
class Herd {
  private near: THREE.InstancedMesh;
  private far: THREE.InstancedMesh | null = null;
  constructor(private spots: { x: number; z: number }[], private at: Float32Array, private tint: Float32Array, scene: THREE.Object3D, geo: THREE.BufferGeometry, paint: THREE.Material, private cast: boolean, private kind: "tree" | "small" | "big", simple?: THREE.BufferGeometry) {
    const make = (g: THREE.BufferGeometry, shadow: boolean) => {
      const m = new THREE.InstancedMesh(g, paint, spots.length);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };
    this.near = make(geo, cast);
    if (simple) this.far = make(simple, false);
  }
  pick(v: Seen) {
    const count = [0, 0];
    const wide = this.kind === "tree" ? 4.5 : 1.5;
    const reach = this.kind === "tree" ? 1e9 : (this.kind === "small" ? v.reach : v.reach * 1.6) ** 2;
    for (let i = 0; i < this.spots.length; i++) {
      const { x, z } = this.spots[i];
      const dx = x - v.x;
      const dz = z - v.z;
      const d = dx * dx + dz * dz;
      if (d > reach) continue;
      const along = dx * v.fx + dz * v.fz;
      const seen = d < 81 || (along > 0 && Math.abs(dx * v.fz - dz * v.fx) < along * v.spread + wide);
      // Trees behind you still throw their shadows in front of you
      if (!seen && !(this.cast && (x - v.walker.x) ** 2 + (z - v.walker.z) ** 2 < 28 * 28)) continue;
      const k = this.far && d > v.near * v.near ? 1 : 0;
      const m = k ? this.far! : this.near;
      const n = count[k]++;
      const to = m.instanceMatrix.array as Float32Array;
      for (let j = 0; j < 16; j++) to[n * 16 + j] = this.at[i * 16 + j];
      const c = m.instanceColor!.array as Float32Array;
      for (let j = 0; j < 3; j++) c[n * 3 + j] = this.tint[i * 3 + j];
    }
    [this.near, this.far].forEach((m, k) => {
      if (!m) return;
      m.count = count[k];
      m.visible = count[k] > 0;
      for (const [a, size] of [[m.instanceMatrix, 16], [m.instanceColor!, 3]] as const) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, count[k] * size);
        a.needsUpdate = true;
      }
    });
  }
}

export class Forest {
  readonly herds: Herd[] = [];
  private last = { x: 1e9, z: 0, yaw: 0, pitch: 0, reach: 0, aspect: 0 };
  /** Picks out what the camera can see. There's room to spare around the edges, so it only needs doing now and then. */
  look(camera: THREE.PerspectiveCamera, walker: THREE.Vector3, reach: number) {
    const e = camera.matrixWorld.elements;
    const [fx, fy, fz] = [-e[8], -e[9], -e[10]];
    const yaw = Math.atan2(fx, fz);
    const pitch = Math.asin(Math.max(-1, Math.min(1, fy)));
    const { x, z } = camera.position;
    const was = this.last;
    if (Math.hypot(x - was.x, z - was.z) < 0.8 && Math.abs(turnTo(was.yaw, yaw)) < 0.09 && Math.abs(pitch - was.pitch) < 0.1 && reach === was.reach && camera.aspect === was.aspect) return;
    this.last = { x, z, yaw, pitch, reach, aspect: camera.aspect };
    const half = (camera.fov * Math.PI) / 360;
    const spread = Math.tan(Math.min(1.45, Math.atan((Math.tan(half) * camera.aspect) / Math.max(0.35, Math.cos(Math.min(1.3, Math.abs(pitch) + half * 0.6)))) + 0.14));
    const flat = Math.hypot(fx, fz) || 1;
    for (const h of this.herds) h.pick({ x, z, fx: fx / flat, fz: fz / flat, spread, walker, near: reach * 0.8, reach });
  }
}

/** One skirt of a pine: ragged boughs that droop at the tips. */
function skirt(r: number, h: number, seed: number, n = 11) {
  const pos: number[] = [];
  const random = dice(seed);
  const rim = Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2;
    const long = r * (i % 2 ? 0.62 : 0.92 + random() * 0.2);
    return [Math.cos(a) * long, i % 2 ? h * 0.12 : -h * 0.08 - random() * h * 0.1, Math.sin(a) * long];
  });
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length];
    pos.push(0, h, 0, ...b, ...a);
    pos.push(0, h * 0.25, 0, ...a, ...b);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

function pine(seed: number, simple = false) {
  const b = new Builder();
  const random = dice(seed);
  if (simple) {
    b.add(cyl(0.05, 0.24, 7, 4), "#4a3626", { at: [0, 3.5, 0], top: "#6b5038" });
    for (let i = 0; i < 5; i++) b.add(skirt(1.8 * (1 - (i / 4) * 0.82), 2.1 - i * 0.15, seed + i, 5), "#22402f", { at: [0, 1.6 + i * 1.4, 0], turn: [0, random() * 6, 0], top: "#3f6640", vary: 0.13 });
    return b.build();
  }
  b.add(cyl(0.05, 0.24, 7, 6), "#4a3626", { at: [0, 3.5, 0], top: "#6b5038" });
  for (let i = 0; i < 3; i++) b.add(cyl(0.02, 0.05, 0.7, 4), "#4a3626", { at: [Math.cos(i * 2.3) * 0.3, 1.1 + i * 0.25, Math.sin(i * 2.3) * 0.3], turn: [Math.sin(i * 2.3) * 1.3, 0, -Math.cos(i * 2.3) * 1.3] });
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    b.add(skirt(1.85 * (1 - t * 0.82) * (0.92 + random() * 0.16), 1.65 - t * 0.35, seed + i), "#22402f", { at: [(random() - 0.5) * 0.12, 1.65 + i * 0.95, (random() - 0.5) * 0.12], turn: [0, random() * 6, 0], top: "#3f6640", vary: 0.13 });
  }
  return b.build();
}

function leafy(seed: number, birch: boolean, simple = false) {
  const b = new Builder();
  const random = dice(seed);
  const bark = birch ? "#cfc9ba" : "#5a4531";
  const tall = birch ? 4.4 : 3.3;
  b.add(cyl(birch ? 0.09 : 0.2, birch ? 0.15 : 0.36, tall, simple ? 4 : 7), bark, { at: [0, tall / 2, 0] });
  if (simple) { /* no twigs from here */ }
  else if (birch) for (let i = 0; i < 9; i++) b.add(box(0.13, 0.05, 0.04), "#3a342e", { at: [Math.cos(i * 2.4) * 0.12, 0.4 + i * 0.42, Math.sin(i * 2.4) * 0.12], turn: [0, -i * 2.4 + Math.PI / 2, 0] });
  else for (let i = 0; i < 4; i++) {
    b.add(cyl(0.07, 0.16, 1.7, 5), bark, { at: [Math.cos(i * 1.7) * 0.55, tall - 0.1, Math.sin(i * 1.7) * 0.55], turn: [Math.sin(i * 1.7) * 0.8, 0, -Math.cos(i * 1.7) * 0.8] });
    b.add(cyl(0.05, 0.16, 0.7, 5), bark, { at: [Math.cos(i * 1.6) * 0.36, 0.12, Math.sin(i * 1.6) * 0.36], turn: [Math.sin(i * 1.6) * -1.15, 0, Math.cos(i * 1.6) * 1.15] });
  }
  const clumps = birch ? 7 : 11;
  for (let i = 0; i < clumps; i++) {
    const a = i * 2.4;
    const out = birch ? 0.75 : 1.35 * Math.sqrt((i + 0.5) / clumps) + 0.25;
    const r = (birch ? 0.75 : 1.05) * (0.8 + random() * 0.4);
    b.add(lump(r, 0.28, seed + i, simple ? 0 : 1), birch ? "#5d7a35" : "#35552f", { at: [Math.cos(a) * out, tall + (birch ? i * 0.35 - 0.7 : 0.6 + (1 - out / 1.8) * 1.5 + random() * 0.5), Math.sin(a) * out], size: [1, 0.78, 1], top: birch ? "#a4b04e" : "#648546", vary: 0.12 });
  }
  return b.build();
}

function tuft() {
  const pos: number[] = [];
  const col: number[] = [];
  const nor: number[] = [];
  const low = new THREE.Color("#3f5a2c");
  const tip = new THREE.Color("#93a850");
  for (let i = 0; i < 5; i++) {
    const a = i * 1.35;
    const x = Math.cos(a) * 0.09;
    const z = Math.sin(a) * 0.09;
    const h = 0.26 + (i % 3) * 0.09;
    pos.push(x - Math.sin(a) * 0.035, 0, z + Math.cos(a) * 0.035, x + Math.sin(a) * 0.035, 0, z - Math.cos(a) * 0.035, x * 2.3, h, z * 2.3);
    for (const c of [low, low, tip]) { col.push(c.r, c.g, c.b); nor.push(0, 1, 0); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

function flower(petal: string, tall: number) {
  const b = new Builder();
  b.add(box(0.018, tall, 0.018), "#587038", { at: [0, tall / 2, 0] });
  for (let i = 0; i < 5; i++) b.add(box(0.065, 0.02, 0.05), petal, { at: [Math.cos(i * 1.257) * 0.055, tall, Math.sin(i * 1.257) * 0.055], turn: [0, -i * 1.257, 0.25] });
  b.add(box(0.045, 0.04, 0.045), "#e8b84a", { at: [0, tall + 0.01, 0] });
  return b.build();
}

function fern() {
  const b = new Builder();
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    b.within([0, 0.05, 0], [0, a, 0], () => {
      b.add(box(0.16, 0.015, 0.4), "#3a5e2f", { at: [0, 0.14, 0.2], turn: [-0.7, 0, 0] });
      b.add(box(0.11, 0.015, 0.34), "#5f8440", { at: [0, 0.27, 0.5], turn: [0.05, 0, 0] });
      b.add(box(0.06, 0.015, 0.2), "#7b9a4c", { at: [0, 0.23, 0.74], turn: [0.55, 0, 0] });
    });
  }
  return b.build();
}

export const mushroom = (cap: string) => {
  const b = new Builder();
  for (const [x, z, s] of [[0, 0, 1], [0.13, 0.06, 0.65], [-0.07, 0.12, 0.5]]) {
    b.within([x, 0, z], [0, 0, x], () => {
      b.add(cyl(0.028, 0.04, 0.14, 6), "#e6dcc4", { at: [0, 0.07, 0] });
      b.add(new THREE.SphereGeometry(0.095, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), cap, { at: [0, 0.12, 0] });
      for (let i = 0; i < 5; i++) b.add(box(0.022, 0.014, 0.022), "#f4ead6", { at: [Math.cos(i * 1.3) * 0.055, 0.195 - (i % 2) * 0.012, Math.sin(i * 1.3) * 0.055] });
    }, s);
  }
  return b.build();
};

export function plant(scene: THREE.Object3D, land: Land, paint: Paints, lite: boolean) {
  const random = dice(4242);
  const trunks: Trunk[] = [];
  const forest = new Forest();
  const at = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const tint = new THREE.Color();

  const strew = (geo: THREE.BufferGeometry, material: THREE.Material, spots: { x: number; z: number; s: number; sink?: number }[], cast: boolean, lean = 0, kind: "tree" | "small" | "big" = "small", simple?: THREE.BufferGeometry) => {
    const where = new Float32Array(spots.length * 16);
    const tints = new Float32Array(spots.length * 3);
    spots.forEach(({ x, z, s, sink = 0.04 }, i) => {
      q.setFromEuler(new THREE.Euler((random() - 0.5) * lean, random() * Math.PI * 2, (random() - 0.5) * lean));
      at.compose(new THREE.Vector3(x, land.soil(x, z) - sink, z), q, new THREE.Vector3(s, s * (0.9 + random() * 0.25), s));
      at.toArray(where, i * 16);
      const k = 0.82 + random() * 0.36;
      tint.setRGB(k * (0.95 + random() * 0.12), k, k * (0.92 + random() * 0.1)).toArray(tints, i * 3);
    });
    if (spots.length) forest.herds.push(new Herd(spots, where, tints, scene, geo, material, cast, kind, simple));
  };

  // Trees: thick at the edge of the world, loose groves inside it, never on a path or in a yard
  const kinds: { x: number; z: number; s: number }[][] = [[], [], [], [], []];
  for (let tries = 0; tries < 9000 && trunks.length < 520; tries++) {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 80;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const rim = r > EDGE - 4;
    const grove = noise(x * 0.075 + 30, z * 0.075 + 8);
    if (!rim && grove < 0.44) continue;
    if (toWater(x, z) < 1.8 || toPath(x, z) < 2.5 || toLevel(x, z) < 1.2) continue;
    const gap = rim ? 2.5 : 3;
    if (trunks.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < gap * gap)) continue;
    const pick = random();
    const kind = rim || grove > 0.55 ? Math.floor(pick * 3) : pick < 0.45 ? Math.floor(pick * 6) : pick < 0.75 ? 3 : 4;
    const s = kind < 3 ? 0.8 + random() * 0.6 : 0.85 + random() * 0.4;
    kinds[kind].push({ x, z, s });
    trunks.push({ x, z, r: (kind === 3 ? 0.45 : 0.3) * s });
  }
  const shapes = [pine(11), pine(57), pine(93), leafy(5, false), leafy(21, true)];
  const plain = [pine(11, true), pine(57, true), pine(93, true), leafy(5, false, true), leafy(21, true, true)];
  kinds.forEach((spots, i) => strew(shapes[i], paint.tree, spots, true, 0.07, "tree", plain[i]));

  const scatter = (count: number, ok: (x: number, z: number) => boolean, s: [number, number], reach = EDGE + 4) => {
    const spots: { x: number; z: number; s: number }[] = [];
    for (let tries = 0; tries < count * 12 && spots.length < count; tries++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * reach;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (ok(x, z)) spots.push({ x, z, s: s[0] + random() * (s[1] - s[0]) });
    }
    return spots;
  };
  const open = (x: number, z: number) => toPath(x, z) > 0.95 && toWater(x, z) > 0.9 && toLevel(x, z) > -2.4;
  strew(tuft(), paint.grass, scatter(lite ? 9000 : 18000, (x, z) => open(x, z) && noise(x * 0.16, z * 0.16) > 0.3, [0.75, 1.6]), false);
  strew(fern(), paint.grass, scatter(260, (x, z) => open(x, z) && noise(x * 0.075 + 30, z * 0.075 + 8) > 0.42, [0.5, 0.95]), false);
  const meadow = (seed: number) => (x: number, z: number) => open(x, z) && noise(x * 0.12 + seed, z * 0.12) > 0.6;
  strew(flower("#e9e4d4", 0.3), paint.grass, scatter(320, meadow(3), [0.8, 1.4]), false);
  strew(flower("#c98bb0", 0.36), paint.grass, scatter(240, meadow(61), [0.8, 1.4]), false);
  strew(flower("#7f8fd0", 0.25), paint.grass, scatter(240, meadow(117), [0.8, 1.3]), false);

  const reeds = new Builder();
  for (let i = 0; i < 6; i++) {
    reeds.add(box(0.03, 1.1, 0.02), "#5d7238", { at: [Math.cos(i * 2) * 0.16, 0.55, Math.sin(i * 2) * 0.16], turn: [Math.sin(i * 2) * 0.14, i, -Math.cos(i * 2) * 0.14], top: "#8b9450" });
    if (i % 2) reeds.add(cyl(0.035, 0.035, 0.2, 5), "#5b3d25", { at: [Math.cos(i * 2) * 0.2, 1.12, Math.sin(i * 2) * 0.2] });
  }
  strew(reeds.build(), paint.grass, scatter(90, (x, z) => { const w = toWater(x, z); return w > -0.5 && w < 0.7 && x > 10 && toPath(x, z) > 2.4; }, [0.8, 1.25], 48), false);

  const bush = new Builder();
  for (let i = 0; i < 4; i++) bush.add(lump(0.42 - i * 0.04, 0.25, i * 7 + 2), "#2f4d2b", { at: [Math.cos(i * 2.1) * 0.36, 0.26, Math.sin(i * 2.1) * 0.36], top: "#5f7f40" });
  const bushes = scatter(120, (x, z) => open(x, z) && toLevel(x, z) > 0.5 && toPath(x, z) > 1.8, [0.8, 1.6]);
  strew(bush.build(), paint.tree, bushes, true, 0, "big");

  const rocks = scatter(90, (x, z) => open(x, z) && toPath(x, z) > 2 && toLevel(x, z) > 0.6, [0.35, 1.25]);
  const rock = new Builder().add(lump(0.8, 0.3, 4), "#6d6c68", { at: [0, 0.18, 0], size: [1.1, 0.75, 0.9], top: "#8d8f7e" }).add(gem(0.3), "#64635f", { at: [0.85, 0.08, 0.3] });
  strew(rock.build(), paint.still, rocks, true, 0.3, "big");
  for (const k of rocks) if (k.s > 0.7) trunks.push({ x: k.x, z: k.z, r: 0.8 * k.s });

  const pebbles = scatter(320, (x, z) => { const w = toWater(x, z); return w > -1.6 && w < 1; }, [0.12, 0.34]);
  strew(new Builder().add(lump(0.6, 0.2, 9, 0), "#8b8578", { size: [1, 0.6, 1] }).build(), paint.still, pebbles, false, 0.5);

  strew(mushroom("#a5814f"), paint.still, scatter(70, (x, z) => open(x, z) && noise(x * 0.075 + 30, z * 0.075 + 8) > 0.5, [0.8, 1.5]), false);

  // Felled trunks and stumps
  const log = new Builder().add(cyl(0.3, 0.34, 3.2, 8), "#4d3a28", { at: [0, 0.26, 0], turn: [0, 0, Math.PI / 2] }).add(cyl(0.25, 0.25, 0.02, 8), "#a08256", { at: [1.61, 0.26, 0], turn: [0, 0, Math.PI / 2] });
  for (let i = 0; i < 5; i++) log.add(lump(0.2, 0.3, i), "#56703a", { at: [-1.1 + i * 0.5, 0.52, 0.08 - (i % 2) * 0.16], size: [1.3, 0.4, 0.8] });
  const logs = scatter(16, (x, z) => open(x, z) && toPath(x, z) > 3.4 && toLevel(x, z) > 2.5, [0.8, 1.15]);
  strew(log.build(), paint.still, logs, true, 0, "big");
  for (const l of logs) trunks.push({ x: l.x, z: l.z, r: 0.6 });

  return { trunks, forest };
}

