import * as THREE from "three";
import { ball, block, box, Builder, cyl, dice, gable, gem, lump, mesh, type Paints, ring, type Spot } from "./kit";
import { arch, BRIDGE, DOCK, GLADE, type Land, type Place, PLACES, SHORE, SHRINE, WELL, yard } from "./land";
import type { Trunk } from "./flora";

/** The five homes with their yards, and the things people have built between them. */

export type Wall = { x: number; z: number; w: number; d: number; a: number }; // half sizes
type Hut = { w: number; d: number; h: number; pitch: number; roof: [string, string]; wall: string; beam: string; door: string; seed: number; flowers?: string; thatch?: boolean };

const HUTS: Record<Place, Hut> = {
  smith: { w: 5.4, d: 4.4, h: 2.5, pitch: 2.1, roof: ["#4b4a52", "#6b6a72"], wall: "#a39782", beam: "#4a3524", door: "#6d4426", seed: 3 },
  herbs: { w: 4.8, d: 4.2, h: 2.3, pitch: 2.5, roof: ["#8a6d3d", "#b8974f"], wall: "#cbbf9f", beam: "#5c4229", door: "#4e6b4a", seed: 8, flowers: "#c65f7c", thatch: true },
  wood: { w: 5.2, d: 4.4, h: 2.4, pitch: 2.2, roof: ["#5e3f2a", "#855d3c"], wall: "#7d5a3a", beam: "#523a26", door: "#7c3b2a", seed: 13 },
  fish: { w: 4.4, d: 3.8, h: 2.2, pitch: 1.9, roof: ["#56616a", "#7e8b90"], wall: "#97a09a", beam: "#4e4538", door: "#3f6a80", seed: 21 },
  books: { w: 4.8, d: 4.4, h: 2.6, pitch: 2.8, roof: ["#7b4030", "#a85c40"], wall: "#b8ad94", beam: "#4d3a2c", door: "#6d4426", seed: 34, flowers: "#8d86c9" },
};

function hut(b: Builder, glow: Builder, o: Hut) {
  const random = dice(o.seed * 999);
  const { w, d, h } = o;
  // Stone footing, corner posts and beams over plaster
  b.add(box(w + 0.24, 0.5, d + 0.24), "#6f6c66", { at: [0, 0.12, 0] });
  for (let i = 0; i < 34; i++) {
    const side = i % 4;
    const t = (random() - 0.5) * (side < 2 ? w : d);
    const out = (side < 2 ? d : w) / 2 + 0.12;
    const s = side % 2 ? 1 : -1;
    b.add(block(0.34 + random() * 0.22, 0.2 + random() * 0.16, 0.12, 0.85), random() > 0.5 ? "#7f7b73" : "#625f5a", { at: side < 2 ? [t, 0.12 + random() * 0.2, out * s] : [out * s, 0.12 + random() * 0.2, t], turn: [0, side < 2 ? 0 : Math.PI / 2, 0] });
  }
  b.add(box(w, h, d), o.wall, { at: [0, h / 2 + 0.2, 0], vary: 0.03 });
  b.add(gable(w, o.pitch, d), o.wall, { at: [0, h + 0.2, 0], vary: 0.03 });
  const beam = (bw: number, bh: number, bd: number, at: Spot, turn: Spot = [0, 0, 0]) => b.add(box(bw, bh, bd), o.beam, { at, turn, vary: 0.14 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) beam(0.22, h, 0.22, [(x * w) / 2, h / 2 + 0.2, (z * d) / 2]);
  for (const z of [-1, 1]) {
    const f = (z * d) / 2;
    beam(w + 0.2, 0.18, 0.14, [0, h + 0.2, f]);
    beam(0.14, o.pitch - 0.1, 0.1, [0, h + 0.2 + o.pitch / 2, f]);
    for (const x of [-1, 1]) beam(0.12, 1.25, 0.08, [x * w * 0.17, h + 0.2 + o.pitch * 0.26, f], [0, 0, x * 0.8]);
    if (z < 0) for (const x of [-1, 1]) beam(0.12, h * 1.12, 0.08, [x * w * 0.28, h / 2 + 0.2, f], [0, 0, x * 0.72]);
  }
  for (const x of [-1, 1]) {
    beam(0.14, 0.18, d + 0.2, [(x * w) / 2, h + 0.2, 0]);
    beam(0.08, h * 1.1, 0.12, [(x * w) / 2, h / 2 + 0.2, -d * 0.3], [0.6, 0, 0]);
  }
  // The roof, laid course by course
  const half = w / 2 + 0.42;
  const slope = Math.atan2(o.pitch, w / 2);
  const long = half / Math.cos(slope);
  const rows = o.thatch ? 5 : 8;
  const deep = d + 0.9;
  const peak = h + 0.2 + o.pitch;
  for (const s of [-1, 1]) {
    b.within([0, peak + 0.06, 0], [0, 0, -s * slope], () => {
      b.add(box(long, 0.08, deep), o.roof[0], { at: [(s * long) / 2, -0.02, 0] });
      for (let r = 0; r < rows; r++) {
        const bits = o.thatch ? 5 : 11;
        const span = deep / bits;
        for (let i = 0; i < bits; i++) {
          const thick = o.thatch ? 0.2 : 0.075;
          b.add(box((long / rows) * 1.32, thick, span * (o.thatch ? 1.02 : 0.94)), random() > 0.5 ? o.roof[0] : o.roof[1], {
            at: [s * ((r + 0.55) * (long / rows) + (random() - 0.5) * 0.07), 0.05 + thick / 2, (i + 0.5) * span - deep / 2 + ((r % 2) - 0.5) * span * 0.3],
            turn: [0, 0, s * (o.thatch ? 0.09 : 0.07)], vary: 0.12,
          });
        }
      }
      for (const z of [-1, 1]) b.add(box(long + 0.05, 0.2, 0.09), o.beam, { at: [(s * long) / 2, 0.02, (z * deep) / 2] });
    });
  }
  b.add(box(0.3, 0.2, deep + 0.12), o.beam, { at: [0, peak + 0.16, 0] });
  if (o.thatch) for (let i = 0; i < 9; i++) b.add(box(0.5, 0.16, 0.12), o.roof[1], { at: [0, peak + 0.26, (i / 8 - 0.5) * deep * 0.95] });
  // A chimney of rough stone
  const cx = w * 0.26;
  const cz = -d * 0.2;
  for (let i = 0; i < 9; i++) b.add(block(0.78 - (i % 2) * 0.05, 0.31, 0.78 - (i % 2) * 0.05, 0.97), i % 3 ? "#7a766e" : "#67645e", { at: [cx, h + 0.7 + i * 0.3, cz], turn: [0, (random() - 0.5) * 0.09, 0] });
  const top = h + 0.7 + 9 * 0.3;
  b.add(box(0.95, 0.14, 0.95), "#5d5a55", { at: [cx, top - 0.02, cz] });
  b.add(box(0.45, 0.1, 0.45), "#1b1816", { at: [cx, top + 0.03, cz] });

  // Door
  const f = d / 2;
  const door: Spot = [-w * 0.18, 0.2, f];
  b.within(door, [0, 0, 0], () => glow.within(door, [0, 0, 0], () => {
    b.add(box(1.22, 2.02, 0.12), o.beam, { at: [0, 1.0, 0.04] });
    for (let i = 0; i < 4; i++) b.add(box(0.23, 1.82, 0.08), o.door, { at: [-0.36 + i * 0.24, 0.93, 0.1], vary: 0.16 });
    for (const y of [0.45, 1.45]) b.add(box(0.8, 0.07, 0.03), "#2c2a2a", { at: [-0.05, y, 0.155] });
    b.add(ring(0.07, 0.016, 8), "#b98f45", { at: [0.33, 0.95, 0.17] });
    b.add(block(1.5, 0.2, 0.7, 0.92), "#8a867c", { at: [0, -0.1, 0.4] });
    b.add(block(1.9, 0.12, 0.5, 0.94), "#767269", { at: [0, -0.18, 0.86] });
    // A lantern on a bracket, on the open side
    b.add(box(0.05, 0.05, 0.34), "#2c2a2a", { at: [0.86, 1.86, 0.2] });
    lantern(b, glow, [0.86, 1.6, 0.34]);
  }));

  const pane = (at: Spot, turn: number, flowers?: string) => b.within(at, [0, turn, 0], () => glow.within(at, [0, turn, 0], () => {
    glow.add(box(0.78, 0.78, 0.04), "#ffb45c", { at: [0, 0, 0.02], top: "#ffd896", vary: 0 });
    for (const y of [-0.43, 0, 0.43]) b.add(box(0.98, y ? 0.1 : 0.045, 0.1), o.beam, { at: [0, y, 0.04] });
    for (const x of [-0.44, 0, 0.44]) b.add(box(x ? 0.1 : 0.045, 0.9, 0.1), o.beam, { at: [x, 0, 0.04] });
    for (const x of [-1, 1]) b.add(box(0.36, 0.9, 0.05), o.door, { at: [x * 0.68, 0, 0.09], turn: [0, x * -0.32, 0], vary: 0.12 });
    b.add(box(1.05, 0.06, 0.22), o.beam, { at: [0, -0.48, 0.12] });
    if (flowers) {
      b.add(box(0.95, 0.2, 0.2), "#6d4a2c", { at: [0, -0.6, 0.18] });
      for (let i = 0; i < 9; i++) b.add(gem(0.075), i % 3 ? flowers : "#5c8040", { at: [-0.4 + i * 0.1, -0.45 + (i % 2) * 0.05, 0.2 + (i % 3) * 0.03] });
    }
  }));
  pane([w * 0.24, 1.55, f], 0, o.flowers);
  pane([w / 2, 1.55, d * 0.12], Math.PI / 2, o.flowers);
  pane([-w / 2, 1.55, 0], -Math.PI / 2);
  // Moss creeping up the shady side
  for (let i = 0; i < 9; i++) b.add(lump(0.14 + random() * 0.12, 0.3, i), "#5a7340", { at: [(random() - 0.5) * w, 0.32, -f - 0.12], size: [1.4, 0.7, 0.5] });
  return { smoke: [cx, top + 0.1, cz] as Spot, door: [-w * 0.18, f + 1.1] as [number, number] };
}

export function lantern(b: Builder, glow: Builder, at: Spot, size = 1) {
  b.within(at, [0, 0, 0], () => {
    b.add(box(0.17, 0.03, 0.17), "#2c2a2a", { at: [0, -0.13, 0] });
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.add(box(0.018, 0.24, 0.018), "#2c2a2a", { at: [x * 0.07, 0, z * 0.07] });
    b.add(cyl(0.02, 0.15, 0.1, 4), "#2c2a2a", { at: [0, 0.16, 0], turn: [0, Math.PI / 4, 0] });
    b.add(ring(0.035, 0.009, 8), "#2c2a2a", { at: [0, 0.235, 0] });
  }, size);
  glow.within(at, [0, 0, 0], () => { glow.add(box(0.1, 0.18, 0.1), "#ffa63f", { top: "#ffe2a0", vary: 0 }); }, size);
}

const barrel = (b: Builder, x: number, z: number, y = 0, water = false) => b.within([x, y, z], [0, x * 3, 0], () => {
  b.add(cyl(0.3, 0.27, 0.42, 10), "#7a5531", { at: [0, 0.21, 0], vary: 0.14 }).add(cyl(0.27, 0.3, 0.42, 10), "#7a5531", { at: [0, 0.63, 0], vary: 0.14 });
  for (const h of [0.12, 0.42, 0.74]) b.add(cyl(0.31, 0.31, 0.05, 10), "#3a3836", { at: [0, h, 0] });
  b.add(cyl(0.25, 0.25, 0.02, 10), water ? "#3f6678" : "#93693d", { at: [0, 0.845, 0] });
});
const crate = (b: Builder, x: number, z: number, y = 0, s = 0.6, turn = 0) => b.within([x, y, z], [0, turn, 0], () => {
  b.add(box(s, s, s), "#8a6338", { at: [0, s / 2, 0] });
  for (const t of [-1, 1]) for (const h of [0.06, s - 0.06]) b.add(box(s + 0.05, 0.07, 0.05), "#634424", { at: [0, h, (t * s) / 2] }).add(box(0.05, 0.07, s + 0.05), "#634424", { at: [(t * s) / 2, h, 0] });
});
const post = (b: Builder, x: number, z: number, h: number, thick = 0.12) => b.add(box(thick, h, thick), "#5c4229", { at: [x, h / 2, z], vary: 0.12 });
const fence = (b: Builder, spots: [number, number][]) => spots.forEach(([x, z], i) => {
  b.add(cyl(0.05, 0.06, 0.95, 5), "#6d5033", { at: [x, 0.45, z], turn: [Math.sin(i * 9) * 0.07, 0, Math.cos(i * 7) * 0.07] });
  const next = spots[i + 1];
  if (!next) return;
  const [dx, dz] = [next[0] - x, next[1] - z];
  for (const h of [0.35, 0.68]) b.add(box(Math.hypot(dx, dz) + 0.12, 0.06, 0.04), "#7d5e3d", { at: [x + dx / 2, h, z + dz / 2], turn: [0, Math.atan2(-dz, dx), Math.sin(i * 5 + h) * 0.04] });
});
const books = (b: Builder, x: number, y: number, z: number, count: number, seed: number) => {
  const inks = ["#7c2f2a", "#2f4f6b", "#5a6b36", "#8a6530", "#4b3560"];
  for (let i = 0; i < count; i++) b.within([x, y + i * 0.075, z], [0, Math.sin(seed + i * 4) * 0.5, 0], () => {
    b.add(box(0.3, 0.07, 0.22), inks[(seed + i) % 5]).add(box(0.27, 0.05, 0.225), "#e4d8b8", { at: [0.012, 0, 0.004] });
  });
};

// Where things stand in each yard. Doors face +z.
export const ANVIL: [number, number] = [4.1, 4.1];
export const HEARTH: Spot = [4.2, 1.05, 1.1];
export const POT: [number, number] = [-3.1, 4.5];
export const BLOCK: [number, number] = [3.3, 5];
export const SPARE: [number, number] = [0.3, 6.6]; // the knight may split wood here
export const BENCH: [number, number] = [4.1, 3.4];
export const BELL: [number, number] = [-4.6, 4.2];
export const ROPE: Spot = [0.25, -0.13, 0.1]; // from the top of the bell
export const COOP: [number, number] = [-5.3, 3.2];
export const CAT: Spot = [1.35, 0.48, 2.62];

type Solid = { round: [number, number, number][]; flat?: [number, number, number, number][] };
const YARDS: Record<Place, (b: Builder, glow: Builder) => Solid> = {
  smith(b, glow) {
    // A lean-to over the hearth
    for (const [x, z, h] of [[2.9, 2.4, 2.5], [5.8, 2.4, 2.1], [5.8, -0.8, 2.1]]) post(b, x, z, h, 0.16);
    b.within([4.4, 2.42, 0.8], [0, 0, -0.14], () => {
      for (let i = 0; i < 7; i++) b.add(box(0.5, 0.06, 3.9), i % 2 ? "#5b4632" : "#6b543c", { at: [-1.5 + i * 0.5, (i % 2) * 0.04, 0] });
    });
    const [hx, , hz] = HEARTH;
    b.add(block(1.5, 0.95, 1.2, 0.95), "#6b6761", { at: [hx, 0.47, hz] });
    for (let i = 0; i < 16; i++) b.add(block(0.34, 0.2, 0.1, 0.9), i % 3 ? "#7d7971" : "#5a5751", { at: [hx - 0.55 + (i % 4) * 0.37, 0.16 + Math.floor(i / 4) * 0.23, hz + 0.6] });
    b.add(block(1.3, 0.8, 1, 0.45), "#4d4a46", { at: [hx, 2.15, hz] });
    b.add(box(0.5, 1.3, 0.45), "#5a5751", { at: [hx, 3, hz] });
    for (const x of [-0.55, 0.55]) b.add(box(0.12, 0.85, 0.12), "#3a3836", { at: [hx + x, 1.36, hz - 0.4] });
    glow.add(lump(0.34, 0.3, 3), "#ff5a1c", { at: [hx, 0.98, hz], size: [1.3, 0.35, 1], top: "#ffb44a", vary: 0.3 });
    // Bellows
    b.within([hx + 1.15, 0.9, hz], [0, 0, 0.15], () => { b.add(block(0.7, 0.3, 0.5, 0.8), "#6d3b26").add(box(0.75, 0.05, 0.55), "#8a6338", { at: [0, 0.17, 0] }).add(box(0.5, 0.04, 0.06), "#5c4229", { at: [0.55, 0.19, 0] }); });
    // Anvil on its stump
    const [ax, az] = ANVIL;
    b.add(cyl(0.3, 0.34, 0.55, 9), "#6b4d30", { at: [ax, 0.27, az] });
    b.add(block(0.34, 0.2, 0.3, 0.6), "#3c4048", { at: [ax, 0.64, az] }).add(block(0.52, 0.16, 0.24, 1.15, 1), "#565c67", { at: [ax, 0.82, az] }).add(cyl(0.02, 0.09, 0.3, 6), "#4b515b", { at: [ax + 0.42, 0.85, az], turn: [0, 0, -Math.PI / 2] });
    barrel(b, ax - 1.15, az - 0.5, 0, true);
    // Work waiting on the rack
    post(b, 6.3, 3, 1.5); post(b, 6.3, 4.6, 1.5);
    b.add(box(0.08, 0.08, 1.8), "#7d5e3d", { at: [6.3, 1.35, 3.8] });
    for (let i = 0; i < 4; i++) b.add(box(0.03, 0.95 - (i % 2) * 0.2, 0.08), "#aab2bf", { at: [6.22, 0.82, 3.2 + i * 0.4] }).add(box(0.05, 0.05, 0.26), "#b98f45", { at: [6.22, 1.28, 3.2 + i * 0.4] });
    b.add(ring(0.34, 0.05, 14), "#8d939e", { at: [6.16, 0.45, 5.1], turn: [0.2, Math.PI / 2, 0] });
    for (let i = 0; i < 5; i++) b.add(ring(0.09, 0.022, 8, 4, 4.4), "#4d5059", { at: [2.9, 1.5 + (i % 2) * 0.05, 2.5 + i * 0.03], turn: [0, 0, 3.9] });
    crate(b, 1.6, 2.75, 0, 0.55, 0.3);
    b.add(lump(0.5, 0.35, 5), "#211f20", { at: [5.3, 0.1, 2.9], size: [1.2, 0.5, 1] }); // coal
    return { round: [[ax, az, 0.5], [ax - 1.15, az - 0.5, 0.4], [6.3, 3.8, 0.9], [2.9, 2.4, 0.2], [5.8, 2.4, 0.2], [1.6, 2.75, 0.45]], flat: [[hx, hz, 0.8, 0.65]] };
  },
  herbs(b, glow) {
    const [x, z] = POT;
    for (let i = 0; i < 3; i++) b.add(cyl(0.035, 0.05, 2.1, 5), "#5c4229", { at: [x + Math.cos(i * 2.1) * 0.42, 0.95, z + Math.sin(i * 2.1) * 0.42], turn: [Math.sin(i * 2.1) * -0.42, 0, Math.cos(i * 2.1) * 0.42] });
    b.add(cyl(0.012, 0.012, 0.9, 4), "#2c2a2a", { at: [x, 1.45, z] });
    b.add(new THREE.SphereGeometry(0.44, 12, 7, 0, Math.PI * 2, Math.PI * 0.34, Math.PI * 0.66), "#2e3036", { at: [x, 0.72, z], soft: true });
    b.add(ring(0.39, 0.045, 14), "#3f424a", { at: [x, 0.92, z], turn: [Math.PI / 2, 0, 0] });
    b.add(cyl(0.38, 0.38, 0.02, 12), "#5d8a4a", { at: [x, 0.88, z] });
    for (let i = 0; i < 8; i++) b.add(lump(0.13, 0.2, i, 0), "#77736b", { at: [x + Math.cos(i * 0.785) * 0.55, 0.06, z + Math.sin(i * 0.785) * 0.55] });
    glow.add(gem(0.2), "#ff7a26", { at: [x, 0.12, z], size: [1.4, 0.6, 1.4], vary: 0.3 });
    // Beds of herbs behind a low fence
    for (let r = 0; r < 3; r++) {
      b.add(block(3, 0.22, 0.6, 0.94), "#4a3524", { at: [3.7, 0.1, 3.4 + r * 1.05] });
      for (let i = 0; i < 7; i++) {
        const g = ["#6f8f45", "#7d86b8", "#8fa35a"][r];
        b.add(lump(0.14 + (i % 3) * 0.03, 0.35, i + r * 9), "#466a35", { at: [2.4 + i * 0.43, 0.3, 3.4 + r * 1.05], top: g });
        if (r === 1) for (let k = 0; k < 3; k++) b.add(box(0.03, 0.2, 0.03), "#9a8ed0", { at: [2.35 + i * 0.43 + k * 0.05, 0.47, 3.4 + r * 1.05] });
      }
    }
    fence(b, [[1.9, 2.9], [1.9, 4.4], [1.9, 6.2], [3.7, 6.3], [5.5, 6.2], [5.5, 4.4], [5.5, 2.9]]);
    // Bunches hung to dry
    b.add(box(2.2, 0.04, 0.04), "#6d5033", { at: [-3.6, 2.05, 0.3], turn: [0, Math.PI / 2, 0] });
    for (let i = 0; i < 6; i++) b.add(cyl(0.02, 0.1, 0.3, 6), ["#7d8f4a", "#b08a4a", "#8a6fa0"][i % 3], { at: [-3.6, 1.86, -0.5 + i * 0.32] });
    post(b, -3.6, 1.35, 2.1); post(b, -3.6, -0.75, 2.1);
    // The bench the cat has claimed
    b.add(box(1.3, 0.07, 0.42), "#7d5e3d", { at: [1.35, 0.44, 2.6] });
    for (const s of [-1, 1]) b.add(box(0.09, 0.42, 0.36), "#5c4229", { at: [1.35 + s * 0.5, 0.21, 2.6] });
    for (let i = 0; i < 3; i++) b.add(cyl(0.12, 0.09, 0.2, 8), "#a5603c", { at: [-2.2 + i * 0.3, 0.1, 2.55 + (i % 2) * 0.1] }).add(lump(0.12, 0.3, i), "#5c8040", { at: [-2.2 + i * 0.3, 0.27, 2.55 + (i % 2) * 0.1] });
    return { round: [[x, z, 0.62], [1.35, 2.6, 0.55], [-3.6, 1.35, 0.15]], flat: [[3.7, 4.55, 1.9, 1.75]] };
  },
  wood(b) {
    for (const [x, z] of [BLOCK, SPARE]) b.add(cyl(0.33, 0.38, 0.5, 10), "#6b4d30", { at: [x, 0.25, z] }).add(cyl(0.31, 0.31, 0.012, 10), "#b08d5c", { at: [x, 0.505, z] });
    // Split logs stacked along the wall
    for (let r = 0; r < 6; r++) for (let i = 0; i < 9 - r; i++) b.add(cyl(0.13, 0.13, 0.7, 6), "#5d4229", { at: [3.08, 0.14 + r * 0.22, -1.6 + i * 0.27 + r * 0.13], turn: [0, 0, Math.PI / 2] }).add(cyl(0.105, 0.105, 0.72, 6), "#b89360", { at: [3.08, 0.14 + r * 0.22, -1.6 + i * 0.27 + r * 0.13], turn: [0, 0, Math.PI / 2] });
    // A trunk on the sawhorse with the saw still in it
    for (const x of [5.2, 6.3]) for (const s of [-1, 1]) b.add(box(0.09, 1.1, 0.09), "#6d5033", { at: [x, 0.45, 2.2], turn: [s * 0.6, 0, 0] });
    b.add(cyl(0.18, 0.2, 2.3, 8), "#4d3a28", { at: [5.75, 0.86, 2.2], turn: [0, 0, Math.PI / 2] }).add(cyl(0.16, 0.16, 2.32, 8), "#b08d5c", { at: [5.75, 0.86, 2.2], turn: [0, 0, Math.PI / 2] });
    b.add(box(0.02, 0.18, 1.1), "#a7afba", { at: [5.6, 1.05, 2.2], turn: [0.1, 0, 0] }).add(box(0.05, 0.2, 0.08), "#7c3b2a", { at: [5.6, 1.12, 2.78] });
    for (let i = 0; i < 26; i++) b.add(box(0.1, 0.02, 0.05), "#c9a673", { at: [BLOCK[0] + Math.cos(i * 2.4) * (0.4 + (i % 7) * 0.14), 0.02, BLOCK[1] + Math.sin(i * 2.4) * (0.4 + (i % 5) * 0.18)], turn: [0, i, 0] });
    // Hen house on legs, with a ramp
    b.within([COOP[0], 0, COOP[1]], [0, 0.5, 0], () => {
      for (const x of [-0.6, 0.6]) for (const z of [-0.45, 0.45]) post(b, x, z, 0.5, 0.09);
      b.add(box(1.5, 0.85, 1.15), "#8a6338", { at: [0, 0.9, 0] }).add(gable(1.5, 0.5, 1.15), "#8a6338", { at: [0, 1.32, 0] });
      for (const s of [-1, 1]) b.add(box(1.05, 0.07, 1.5), "#7c3b2a", { at: [s * 0.44, 1.56, 0], turn: [0, 0, -s * 0.59] });
      b.add(box(0.36, 0.42, 0.04), "#1b1410", { at: [0, 0.78, 0.58] });
      b.add(box(0.4, 0.04, 1.2), "#7d5e3d", { at: [0, 0.28, 1.12], turn: [0.48, 0, 0] });
      for (let i = 0; i < 5; i++) b.add(box(0.4, 0.04, 0.04), "#5c4229", { at: [0, 0.48 - i * 0.105, 0.78 + i * 0.2] });
    });
    fence(b, [[-7.6, 1.4], [-8, 3.6], [-7.8, 6], [-6.9, 8.2], [-4.9, 9]]);
    barrel(b, -2.2, 2.7, 0, true);
    b.add(ring(0.3, 0.025, 14), "#8a6338", { at: [0.7, 0.32, 2.42], turn: [-0.15, 0, 0] }); // a hoop, left by the door
    return { round: [[...BLOCK, 0.48], [...SPARE, 0.48], [...COOP, 1], [-2.2, 2.7, 0.4], [3.1, -0.6, 0.6], [3.1, 0.4, 0.5]], flat: [[5.75, 2.2, 1.2, 0.5]] };
  },
  fish(b) {
    // A boat turned over to dry
    b.within([-4.2, 0.1, 2.7], [0, 0.7, 0], () => {
      b.add(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), "#4f7384", { size: [0.72, 0.62, 1.8], vary: 0.12 }).add(box(0.08, 0.12, 3.3), "#3a3027", { at: [0, 0.6, 0] });
      b.add(ring(1, 0.07, 18), "#c9bfa5", { size: [0.73, 1.8, 0.6], turn: [Math.PI / 2, 0, 0], at: [0, 0.03, 0] });
    });
    // Net on a rack, floats along its hem
    post(b, 3.2, 3, 1.9); post(b, 5.8, 3.6, 1.9);
    b.within([4.5, 1.2, 3.3], [0, -0.226, 0], () => {
      b.add(box(2.8, 0.07, 0.07), "#7d5e3d", { at: [0, 0.62, 0] });
      for (let i = 0; i < 15; i++) b.add(box(0.016, 1.2, 0.016), "#b5a77f", { at: [-1.26 + i * 0.18, 0, 0.05 * Math.sin(i)], turn: [0, 0, i % 2 ? 0.16 : -0.16] });
      for (let i = 0; i < 6; i++) b.add(box(2.6, 0.016, 0.016), "#b5a77f", { at: [0, 0.45 - i * 0.2, 0] });
      for (let i = 0; i < 7; i++) b.add(ball(0.06, 6, 4), "#b9573a", { at: [-1.2 + i * 0.4, -0.62, 0.02] });
    });
    // Fish drying on a line
    post(b, -2.6, 4.9, 1.5, 0.09); post(b, -0.6, 5.6, 1.5, 0.09);
    b.within([-1.6, 1.42, 5.25], [0, -0.337, 0], () => {
      b.add(box(2.1, 0.02, 0.02), "#cbbd94");
      for (let i = 0; i < 5; i++) b.add(ball(0.09, 6, 5), "#9fb0b5", { at: [-0.75 + i * 0.37, -0.22, 0], size: [0.6, 2, 0.35], top: "#6d828c" }).add(box(0.12, 0.08, 0.015), "#6d828c", { at: [-0.75 + i * 0.37, -0.42, 0] });
    });
    barrel(b, 1.75, 2.5); barrel(b, 2.35, 2.35); crate(b, 1.4, 3.15, 0, 0.5, 0.2);
    return { round: [[-4.2, 2.7, 1.1], [-3.2, 3.8, 0.7], [-5.1, 1.5, 0.7], [3.2, 3, 0.2], [4.5, 3.3, 0.35], [5.8, 3.6, 0.2], [2, 2.6, 0.65], [-2.6, 4.9, 0.15], [-0.6, 5.6, 0.15]] };
  },
  books(b, glow) {
    const [x, z] = BENCH;
    b.add(box(2, 0.08, 0.5), "#7d5e3d", { at: [x, 0.46, z] }).add(box(2, 0.42, 0.06), "#7d5e3d", { at: [x, 0.86, z - 0.26], turn: [-0.12, 0, 0] });
    for (const s of [-1, 1]) b.add(box(0.1, 0.95, 0.1), "#5c4229", { at: [x + s * 0.88, 0.45, z - 0.23] }).add(box(0.1, 0.46, 0.1), "#5c4229", { at: [x + s * 0.88, 0.23, z + 0.2] });
    books(b, x + 0.72, 0.54, z, 4, 2); books(b, x - 1.45, 0.05, z + 0.1, 7, 5); books(b, x - 1.8, 0.05, z - 0.25, 3, 1);
    // An old oak over the bench
    b.add(cyl(0.3, 0.52, 3.6, 9), "#54402d", { at: [x + 0.5, 1.8, z - 1.7], turn: [0.05, 0, 0.06] });
    for (let i = 0; i < 5; i++) b.add(cyl(0.08, 0.2, 2, 6), "#54402d", { at: [x + 0.5 + Math.cos(i * 1.3) * 0.75, 3.7, z - 1.7 + Math.sin(i * 1.3) * 0.75], turn: [Math.sin(i * 1.3) * 0.85, 0, -Math.cos(i * 1.3) * 0.85] }).add(cyl(0.08, 0.24, 0.9, 5), "#54402d", { at: [x + 0.5 + Math.cos(i * 1.26) * 0.55, 0.14, z - 1.7 + Math.sin(i * 1.26) * 0.55], turn: [Math.sin(i * 1.26) * -1.2, 0, Math.cos(i * 1.26) * 1.2] });
    for (let i = 0; i < 17; i++) {
      const out = 2.1 * Math.sqrt((i + 0.5) / 17);
      b.add(lump(1 + (i % 3) * 0.16, 0.28, i + 40), "#3d5a2f", { at: [x + 0.5 + Math.cos(i * 2.4) * out, 4.5 + (1 - out / 2.1) * 1.5, z - 1.7 + Math.sin(i * 2.4) * out], size: [1, 0.72, 1], top: "#7a9148", vary: 0.12 });
    }
    post(b, x + 1.5, z + 0.3, 1.9, 0.1);
    b.add(box(0.36, 0.05, 0.05), "#5c4229", { at: [x + 1.36, 1.85, z + 0.3] });
    lantern(b, glow, [x + 1.22, 1.55, z + 0.3], 1.15);
    // The bell's own small tower
    b.within([BELL[0], 0, BELL[1]], [0, 0.35, 0], () => {
      for (const s of [-1, 1]) {
        b.add(box(0.2, 2.9, 0.2), "#5c4229", { at: [s * 0.8, 1.45, 0] });
        for (const t of [-1, 1]) b.add(box(0.12, 1, 0.12), "#5c4229", { at: [s * 0.8, 0.4, t * 0.4], turn: [-t * 0.75, 0, 0] });
      }
      b.add(box(2.1, 0.2, 0.22), "#4d3a28", { at: [0, 2.8, 0] });
      for (const s of [-1, 1]) b.add(box(1.4, 0.08, 1.1), "#7b4030", { at: [s * 0.56, 3.22, 0], turn: [0, 0, -s * 0.6] });
    });
    // A desk outdoors with a page half written
    b.add(block(0.8, 0.9, 0.5, 0.8), "#6b4d30", { at: [-1.2, 0.45, 4.6] }).add(box(0.85, 0.06, 0.6), "#7d5e3d", { at: [-1.2, 0.95, 4.6], turn: [0.25, 0, 0] }).add(box(0.46, 0.012, 0.34), "#eadfc0", { at: [-1.2, 0.99, 4.6], turn: [0.25, 0.1, 0] });
    b.add(cyl(0.03, 0.05, 0.08, 6), "#22242c", { at: [-0.9, 1.05, 4.45] }).add(box(0.012, 0.24, 0.04), "#f4efe2", { at: [-0.89, 1.2, 4.45], turn: [0.2, 0, -0.3] });
    return { round: [[x, z, 0.5], [x - 0.7, z, 0.5], [x + 0.7, z, 0.5], [x + 0.5, z - 1.7, 0.6], [BELL[0] - 0.75, BELL[1] + 0.27, 0.25], [BELL[0] + 0.75, BELL[1] - 0.27, 0.25], [-1.2, 4.6, 0.5], [x - 1.6, z, 0.35]] };
  },
};

/** Where the logs lie round the campfire, and which way they run. The first is the knight's own. */
export const SEATS: [number, number, number][] = [[-2.5, 0, Math.PI / 2], [1.3, -2.3, 0.5], [1.5, 2.2, -0.6]];
export const CANDLES: [number, number][] = [[-0.45, 0.2], [-0.2, 0.13], [0.22, 0.17], [0.46, 0.11]];
export const SHRINE_TURN = -0.7;

export type Built = { walls: Wall[]; smoke: THREE.Vector3[]; doors: Record<Place, THREE.Vector3>; bell: THREE.Group; rope: THREE.Object3D };

export function settle(scene: THREE.Object3D, land: Land, paint: Paints, trunks: Trunk[]): Built {
  const walls: Wall[] = [];
  const smoke: THREE.Vector3[] = [];
  const doors = {} as Built["doors"];
  const bell = new THREE.Group();
  const rope = new THREE.Group();

  const raise = (at: Spot, a: number, make: (b: Builder, glow: Builder) => void) => {
    const b = new Builder();
    const glow = new Builder();
    b.within(at, [0, a, 0], () => glow.within(at, [0, a, 0], () => make(b, glow)));
    scene.add(mesh(b.build(), paint.still));
    if (glow.size) scene.add(mesh(glow.build(), paint.glow, false, false));
  };

  for (const id of Object.keys(PLACES) as Place[]) {
    const p = PLACES[id];
    const y = land.soil(p.x, p.z);
    raise([p.x, y, p.z], p.a, (b, glow) => {
      const o = HUTS[id];
      const { smoke: s, door } = hut(b, glow, o);
      const { round, flat = [] } = YARDS[id](b, glow);
      walls.push({ x: p.x, z: p.z, w: o.w / 2 + 0.15, d: o.d / 2 + 0.15, a: p.a });
      for (const [x, z, w, d] of flat) { const [wx, wz] = yard(id, x, z); walls.push({ x: wx, z: wz, w, d, a: p.a }); }
      for (const [x, z, r] of round) { const [wx, wz] = yard(id, x, z); trunks.push({ x: wx, z: wz, r }); }
      const [sx, sz] = yard(id, s[0], s[2]);
      smoke.push(new THREE.Vector3(sx, y + s[1], sz));
      const [dx, dz] = yard(id, ...door);
      doors[id] = new THREE.Vector3(dx, y, dz);
    });
    if (id === "books") {
      const [bx, bz] = yard("books", ...BELL);
      bell.position.set(bx, y + 2.7, bz);
      bell.rotation.y = p.a + 0.35;
      const metal = new Builder().add(new THREE.LatheGeometry([[0.33, -0.55], [0.24, -0.42], [0.2, -0.25], [0.17, -0.05], [0.02, 0]].map(([r, h]) => new THREE.Vector2(r, h)), 14), "#a87c34", { soft: true, shine: 1, top: "#d9ad58" })
        .add(ball(0.07, 8, 6), "#4d3a20", { at: [0, -0.56, 0] });
      const cord = new Builder().add(box(0.024, 1.15, 0.024), "#cbbd94", { at: [0, -0.62, 0] }).add(ball(0.04, 6, 5), "#a2302b", { at: [0, -1.2, 0], size: [1, 1.5, 1] });
      rope.add(mesh(cord.build(), paint.folk));
      rope.position.set(...ROPE);
      bell.add(mesh(metal.build(), paint.folk), rope);
      scene.add(bell);
    }
  }

  // The campfire: its ring of stones, and logs to sit on
  raise([0, land.soil(0, 0), 0], 0, (b) => {
    for (let i = 0; i < 11; i++) b.add(lump(0.17 + (i % 3) * 0.03, 0.22, i * 3), i % 2 ? "#6e6b66" : "#59564f", { at: [Math.cos(i * 0.571) * 0.74, 0.07, Math.sin(i * 0.571) * 0.74], top: "#7e7a72" });
    for (let i = 0; i < 6; i++) b.add(cyl(0.05, 0.075, 0.95, 6), "#2b2220", { at: [Math.cos(i * 1.05) * 0.24, 0.24, Math.sin(i * 1.05) * 0.24], turn: [Math.sin(i * 1.05) * -0.95, 0, Math.cos(i * 1.05) * 0.95] });
    for (const [x, z, a] of SEATS) b.within([x, 0, z], [0, a, 0], () => {
      b.add(cyl(0.27, 0.29, 1.9, 9), "#4a3626", { at: [0, 0.22, 0], turn: [0, 0, Math.PI / 2] });
      for (const s of [-1, 1]) b.add(cyl(0.24, 0.24, 0.02, 9), "#a98658", { at: [s * 0.96, 0.22, 0], turn: [0, 0, Math.PI / 2] }).add(ring(0.13, 0.012, 9, 3), "#7d5f3b", { at: [s * 0.975, 0.22, 0], turn: [0, Math.PI / 2, 0] });
      b.add(lump(0.16, 0.3, 3), "#56703a", { at: [0.6, 0.45, -0.08], size: [1.6, 0.35, 0.9] });
    });
    // Firewood within reach
    for (let i = 0; i < 6; i++) b.add(cyl(0.07, 0.07, 0.75, 6), "#5d4229", { at: [-1.1 + (i % 3) * 0.15 + (i > 2 ? 0.07 : 0), 0.08 + (i > 2 ? 0.12 : 0), 2.6], turn: [Math.PI / 2, 0, 0.2] });
  });
  for (const [x, z, a] of SEATS) for (const s of [-0.6, 0, 0.6]) trunks.push({ x: x + Math.cos(a) * s, z: z - Math.sin(a) * s, r: 0.33 });
  trunks.push({ x: 0, z: 0, r: 0.95 });

  raise([WELL.x, land.soil(WELL.x, WELL.z), WELL.z], 0.8, (b) => {
    for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) b.add(block(0.44, 0.21, 0.2, 0.95), (i + r) % 3 ? "#7d7a72" : "#666259", { at: [Math.cos((i + r * 0.5) * 0.5236) * 0.8, 0.1 + r * 0.2, Math.sin((i + r * 0.5) * 0.5236) * 0.8], turn: [0, -(i + r * 0.5) * 0.5236 + Math.PI / 2, 0] });
    b.add(cyl(0.7, 0.7, 0.02, 14), "#16303a", { at: [0, 0.35, 0] });
    for (const s of [-1, 1]) post(b, s * 0.92, 0, 2.2, 0.13);
    b.add(cyl(0.09, 0.09, 1.8, 7), "#6d5033", { at: [0, 1.6, 0], turn: [0, 0, Math.PI / 2] }).add(box(0.03, 0.32, 0.03), "#3a3836", { at: [1.05, 1.5, 0] }).add(box(0.22, 0.03, 0.03), "#3a3836", { at: [1.14, 1.35, 0] });
    b.add(box(0.02, 0.62, 0.02), "#cbbd94", { at: [0.2, 1.25, 0] }).add(cyl(0.16, 0.12, 0.26, 9), "#7a5531", { at: [0.2, 0.85, 0] }).add(cyl(0.165, 0.165, 0.03, 9), "#3a3836", { at: [0.2, 0.93, 0] });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(box(0.6, 0.06, 0.8), i % 2 ? "#6b4d30" : "#7d5e3d", { at: [-0.9 + i * 0.6, 2.36, s * 0.3], turn: [s * 0.7, 0, 0] });
  });
  trunks.push({ ...WELL, r: 1.05 });

  // A small wayside shrine
  raise([SHRINE.x, land.soil(SHRINE.x, SHRINE.z), SHRINE.z], SHRINE_TURN, (b) => {
    b.add(block(1.5, 0.3, 1.1, 0.94), "#77746c", { at: [0, 0.12, 0] }).add(block(1.1, 0.7, 0.7, 0.92), "#8a877d", { at: [0, 0.6, -0.05] }).add(box(1.3, 0.1, 0.9), "#77746c", { at: [0, 0.98, -0.02] });
    b.add(block(0.95, 1.05, 0.4, 0.85), "#8a877d", { at: [0, 1.5, -0.2] }).add(gable(1.3, 0.5, 0.7), "#5f5d57", { at: [0, 2.02, -0.15] });
    b.add(box(0.5, 0.7, 0.06), "#3b3a37", { at: [0, 1.45, 0.01] });
    b.add(cyl(0.1, 0.15, 0.42, 7), "#a8a394", { at: [0, 1.32, 0.05] }).add(ball(0.09, 7, 6), "#a8a394", { at: [0, 1.6, 0.05] }); // whoever it was, the face has worn away
    for (let i = 0; i < 7; i++) b.add(lump(0.13, 0.3, i), "#5a7340", { at: [-0.6 + i * 0.21, 0.28 + (i % 3) * 0.02, 0.42 - (i % 2) * 0.86], size: [1.3, 0.5, 0.9] });
    for (const [x, h] of CANDLES) b.add(cyl(0.035, 0.04, h, 7), "#e9dfc4", { at: [x, 1.03 + h / 2, 0.27] });
  });
  trunks.push({ ...SHRINE, r: 0.95 });

  // The sword someone left in the stone, in a ring of older ones
  raise([GLADE.x, land.soil(GLADE.x, GLADE.z), GLADE.z], 0, (b) => {
    b.add(lump(1.05, 0.2, 12), "#6d6c68", { at: [0, 0.32, 0], size: [1.15, 0.62, 0.95], top: "#93957f" });
    for (let i = 0; i < 9; i++) b.add(lump(0.2, 0.3, i), "#5f7a42", { at: [Math.cos(i * 1.9) * 0.75, 0.4 + (i % 3) * 0.13, Math.sin(i * 1.9) * 0.6], size: [1.4, 0.45, 1.1] });
    for (let i = 0; i < 7; i++) b.add(block(0.5, 0.9 + (i % 3) * 0.35, 0.35, 0.75), "#7b7a73", { at: [Math.cos(i * 0.9) * 3.7, 0.35, Math.sin(i * 0.9) * 3.7], turn: [Math.sin(i * 3) * 0.16, i, Math.cos(i * 5) * 0.16], top: "#8f917d" });
  });
  trunks.push({ ...GLADE, r: 1.05 });
  for (let i = 0; i < 7; i++) trunks.push({ x: GLADE.x + Math.cos(i * 0.9) * 3.7, z: GLADE.z + Math.sin(i * 0.9) * 3.7, r: 0.4 });

  raise([BRIDGE.x, 0, BRIDGE.z], BRIDGE.a, (b) => {
    const n = 17;
    for (let i = 0; i < n; i++) {
      const z = ((i + 0.5) / n - 0.5) * BRIDGE.long;
      b.add(box(BRIDGE.wide + 0.1, 0.09, BRIDGE.long / n - 0.04), i % 3 ? "#7d5e3d" : "#6d5033", { at: [Math.sin(i * 7) * 0.05, BRIDGE.y + arch(z) - 0.05, z], turn: [Math.sin((z / BRIDGE.long) * Math.PI) * 0.26, 0, 0] });
    }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const at = (k: number) => { const z = (k / 4 - 0.5) * (BRIDGE.long - 0.5); return [z, BRIDGE.y + arch(z)]; };
      const [z, y] = at(i);
      b.add(box(0.13, 1.6, 0.13), "#5c4229", { at: [s * 1.16, y + 0.12, z] });
      if (i === 4) continue;
      const [nz, ny] = at(i + 1);
      b.add(box(0.08, 0.1, Math.hypot(nz - z, ny - y) + 0.1), "#7d5e3d", { at: [s * 1.16, (y + ny) / 2 + 0.85, (z + nz) / 2], turn: [-Math.atan2(ny - y, nz - z), 0, 0] });
    }
  });
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) trunks.push({ x: BRIDGE.x + s * 1.32, z: BRIDGE.z + (i / 14 - 0.5) * 7, r: 0.16 });

  raise([DOCK.x, DOCK.y, DOCK.z], DOCK.a, (b, glow) => {
    for (let i = 0; i < 20; i++) b.add(box(DOCK.wide + Math.sin(i * 5) * 0.1, 0.08, 0.31), i % 4 ? "#80674a" : "#6b543b", { at: [0, -0.05, ((i + 0.5) / 20 - 0.5) * DOCK.long], turn: [0, Math.sin(i * 3) * 0.03, 0] });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(cyl(0.09, 0.1, 3.4, 6), "#574430", { at: [s * 0.95, -1.35, (i / 3 - 0.5) * (DOCK.long - 0.5)] });
    b.add(cyl(0.09, 0.1, 1.9, 6), "#574430", { at: [-0.95, 0.75, DOCK.long / 2 - 0.25] }).add(box(0.4, 0.05, 0.05), "#574430", { at: [-0.8, 1.62, DOCK.long / 2 - 0.25] });
    lantern(b, glow, [-0.64, 1.33, DOCK.long / 2 - 0.25], 1.15);
    b.add(cyl(0.17, 0.13, 0.28, 9), "#7a5531", { at: [-0.65, 0.13, 1.7] }).add(cyl(0.15, 0.15, 0.02, 9), "#3f6678", { at: [-0.65, 0.24, 1.7] });
    b.add(ring(0.16, 0.035, 10), "#b5a77f", { at: [0.6, 0.02, 0.4], turn: [Math.PI / 2, 0, 0] }).add(ring(0.1, 0.035, 9), "#b5a77f", { at: [0.6, 0.06, 0.4], turn: [Math.PI / 2, 0, 0] });
  });

  // Flat stones for skipping
  raise([SHORE.x, land.soil(SHORE.x, SHORE.z), SHORE.z], 0, (b) => {
    for (let i = 0; i < 12; i++) b.add(cyl(0.1 + (i % 3) * 0.03, 0.12 + (i % 3) * 0.03, 0.045, 7), i % 2 ? "#8d8a80" : "#a09a8a", { at: [Math.cos(i * 2.4) * 0.07 * Math.sqrt(12 - i), 0.02 + i * 0.03, Math.sin(i * 2.4) * 0.07 * Math.sqrt(12 - i)], turn: [0, i, 0] });
  });

  return { walls, smoke, doors, bell, rope };
}
