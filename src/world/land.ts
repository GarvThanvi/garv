import * as THREE from "three";
import { noise } from "@/components/noise";
import { clamp, mix, smooth } from "./kit";

/** The lie of the land: hills, paths, the stream and the pond. One unit is a metre; the campfire is at 0, 0. */

export const SIZE = 168;
const CELLS = 168;
export const EDGE = 60; // as far as you can walk
export const WATER = -0.55;

/** Each home stands on level ground. `a` is the way its door faces. */
export const PLACES = {
  smith: { x: -26, z: -12, a: 1.0, r: 8 },
  herbs: { x: 20, z: -31, a: -0.5, r: 8 },
  wood: { x: -20, z: 25, a: 2.3, r: 9 },
  fish: { x: 15, z: 32, a: 2.28, r: 7 },
  books: { x: -5, z: -44, a: 0.1, r: 8 },
};
export type Place = keyof typeof PLACES;
export const FIRE = { x: 0, z: 0 };
export const WELL = { x: -9.5, z: 4 };
export const SHRINE = { x: 9, z: -11 };
export const GLADE = { x: -41, z: 7 };
export const POND = { x: 31, z: 18, r: 11 };
export const DOCK = { x: 21.6, z: 17.4, long: 7, wide: 1.9, a: Math.PI / 2, y: -0.12 };
export const BRIDGE = { x: -1, z: -22.6, long: 7.6, wide: 2.3, a: 0, y: 0.15 };
export const SHORE = { x: 22.6, z: 9.6 };

const LEVEL = [{ ...FIRE, r: 7 }, { ...WELL, r: 2.5 }, { ...SHRINE, r: 2.5 }, { ...GLADE, r: 5 }, ...Object.values(PLACES)];

type Line = [number, number][];
const PATHS: Line[] = [
  [[0, 0], [-8, -2.5], [-15, -5.5], [-21.5, -7.5]],
  [[0, 0], [-5, 8], [-11, 14], [-14.5, 19]],
  [[0, 0], [8, 6.5], [14, 13.5], [19, 17.4]],
  [[19, 17.4], [18.5, 23], [17.5, 28]],
  [[0, 0], [-1.6, -9], [-1, -18], [-1, -28], [-3, -34], [-4, -39.5]],
  [[-1, -28], [7, -30], [14, -27.5], [17.5, -26]],
  [[-21.5, -7.5], [-25, 2], [-22, 12], [-15.5, 19]],
];
const STREAM: Line = [[-84, -38], [-60, -31], [-42, -29], [-26, -26.5], [-12, -23.5], [-1, -22.6], [8, -20.5], [17, -14], [24, -4], [28, 6], [31, 16]];

function away(line: Line, x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const bx = line[i][0] - ax;
    const bz = line[i][1] - az;
    const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - bx * t, z - az - bz * t));
  }
  return best;
}
export const toPath = (x: number, z: number) => Math.min(...PATHS.map((p) => away(p, x, z)));
/** Below zero is water. */
export function toWater(x: number, z: number) {
  const wobble = (noise(x * 0.22 + 5, z * 0.22) - 0.5) * 2;
  return Math.min(away(STREAM, x, z) - 2 + wobble * 0.6, Math.hypot(x - POND.x, z - POND.z) - POND.r + wobble * 1.6);
}
export const toLevel = (x: number, z: number) => Math.min(...LEVEL.map((l) => Math.hypot(x - l.x, z - l.z) - l.r));

function hills(x: number, z: number) {
  const r = Math.hypot(x, z);
  const h = 0.95 + (noise(x * 0.045 + 10, z * 0.045 + 3) - 0.5) * 3.4 + (noise(x * 0.14, z * 0.14 + 40) - 0.5) * 0.8;
  const knoll = 2.6 * smooth(20, 4, Math.hypot(x + 5, z + 45));
  const rim = Math.max(0, r - EDGE + 3) ** 1.35 * 0.34;
  return Math.max(0.12, h) + knoll + rim;
}

function rise(x: number, z: number) {
  let h = hills(x, z);
  for (const l of LEVEL) {
    const d = Math.hypot(x - l.x, z - l.z);
    if (d < l.r * 1.7) h = mix(h, hills(l.x, l.z), smooth(l.r * 1.7, l.r * 0.85, d));
  }
  const wet = toWater(x, z);
  if (wet > 4.5) return h;
  const pond = POND.r - Math.hypot(x - POND.x, z - POND.z);
  return mix(h, mix(-1.2, -3, smooth(1, 6, pond)), smooth(4.2, -1.4, wet));
}

export class Land {
  readonly heights = new Float32Array((CELLS + 1) ** 2);
  readonly ground: THREE.Mesh;
  readonly depth: THREE.DataTexture;
  picture!: HTMLCanvasElement; // the ground from above, as painted

  constructor() {
    const step = SIZE / CELLS;
    for (let j = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++) this.heights[j * (CELLS + 1) + i] = rise(i * step - SIZE / 2, j * step - SIZE / 2);
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2);
    const p = geo.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, this.heights[i]);
    geo.computeVertexNormals();
    const soil = new THREE.MeshLambertMaterial({ map: this.paint() });
    // Up close, the ground has a finer grain than the picture painted on it
    soil.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSoil;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSoil = position.xz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec2 vSoil;
        float grain(vec2 p){ p = fract(floor(p) * vec2(.1234, .4562)); p += dot(p, p + 45.32); return fract(p.x * p.y * 9.7); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
        diffuseColor.rgb *= 1. + ((grain(vSoil * 15.) - .5) * .26 + (grain(vSoil * 5. + 80.) - .5) * .16) * smoothstep(22., 3., length(vViewPosition));`);
    };
    this.ground = new THREE.Mesh(geo, soil);
    this.ground.receiveShadow = true;

    const half = new Uint16Array(this.heights.length);
    this.heights.forEach((h, i) => { half[i] = THREE.DataUtils.toHalfFloat(h); });
    this.depth = new THREE.DataTexture(half, CELLS + 1, CELLS + 1, THREE.RedFormat, THREE.HalfFloatType);
    this.depth.magFilter = this.depth.minFilter = THREE.LinearFilter;
    this.depth.needsUpdate = true;
  }

  /** The height of the bare ground. */
  soil(x: number, z: number) {
    const u = clamp(((x + SIZE / 2) / SIZE) * CELLS, 0, CELLS - 0.001);
    const v = clamp(((z + SIZE / 2) / SIZE) * CELLS, 0, CELLS - 0.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const at = (a: number, b: number) => this.heights[(j + b) * (CELLS + 1) + i + a];
    const [s, t] = [u - i, v - j];
    // The two triangles of the cell, exactly as they are drawn
    return s + t < 1 ? at(0, 0) + (at(1, 0) - at(0, 0)) * s + (at(0, 1) - at(0, 0)) * t : at(1, 1) + (at(0, 1) - at(1, 1)) * (1 - s) + (at(1, 0) - at(1, 1)) * (1 - t);
  }

  /** Planks underfoot, if there are any here. */
  planks(x: number, z: number): number | null {
    for (const deck of [DOCK, BRIDGE]) {
      const dx = x - deck.x;
      const dz = z - deck.z;
      const along = dx * Math.sin(deck.a) + dz * Math.cos(deck.a);
      const across = dx * Math.cos(deck.a) - dz * Math.sin(deck.a);
      if (Math.abs(along) < deck.long / 2 && Math.abs(across) < deck.wide / 2) return deck.y + (deck === BRIDGE ? arch(along) : 0);
    }
    return null;
  }

  /** The height you stand at. */
  height(x: number, z: number) {
    const soil = this.soil(x, z);
    const deck = this.planks(x, z);
    return deck === null ? soil : Math.max(soil, deck);
  }

  private paint() {
    const N = 640;
    const canvas = (this.picture = document.createElement("canvas"));
    canvas.width = canvas.height = N;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(N, N);
    const c = [0, 0, 0];
    const tone = (r: number, g: number, b: number, t: number) => { if (t <= 0) return; c[0] += (r - c[0]) * t; c[1] += (g - c[1]) * t; c[2] += (b - c[2]) * t; };
    // How far each spot is from water, paths and homes changes slowly, so it's measured every few dots and filled in between
    const STEP = 5;
    const M = N / STEP + 2;
    const spot = (i: number) => ((i * STEP + 0.5) / N) * SIZE - SIZE / 2;
    const chart = [toWater, toPath, toLevel].map((far) => {
      const all = new Float32Array(M * M);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) if (Math.hypot(spot(i), spot(j)) < 76) all[j * M + i] = far(spot(i), spot(j));
      return all;
    });
    let seed = 9;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = (i + 0.5) / N * SIZE - SIZE / 2;
        const z = (j + 0.5) / N * SIZE - SIZE / 2;
        const speck = (seed = (seed * 16807) % 2147483647) / 2147483647;
        const patch = noise(x * 0.11 + 7, z * 0.11);
        const fine = noise(x * 0.9, z * 0.9 + 20);
        c[0] = 62; c[1] = 84; c[2] = 44;
        tone(98, 116, 56, smooth(0.25, 0.8, patch * 0.7 + fine * 0.3));
        tone(74, 66, 42, smooth(0.62, 0.8, noise(x * 0.07 + 50, z * 0.07)) * 0.55); // fallen needles
        if (Math.hypot(x, z) < 70) {
          const ragged = (fine - 0.5) * 1.3;
          const [u, v] = [Math.floor(i / STEP), Math.floor(j / STEP)];
          const [s, t] = [i / STEP - u, j / STEP - v];
          const read = (k: number) => { const a = chart[k]; const o = v * M + u; return (a[o] * (1 - s) + a[o + 1] * s) * (1 - t) + (a[o + M] * (1 - s) + a[o + M + 1] * s) * t; };
          const wet = read(0);
          tone(128, 104, 72, smooth(1.35, 0.55, read(1) + ragged * 0.6) * 0.92);
          tone(118, 96, 66, smooth(-2.2, -5, read(2) + ragged * 1.6) * 0.8);
          tone(142, 124, 88, smooth(1.6, 0.4, wet + ragged * 0.5));
          tone(70, 74, 58, smooth(0.2, -1.6, wet));
          const ash = Math.hypot(x, z);
          tone(44, 38, 34, smooth(2, 0.9, ash + ragged * 0.4) * 0.85);
        }
        const k = 0.95 + speck * 0.1;
        const o = (j * N + i) * 4;
        img.data[o] = c[0] * k;
        img.data[o + 1] = c[1] * k;
        img.data[o + 2] = c[2] * k;
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }
}

export const arch = (along: number) => 0.62 * Math.cos((along / BRIDGE.long) * Math.PI) ** 0.8;

/** From a home's own yard (door at the front, +z) to the world. */
export function yard(place: Place, x: number, z: number): [number, number] {
  const p = PLACES[place];
  return [p.x + x * Math.cos(p.a) + z * Math.sin(p.a), p.z - x * Math.sin(p.a) + z * Math.cos(p.a)];
}
