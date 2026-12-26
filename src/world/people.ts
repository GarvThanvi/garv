import * as THREE from "three";
import { ball, block, box, Builder, clamp, cyl, ease, gem, lump, mesh, mix, type Paints, ring, smooth, type Spot } from "./kit";

/** Jointed figures. A pose is a handful of angles; the figure eases from one to the next, so nothing ever snaps. */

export type Pose = Partial<{
  drop: number; // hips down from standing
  lean: number; twist: number; tilt: number; // waist
  nod: number; look: number; cock: number; // head
  // Arms and legs: x swings (negative is forward), z spreads, e bends the elbow, w the wrist, k the knee
  rx: number; rz: number; re: number; rw: number;
  lx: number; lz: number; le: number; lw: number;
  // and f tips the foot
  Rx: number; Rz: number; Rk: number; Rf: number;
  Lx: number; Lz: number; Lk: number; Lf: number;
  turn: number; // hips, against the shoulders
}>;
const KEYS = ["drop", "lean", "twist", "tilt", "nod", "look", "cock", "rx", "rz", "re", "rw", "lx", "lz", "le", "lw", "Rx", "Rz", "Rk", "Rf", "Lx", "Lz", "Lk", "Lf", "turn"] as const;

const HIP = 0.86;
const joint = (parent: THREE.Object3D, at: Spot) => {
  const g = new THREE.Group();
  g.position.set(...at);
  parent.add(g);
  return g;
};

export class Figure {
  readonly root = new THREE.Group();
  readonly hips = joint(this.root, [0, HIP, 0]);
  readonly chest = joint(this.hips, [0, 0.12, 0]);
  readonly head = joint(this.chest, [0, 0.47, 0]);
  readonly rArm = joint(this.chest, [-0.23, 0.36, 0]);
  readonly rFore = joint(this.rArm, [0, -0.27, 0]);
  readonly rHand = joint(this.rFore, [0, -0.27, 0]);
  readonly lArm = joint(this.chest, [0.23, 0.36, 0]);
  readonly lFore = joint(this.lArm, [0, -0.27, 0]);
  readonly lHand = joint(this.lFore, [0, -0.27, 0]);
  readonly rLeg = joint(this.hips, [-0.105, 0, 0]);
  readonly rShin = joint(this.rLeg, [0, -0.41, 0]);
  readonly lLeg = joint(this.hips, [0.105, 0, 0]);
  readonly lShin = joint(this.lLeg, [0, -0.41, 0]);
  readonly rFoot = joint(this.rShin, [0, -0.37, 0]);
  readonly lFoot = joint(this.lShin, [0, -0.37, 0]);
  readonly eyes = joint(this.head, [0, 0.17, 0]);
  readonly now = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<(typeof KEYS)[number], number>;
  private blink = 2;

  /** Eases toward a pose. A higher rate is snappier. */
  pose(to: Pose, dt: number, rate = 10) {
    const k = ease(rate, dt);
    const p = this.now;
    for (const key of KEYS) p[key] += ((to[key] ?? 0) - p[key]) * k;
    this.hips.position.y = HIP - p.drop;
    this.hips.rotation.y = p.turn;
    this.chest.rotation.set(p.lean, p.twist, p.tilt);
    this.head.rotation.set(p.nod, p.look, p.cock);
    this.rArm.rotation.set(p.rx, 0, p.rz - 0.09);
    this.rFore.rotation.x = p.re;
    this.rHand.rotation.x = p.rw;
    this.lArm.rotation.set(p.lx, 0, p.lz + 0.09);
    this.lFore.rotation.x = p.le;
    this.lHand.rotation.x = p.lw;
    this.rLeg.rotation.set(p.Rx, 0, p.Rz);
    this.rShin.rotation.x = p.Rk;
    this.rFoot.rotation.x = p.Rf;
    this.lFoot.rotation.x = p.Lf;
    this.lLeg.rotation.set(p.Lx, 0, p.Lz);
    this.lShin.rotation.x = p.Lk;
    this.blink -= dt;
    if (this.blink < 0) this.blink = 1.5 + Math.random() * 4;
    this.eyes.scale.y = this.blink < 0.1 ? 0.12 : 1;
  }
}

// Leg lengths, for working out where the knee goes: hip to knee, knee to ankle, ankle to the ground
const THIGH = 0.41;
const SHIN = 0.37;
const SOLE = 0.08;

/** Where a step lands ahead of the hips, where it leaves the ground behind them, and how much of the cycle it stays down. */
const gait = (run: number) => ({ front: mix(0.34, 0.3, run), back: mix(0.46, 0.55, run), down: mix(0.54, 0.31, run) });
/** How far one full stride (a step with each foot) carries you. The feet only stay put if the phase turns at this rate. */
export const strideLength = (run: number, much = 1) => { const g = gait(run); return ((g.front + g.back) / g.down) * Math.max(0.35, much); };

/** One leg at `u` (0 to 1, from the moment its foot lands). The foot's path is drawn first, and the leg bends to reach it. */
function leg(u: number, run: number, much: number, hip: number) {
  const { front, back, down } = gait(run);
  const heel = mix(0.1, 0.17, run);
  let x: number, y: number, toe: number; // ahead of the hips, ankle off the ground, toes pointing down
  if (u < down) {
    const t = u / down;
    const push = smooth(0.5, 1, t);
    x = mix(front, -back, t);
    y = heel * push;
    toe = mix(-0.28, -0.08, run) * (1 - smooth(0, 0.22, t)) + 0.8 * push;
  } else {
    const t = (u - down) / (1 - down);
    x = mix(-back, front, smooth(-0.06, 0.94, t));
    y = heel * (1 - t) ** 2 + mix(0.07, 0.34, run) * Math.sin(Math.PI * t ** mix(1, 0.8, run));
    toe = mix(0.8 + run * 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.6)), mix(-0.28, -0.08, run), smooth(0.12, 0.92, t));
  }
  x *= much;
  const high = hip - SOLE - y * much;
  const d = clamp(Math.hypot(x, high), 0.12, THIGH + SHIN - 0.004);
  const swing = -(Math.atan2(x, high) + Math.acos(clamp((THIGH ** 2 + d * d - SHIN ** 2) / (2 * THIGH * d), -1, 1)));
  const knee = Math.PI - Math.acos(clamp((THIGH ** 2 + SHIN ** 2 - d * d) / (2 * THIGH * SHIN), -1, 1));
  return { swing, knee, foot: toe * much - swing - knee };
}

/** One stride is a full turn of `phase`. `run` goes from a walk at 0 to a run at 1, and `much` from standing to moving. */
export function stride(phase: number, run: number, much = 1): Pose {
  const u = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
  // Walking, he's lowest with both feet down. Running, he sinks into each step and leaves the ground after it.
  const drop = mix(0.05 + 0.034 * Math.cos(4 * Math.PI * u), 0.055 + 0.085 * Math.cos(4 * Math.PI * (u - 0.17)), run) * much;
  const r = leg(u, run, much, HIP - drop);
  const l = leg((u + 0.5) % 1, run, much, HIP - drop);
  const s = Math.cos(phase - 0.25); // 1 with the right leg ahead
  const reach = mix(0.42, 0.72, run) * much;
  const turn = s * mix(0.08, 0.15, run) * much;
  const twist = -s * mix(0.17, 0.34, run) * much;
  const arm = (way: number) => ({ swing: way * reach - run * 0.12 * much, bend: -0.2 * much - run * much * (1.3 - way * 0.35) - (1 - way) * 0.1 * much });
  const [ra, la] = [arm(s), arm(-s)];
  return {
    drop, turn, twist, look: -(turn + twist) * 0.9, tilt: Math.sin(phase) * -0.035 * much,
    lean: (0.045 + run * 0.2 + Math.cos(4 * Math.PI * (u - 0.1)) * 0.025 * run) * much, nod: -run * 0.15 * much,
    Rx: r.swing, Rk: r.knee, Rf: r.foot, Lx: l.swing, Lk: l.knee, Lf: l.foot,
    rx: ra.swing, re: ra.bend, rz: -0.1 * run * much, lx: la.swing, le: la.bend, lz: 0.1 * run * much,
  };
}

export const sitting = (drop: number, thigh = -1.42, knee = 1.32): Pose => ({ drop, Rx: thigh, Lx: thigh, Rk: knee, Lk: knee, Rz: -0.1, Lz: 0.1 });

const limb = (b: Builder, color: string, top: number, low: number, long: number, shine = 0) =>
  b.add(cyl(top, low, long, 8), color, { at: [0, -long / 2, 0], soft: true, shine }).add(ball(top, 8, 6), color, { soft: true, shine }).add(ball(low, 8, 6), color, { at: [0, -long, 0], soft: true, shine });

export type Look = {
  skin: string; hair: string; tunic: string; under: string; legs: string; boots: string;
  size?: number; stout?: number; skirt?: number;
  beard?: number; bald?: boolean; long?: boolean; tails?: boolean; hat?: "straw" | "cap" | "hood" | "scarf"; hatColor?: string; apron?: string; robe?: boolean; sash?: string;
};

export function villager(o: Look, paint: Paints) {
  const f = new Figure();
  const put = (parent: THREE.Object3D, make: (b: Builder) => void) => { const b = new Builder(); make(b); parent.add(mesh(b.build(), paint.folk)); };
  const fat = o.stout ?? 1;

  put(f.chest, (b) => {
    b.add(cyl(0.2 * fat, 0.165 * fat, 0.44, 10), o.tunic, { at: [0, 0.16, 0], size: [1, 1, 0.72], soft: true });
    b.add(ball(0.2 * fat, 10, 6), o.tunic, { at: [0, 0.36, 0], size: [1.08, 0.42, 0.76], soft: true });
    if (fat > 1.1) b.add(ball(0.2 * fat, 10, 7), o.tunic, { at: [0, 0.06, 0.05], size: [0.95, 0.85, 0.85], soft: true });
    b.add(cyl(0.065, 0.075, 0.12, 8), o.skin, { at: [0, 0.46, 0.005], soft: true });
    b.add(cyl(0.1, 0.12, 0.05, 9), o.under, { at: [0, 0.425, 0] });
    if (o.apron) b.add(box(0.28 * fat, 0.36, 0.02), o.apron, { at: [0, 0.17, 0.155 * fat], turn: [-0.03, 0, 0] }).add(box(0.03, 0.2, 0.02), o.apron, { at: [0.1, 0.4, 0.13], turn: [-0.35, 0, -0.1] }).add(box(0.03, 0.2, 0.02), o.apron, { at: [-0.1, 0.4, 0.13], turn: [-0.35, 0, 0.1] });
  });
  const long = o.robe ? 0.8 : (o.skirt ?? 0.3);
  put(f.hips, (b) => {
    b.add(cyl(0.165 * fat, (o.robe ? 0.27 : 0.215) * fat, long, 10), o.tunic, { at: [0, 0.08 - long / 2, 0], size: [1, 1, 0.8], soft: true });
    b.add(cyl(0.175 * fat, 0.18 * fat, 0.06, 10), o.sash ?? "#4a2f1c", { at: [0, 0.06, 0], size: [1, 1, 0.78] });
    b.add(box(0.06, 0.065, 0.02), "#b98f45", { at: [0, 0.06, 0.142 * fat] });
    b.add(block(0.1, 0.12, 0.06, 0.7), "#6b4527", { at: [0.17 * fat, -0.02, 0.05] }); // purse
    if (o.apron) b.add(box(0.31 * fat, 0.4, 0.02), o.apron, { at: [0, -0.15, 0.165 * fat], turn: [-0.08, 0, 0] });
  });
  put(f.head, (b) => {
    b.add(ball(0.16, 12, 9), o.skin, { at: [0, 0.16, 0], size: [0.92, 1.08, 0.95], soft: true });
    b.add(gem(0.034), o.skin, { at: [0, 0.14, 0.158], size: [0.85, 1.2, 1.1] }); // nose
    for (const s of [-1, 1]) {
      b.add(ball(0.035, 6, 5), o.skin, { at: [s * 0.147, 0.155, -0.005], size: [0.5, 1, 0.8] });
      b.add(box(0.055, 0.014, 0.02), o.hair, { at: [s * 0.056, 0.222, 0.143], turn: [0, s * 0.25, s * -0.12] });
    }
    if (!o.beard) b.add(box(0.055, 0.01, 0.01), "#8a4a3c", { at: [0, 0.075, 0.143] });
    if (!o.bald) {
      b.add(new THREE.SphereGeometry(0.172, 11, 6, 0, Math.PI * 2, 0, Math.PI * 0.47), o.hair, { at: [0, 0.185, -0.014], turn: [-0.32, 0, 0], soft: true });
      b.add(ball(0.13, 9, 6), o.hair, { at: [0, 0.13, -0.075], size: [1.12, 1.1, 0.75], soft: true });
    } else b.add(ring(0.142, 0.03, 12, 5, Math.PI), o.hair, { at: [0, 0.13, -0.01], turn: [Math.PI / 2, 0, Math.PI] });
    if (o.long) b.add(block(0.24, 0.3, 0.1, 1.05), o.hair, { at: [0, 0, -0.11], turn: [0.12, 0, 0] });
    if (o.tails) for (const s of [-1, 1]) b.add(cyl(0.05, 0.02, 0.24, 6), o.hair, { at: [s * 0.18, 0.06, -0.04], turn: [0, 0, s * 0.42] }).add(cyl(0.036, 0.036, 0.03, 6), "#c0533a", { at: [s * 0.152, 0.145, -0.04], turn: [0, 0, s * 0.42] });
    if (o.beard) {
      b.add(lump(0.12, 0.16, 6), o.hair, { at: [0, 0.055 - o.beard * 0.05, 0.085], size: [1.05, 0.75 + o.beard, 0.75] });
      for (const s of [-1, 1]) b.add(box(0.075, 0.026, 0.035), o.hair, { at: [s * 0.036, 0.098, 0.153], turn: [0, s * 0.2, s * -0.28] });
    }
    const hat = o.hatColor ?? "#c9a95e";
    if (o.hat === "straw") b.add(cyl(0.16, 0.36, 0.05, 14), hat, { at: [0, 0.265, 0], turn: [-0.08, 0, 0], vary: 0.14 }).add(cyl(0.12, 0.165, 0.13, 12), hat, { at: [0, 0.33, 0], turn: [-0.08, 0, 0], vary: 0.14 }).add(cyl(0.166, 0.17, 0.035, 12), "#7c3b2a", { at: [0, 0.29, 0], turn: [-0.08, 0, 0] });
    if (o.hat === "cap") b.add(new THREE.SphereGeometry(0.185, 11, 5, 0, Math.PI * 2, 0, Math.PI / 2), hat, { at: [0, 0.21, 0], turn: [-0.18, 0, 0], soft: true }).add(ring(0.177, 0.03, 12), hat, { at: [0, 0.215, 0], turn: [Math.PI / 2 - 0.18, 0, 0] });
    if (o.hat === "scarf") b.add(new THREE.SphereGeometry(0.183, 11, 7, 0, Math.PI * 2, 0, Math.PI * 0.6), hat, { at: [0, 0.17, -0.02], turn: [-0.5, 0, 0], soft: true }).add(block(0.13, 0.12, 0.05, 0.4), hat, { at: [0, 0.03, -0.17], turn: [0.3 + Math.PI, 0, 0] });
    if (o.hat === "hood") b.add(new THREE.SphereGeometry(0.21, 11, 8, 0, Math.PI * 2, 0, Math.PI * 0.72), hat, { at: [0, 0.165, -0.05], turn: [-1.05, 0, 0], soft: true }).add(ring(0.17, 0.07, 12, 6), hat, { at: [0, -0.015, 0], turn: [Math.PI / 2, 0, 0] });
  });
  const eyes = new Builder();
  for (const s of [-1, 1]) eyes.add(box(0.03, 0.036, 0.016), "#1c1614", { at: [s * 0.056, 0.004, 0.148] }).add(box(0.01, 0.012, 0.005), "#ffffff", { at: [s * 0.056 + 0.006, 0.012, 0.157] });
  f.eyes.add(mesh(eyes.build(), paint.folk, false));

  for (const [arm, fore, hand] of [[f.rArm, f.rFore, f.rHand], [f.lArm, f.lFore, f.lHand]]) {
    put(arm, (b) => limb(b, o.tunic, 0.075 * Math.sqrt(fat), 0.062, 0.27));
    put(fore, (b) => { limb(b, o.under, 0.058, 0.044, 0.25); b.add(cyl(0.054, 0.05, 0.05, 8), "#6b4527", { at: [0, -0.215, 0] }); });
    put(hand, (b) => b.add(ball(0.052, 8, 6), o.skin, { at: [0, -0.025, 0], size: [0.8, 1.15, 1], soft: true }).add(ball(0.02, 5, 4), o.skin, { at: [0, -0.01, 0.048] }));
  }
  for (const [leg, shin, foot] of [[f.rLeg, f.rShin, f.rFoot], [f.lLeg, f.lShin, f.lFoot]]) {
    put(leg, (b) => limb(b, o.legs, 0.09, 0.07, 0.41));
    put(shin, (b) => {
      limb(b, o.legs, 0.068, 0.05, 0.36);
      b.add(cyl(0.078, 0.066, 0.2, 8), o.boots, { at: [0, -0.28, 0] });
    });
    put(foot, (b) => b.add(ball(0.056, 7, 5), o.boots, { soft: true }).add(block(0.115, 0.09, 0.23, 0.88), o.boots, { at: [0, -0.035, 0.045] }));
  }
  f.root.scale.setScalar(o.size ?? 1);
  return f;
}

const STEEL = "#a3abb8";
const PALE = "#b4bcc9";
const DARK = "#6c7482";
const GOLD = "#c1933f";
const RED = "#8d1f22";

/** Hangs point down from its guard. */
export function blade() {
  const b = new Builder();
  b.add(block(0.055, 0.86, 0.02, 0.75, 0.6), "#cbd3df", { at: [0, -0.5, 0], turn: [Math.PI, 0, 0], shine: 1.4 }).add(cyl(0, 0.03, 0.09, 4), "#cbd3df", { at: [0, -0.97, 0], turn: [Math.PI, 0, 0], shine: 1.4 });
  b.add(box(0.016, 0.6, 0.026), "#8d96a5", { at: [0, -0.4, 0], shine: 1 });
  b.add(box(0.27, 0.04, 0.045), GOLD, { at: [0, -0.045, 0], shine: 1 });
  for (const s of [-1, 1]) b.add(ball(0.033, 7, 5), GOLD, { at: [s * 0.14, -0.06, 0], shine: 1 });
  b.add(cyl(0.02, 0.022, 0.19, 7), "#4a2618", { at: [0, 0.07, 0] }).add(cyl(0.045, 0.045, 0.03, 10), GOLD, { at: [0, 0.19, 0], turn: [Math.PI / 2, 0, 0], shine: 1 }).add(ball(0.02, 6, 5), "#a51f24", { at: [0, 0.19, 0.016], shine: 1 });
  return b.build();
}

const CAPE = { cols: 7, rows: 9, long: 1.02 };

/** The knight from the banner: same helm, same red plume and cape, same shield. */
export class Knight extends Figure {
  readonly planted = new THREE.Group(); // sword and shield, set down while he sits
  readonly hipSword: THREE.Mesh;
  readonly shieldWorn = new THREE.Group();
  readonly drawn: THREE.Mesh; // the sword in his hand
  private cape: THREE.Mesh;
  private flow = 0;
  private plume: THREE.Group;

  constructor(paint: Paints) {
    super();
    const put = (parent: THREE.Object3D, make: (b: Builder) => void) => { const b = new Builder(); make(b); parent.add(mesh(b.build(), paint.folk)); };
    const lit = { soft: true, shine: 1 };

    put(this.chest, (b) => {
      b.add(ball(0.215, 12, 9), STEEL, { at: [0, 0.23, 0.01], size: [1.04, 1.05, 0.82], ...lit });
      b.add(cyl(0.175, 0.16, 0.16, 12), STEEL, { at: [0, 0.03, 0], size: [1, 1, 0.8], ...lit });
      b.add(box(0.022, 0.32, 0.03), "#c3cbd7", { at: [0, 0.22, 0.176], turn: [-0.05, 0, 0], shine: 1 });
      for (const s of [-1, 1]) b.add(box(0.2, 0.022, 0.03), GOLD, { at: [s * 0.09, 0.355, 0.125], turn: [-0.5, s * 0.3, s * 0.2], shine: 1 });
      b.add(cyl(0.1, 0.135, 0.1, 10), DARK, { at: [0, 0.44, 0], ...lit }).add(ring(0.118, 0.014, 12), GOLD, { at: [0, 0.42, 0], turn: [Math.PI / 2, 0, 0], shine: 1 });
    });
    put(this.hips, (b) => {
      b.add(cyl(0.165, 0.18, 0.1, 12), "#4a2618", { at: [0, 0.05, 0], size: [1, 1, 0.82] }).add(box(0.09, 0.08, 0.03), GOLD, { at: [0, 0.05, 0.148], shine: 1 });
      for (let i = 0; i < 3; i++) b.add(cyl(0.185 + i * 0.016, 0.2 + i * 0.016, 0.07, 12), i % 2 ? STEEL : PALE, { at: [0, -0.02 - i * 0.055, 0], size: [1, 1, 0.84], ...lit });
      for (const s of [-1, 1]) b.add(block(0.13, 0.17, 0.035, 0.8), STEEL, { at: [s * 0.1, -0.2, 0.155], turn: [Math.PI - 0.16, 0, 0], shine: 1 });
    });
    put(this.head, (b) => {
      b.add(ball(0.158, 14, 10), STEEL, { at: [0, 0.2, -0.012], size: [0.94, 1.05, 1.02], ...lit });
      b.add(cyl(0.146, 0.118, 0.22, 14), STEEL, { at: [0, 0.09, -0.008], ...lit });
      b.add(cyl(0.122, 0.135, 0.03, 14), GOLD, { at: [0, -0.015, -0.008], shine: 1 });
      // Two flat plates that meet in a ridge, with the eye slit cut across them
      for (const s of [-1, 1]) b.within([s * 0.066, 0.115, 0.118], [0, s * 0.62, 0], () => {
        b.add(block(0.165, 0.235, 0.03, 1, 1), PALE, { shine: 1, vary: 0.03 });
        b.add(box(0.15, 0.024, 0.034), "#08090c", { at: [0, 0.062, 0], vary: 0 });
        b.add(box(0.165, 0.016, 0.04), GOLD, { at: [0, 0.086, 0], shine: 1 });
        for (let i = 0; i < 3; i++) b.add(box(0.011, 0.055, 0.034), "#14161b", { at: [(i - 1) * 0.032, -0.03, 0], vary: 0 });
      });
      b.add(box(0.02, 0.24, 0.022), GOLD, { at: [0, 0.115, 0.172], shine: 1 });
      for (const s of [-1, 1]) b.add(cyl(0.03, 0.03, 0.02, 9), GOLD, { at: [s * 0.146, 0.185, 0.012], turn: [0, 0, Math.PI / 2], shine: 1 });
      b.add(box(0.022, 0.04, 0.24), PALE, { at: [0, 0.362, -0.03], shine: 1 });
    });
    this.plume = joint(this.head, [0, 0.36, -0.04]);
    put(this.plume, (b) => {
      const line: Spot[] = [[0, 0.03, 0.03], [0, 0.085, -0.04], [0, 0.075, -0.13], [0, 0, -0.21], [0, -0.11, -0.26], [0, -0.23, -0.285]];
      const wide = [0.05, 0.075, 0.085, 0.08, 0.062, 0.035];
      for (let i = 0; i < 16; i++) {
        const t = i / 3.001;
        const k = Math.floor(t);
        const at = (n: number) => line[k][n] + (line[k + 1][n] - line[k][n]) * (t - k);
        b.add(lump(wide[k] + (wide[k + 1] - wide[k]) * (t - k), 0.22, i + 3), RED, { at: [0, at(1), at(2)], size: [0.72, 1, 1.1], top: "#b93432", vary: 0.12 });
      }
    });

    for (const [arm, fore, hand, s] of [[this.rArm, this.rFore, this.rHand, -1], [this.lArm, this.lFore, this.lHand, 1]] as const) {
      put(arm, (b) => {
        limb(b, DARK, 0.068, 0.056, 0.27, 0.5);
        b.add(ball(0.115, 11, 8), STEEL, { at: [s * 0.012, 0.018, 0], size: [1, 0.88, 1.05], ...lit });
        for (let i = 0; i < 3; i++) b.add(cyl(0.092 - i * 0.008, 0.104 - i * 0.008, 0.055, 10), i % 2 ? PALE : STEEL, { at: [s * 0.008, -0.055 - i * 0.045, 0], ...lit });
        b.add(ring(0.103, 0.011, 12), GOLD, { at: [s * 0.01, -0.03, 0], turn: [Math.PI / 2, 0, 0], shine: 1 });
      });
      put(fore, (b) => {
        b.add(ball(0.072, 9, 7), STEEL, lit).add(cyl(0.062, 0.05, 0.22, 9), STEEL, { at: [0, -0.13, 0], ...lit });
        b.add(cyl(0.056, 0.076, 0.09, 9), PALE, { at: [0, -0.2, 0], turn: [Math.PI, 0, 0], ...lit }).add(ring(0.074, 0.009, 10), GOLD, { at: [0, -0.158, 0], turn: [Math.PI / 2, 0, 0], shine: 1 });
      });
      put(hand, (b) => b.add(block(0.08, 0.1, 0.09, 1.05), STEEL, { at: [0, -0.03, 0], shine: 1 }).add(box(0.085, 0.03, 0.06), DARK, { at: [0, -0.075, 0.025], shine: 0.8 }));
    }
    for (const [leg, shin, foot, s] of [[this.rLeg, this.rShin, this.rFoot, -1], [this.lLeg, this.lShin, this.lFoot, 1]] as const) {
      put(leg, (b) => { limb(b, DARK, 0.082, 0.066, 0.41, 0.5); b.add(cyl(0.1, 0.08, 0.3, 10), STEEL, { at: [0, -0.18, 0.006], ...lit }); });
      put(shin, (b) => {
        b.add(ball(0.082, 10, 7), PALE, { at: [0, 0, 0.012], ...lit }).add(cyl(0.05, 0.05, 0.02, 9), GOLD, { at: [s * 0.075, 0, 0], turn: [0, 0, Math.PI / 2], shine: 1 });
        b.add(cyl(0.074, 0.055, 0.32, 10), STEEL, { at: [0, -0.21, 0], ...lit }).add(ring(0.06, 0.01, 10), GOLD, { at: [0, -0.355, 0], turn: [Math.PI / 2, 0, 0], shine: 1 });
      });
      put(foot, (b) => b.add(ball(0.055, 8, 6), DARK, { ...lit, shine: 0.8 }).add(block(0.11, 0.09, 0.14, 0.88), DARK, { at: [0, -0.035, 0], shine: 0.8 }).add(block(0.1, 0.075, 0.17, 0.8, 0.7), STEEL, { at: [0, -0.043, 0.11], shine: 1 }));
    }

    const steel = blade();
    const shield = new Builder();
    shield.add(new THREE.SphereGeometry(0.72, 16, 4, 0, Math.PI * 2, 0, 0.44), "#6e4526", { at: [0, -0.62, 0], vary: 0.14 }).add(cyl(0.3, 0.3, 0.03, 16), "#3d2818", { at: [0, 0.015, 0] });
    shield.add(ring(0.305, 0.026, 18), STEEL, { at: [0, 0.03, 0], turn: [Math.PI / 2, 0, 0], shine: 1 }).add(ball(0.08, 9, 6), STEEL, { at: [0, 0.1, 0], size: [1, 0.8, 1], ...lit }).add(ring(0.12, 0.016, 12), GOLD, { at: [0, 0.09, 0], turn: [Math.PI / 2, 0, 0], shine: 1 });
    for (let i = 0; i < 8; i++) shield.add(ball(0.018, 5, 4), GOLD, { at: [Math.cos(i * 0.785) * 0.305, 0.055, Math.sin(i * 0.785) * 0.305], shine: 1 });
    const disc = shield.build();

    // At his hip and on his back, or set down beside him
    this.hipSword = mesh(steel, paint.folk);
    this.hipSword.position.set(0.21, 0.06, 0.03);
    this.hipSword.rotation.set(0.5, 0, 0.1);
    this.hips.add(this.hipSword);
    const back = mesh(disc, paint.folk);
    back.position.set(0, 0.17, -0.27);
    back.rotation.set(-Math.PI / 2, 0, 0);
    this.shieldWorn.add(back);
    this.chest.add(this.shieldWorn);
    const stuck = mesh(steel, paint.folk);
    stuck.position.set(0, 0.8, 0.56);
    const rest = mesh(disc, paint.folk);
    rest.position.set(-0.72, 0.3, 0.32);
    rest.rotation.set(1.2, 0, 0.3);
    this.planted.add(stuck, rest);
    this.root.add(this.planted);
    this.drawn = mesh(steel, paint.folk);
    this.drawn.rotation.x = -Math.PI / 2; // points ahead when the arm hangs
    this.drawn.visible = false;
    this.rHand.add(this.drawn);

    const geo = new THREE.PlaneGeometry(1, 1, CAPE.cols - 1, CAPE.rows - 1);
    const count = CAPE.cols * CAPE.rows;
    const col = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const edge = i % CAPE.cols === 0 || i % CAPE.cols === CAPE.cols - 1 || i >= CAPE.cols * (CAPE.rows - 1);
      c.set(edge ? "#6b1518" : RED).multiplyScalar(0.9 + ((i * 7) % 5) * 0.05).toArray(col, i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("shine", new THREE.BufferAttribute(new Float32Array(count).fill(0.05), 1));
    const cloth = paint.folk.clone();
    cloth.side = THREE.DoubleSide;
    cloth.onBeforeCompile = paint.folk.onBeforeCompile;
    cloth.customProgramCacheKey = paint.folk.customProgramCacheKey;
    this.cape = mesh(geo, cloth);
    this.cape.frustumCulled = false;
    this.chest.add(this.cape);
    this.settle(false);
  }

  settle(down: boolean) {
    this.planted.visible = down;
    this.hipSword.visible = this.shieldWorn.visible = !down;
  }

  draw(out: boolean) {
    this.drawn.visible = out;
    this.hipSword.visible = !out;
  }

  /** The cape trails behind when he moves, and stirs in the wind when he doesn't. */
  drape(time: number, speed: number, seated: boolean, dt: number) {
    this.flow += (speed - this.flow) * ease(4, dt);
    const p = this.cape.geometry.getAttribute("position");
    const { cols, rows, long } = CAPE;
    const lean = this.chest.rotation.x;
    const legs = seated ? 0 : Math.max(0, Math.abs(this.now.Rx) - 0.2) * 0.12;
    let y = 0.37;
    let z = -0.15;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const flap = Math.sin(time * (3 + this.flow) - t * 4) * (0.03 + this.flow * 0.022) * t;
      const a = clamp((seated ? 0.3 - t * 0.15 : 0.17 + legs) + this.flow * 0.13 * (0.5 + t * 0.6) + flap * 2 - lean, -0.1, 1.45);
      if (r) { y -= (Math.cos(a) * long * (seated ? 0.8 : 1)) / (rows - 1); z -= (Math.sin(a) * long) / (rows - 1); }
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1) - 0.5;
        const fold = Math.cos(u * 22 + t) * 0.022 * t + Math.sin(time * 2.2 + u * 6 + t * 3) * 0.012 * t;
        p.setXYZ(r * cols + i, u * (0.36 + t * 0.3), y - Math.abs(u) * 0.03, z + fold + (1 - t) * Math.abs(u) * 0.2);
      }
    }
    p.needsUpdate = true;
    this.cape.geometry.computeVertexNormals();
    this.plume.rotation.x = -this.flow * 0.05 + Math.sin(time * 2.4) * 0.05 + Math.sin(time * 9) * this.flow * 0.012;
  }
}

/** Things people hold. Each points forward from a hanging hand. */
export const tools = {
  hammer: () => new Builder().add(cyl(0.017, 0.02, 0.42, 6), "#8a6338", { at: [0, 0, 0.13], turn: [Math.PI / 2, 0, 0] }).add(box(0.075, 0.18, 0.08), "#4b515b", { at: [0, 0, 0.33], shine: 1 }).build(),
  axe: () => new Builder().add(cyl(0.018, 0.022, 0.8, 6), "#93693d", { at: [0, 0, 0.26], turn: [Math.PI / 2, 0, 0] }).add(block(0.03, 0.22, 0.12, 1, 0.7), "#5b616c", { at: [0, -0.08, 0.6], turn: [Math.PI, 0, 0], shine: 1 }).add(box(0.012, 0.03, 0.16), "#cdd5e0", { at: [0, -0.19, 0.6], shine: 1 }).build(),
  spoon: () => new Builder().add(cyl(0.015, 0.018, 0.75, 6), "#93693d", { at: [0, 0, 0.26], turn: [Math.PI / 2, 0, 0] }).add(ball(0.05, 7, 5), "#7a5531", { at: [0, 0, 0.63], size: [1, 0.5, 1.2] }).build(),
  tongs: () => new Builder().add(box(0.014, 0.03, 0.5), "#3c4048", { at: [0.012, 0, 0.2], turn: [0, 0.05, 0] }).add(box(0.014, 0.03, 0.5), "#3c4048", { at: [-0.012, 0, 0.2], turn: [0, -0.05, 0] }).build(),
  stick: () => new Builder().add(cyl(0.013, 0.02, 0.44, 5), "#6b4b2e", { turn: [Math.PI / 2, 0, 0] }).add(cyl(0.007, 0.011, 0.12, 4), "#6b4b2e", { at: [0.03, 0, 0.08], turn: [Math.PI / 2, 0.7, 0] }).build(),
  rod: () => new Builder().add(cyl(0.006, 0.018, 2.5, 5), "#93693d", { at: [0, 0, 1.05], turn: [Math.PI / 2, 0, 0] }).add(cyl(0.024, 0.024, 0.2, 6), "#4a2618", { at: [0, 0, -0.05], turn: [Math.PI / 2, 0, 0] }).build(),
};
