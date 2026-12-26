import * as THREE from "three";
import { folk, type Who } from "@/data/folk";
import type { Motes, Water } from "./air";
import { Beast, COATS, Hen } from "./beasts";
import { BENCH, BLOCK, POT } from "./huts";
import { clamp, cyl, Builder, ease, mesh, type Paints, turnTo } from "./kit";
import { DOCK, EDGE, type Land, PLACES, toPath, toWater, WATER, yard } from "./land";
import { type Figure, type Look, type Pose, sitting, stride, tools, villager } from "./people";
import type { Sound } from "./sound";

/** What everyone does all day, whether or not you're watching. */

export type Stage = {
  scene: THREE.Scene; land: Land; paint: Paints; motes: Motes; water: Water; sound: Sound;
  walker: THREE.Vector3; // the knight
  speed: number;
  time: number;
  dt: number;
};
/** How loud something is from where the knight stands. */
export const loud = (s: Stage, x: number, z: number, reach = 26) => clamp(1 - Math.hypot(x - s.walker.x, z - s.walker.z) / reach, 0, 1) ** 2;

const LOOKS: Record<Who, Look> = {
  aldric: { skin: "#a9704c", hair: "#2f2521", tunic: "#5d4a3c", under: "#a9704c", legs: "#3d3a3d", boots: "#33261d", apron: "#4c3020", beard: 0.35, bald: true, stout: 1.22, size: 1.04 },
  maren: { skin: "#d3a582", hair: "#a7a39b", tunic: "#54704f", under: "#d9cdb0", legs: "#54704f", boots: "#4a3524", apron: "#d9cdb0", robe: true, long: true, hat: "scarf", hatColor: "#a8563f", size: 0.94 },
  tobb: { skin: "#d09a72", hair: "#8a4b26", tunic: "#96382e", under: "#c9b48c", legs: "#4f4638", boots: "#3c2a1c", beard: 0.5, hat: "cap", hatColor: "#4d5a43", stout: 1.1, size: 1.03 },
  wren: { skin: "#dfae88", hair: "#9a5427", tunic: "#c99a3a", under: "#e6dcc4", legs: "#6d5a48", boots: "#5a3d28", tails: true, skirt: 0.42, size: 0.64 },
  osric: { skin: "#b98360", hair: "#d6d1c4", tunic: "#3f5d6d", under: "#8c9a94", legs: "#5b5646", boots: "#3b3228", beard: 0.7, hat: "straw", size: 0.98 },
  anselm: { skin: "#b5805a", hair: "#4a4038", tunic: "#6a5138", under: "#6a5138", legs: "#6a5138", boots: "#40301f", robe: true, hat: "hood", hatColor: "#3f2f21", sash: "#cbbd94" },
};

export class Person {
  readonly figure: Figure;
  readonly at = new THREE.Vector3();
  talking = false;
  speaking = false;
  facing: number;
  protected turned = 0;
  protected own = Math.random() * 9; // so nobody moves in step
  private missed = true; // you've been away
  private waving = 0;

  constructor(readonly id: Who, s: Stage, x: number, z: number, readonly home: number, private seated = false) {
    this.figure = villager(LOOKS[id], s.paint);
    this.at.set(x, s.land.height(x, z), z);
    this.facing = home;
    this.figure.root.position.copy(this.at);
    s.scene.add(this.figure.root);
  }
  get name() { return folk[this.id].name; }
  get headHeight() { return this.figure.head.getWorldPosition(new THREE.Vector3()).y; }

  /** Their work. Returns the pose and how sharply to move into it. */
  protected work(s: Stage): [Pose, number] { void s; return [{}, 8]; }
  protected idle(): Pose { return {}; }
  /** Raises a hand to you, or to get your attention. */
  wave() { this.waving = 1.9; }

  step(s: Stage) {
    const away = this.at.distanceTo(s.walker);
    this.figure.root.visible = away < 58;
    if (away > 44) return;
    const t = s.time + this.own;
    let pose: Pose;
    let rate = 7;
    const toward = Math.atan2(s.walker.x - this.at.x, s.walker.z - this.at.z);
    if (this.talking) {
      // Hands move while they're speaking, and settle while they wait for you
      const g = this.speaking ? 1 : 0;
      pose = { ...this.idle(), lean: Math.sin(t * 1.3) * 0.015, nod: 0.03 + Math.sin(t * 5.2) * 0.05 * g, cock: Math.sin(t * 0.8) * 0.06, twist: Math.sin(t * 1.9) * 0.05 * g };
      if (!this.seated) Object.assign(pose, { rx: -0.25 - g * (0.35 + Math.sin(t * 3.1) * 0.22), re: -0.7 - g * 0.5, rz: -0.12, lx: -0.12 - g * Math.max(0, Math.sin(t * 1.7)) * 0.4, le: -0.5, lz: 0.1 });
      if (!this.seated) this.facing += turnTo(this.facing, toward) * ease(6, s.dt);
    } else {
      [pose, rate] = this.work(s);
      if (!this.seated && this.id !== "wren") this.facing += turnTo(this.facing, this.home) * ease(4, s.dt);
    }
    if (away > 16) this.missed = true;
    else if (away < 7.5 && this.missed) { this.missed = false; if (this.id !== "anselm" && this.id !== "aldric") this.wave(); }
    this.waving -= s.dt;
    const greeting = this.waving > 0 && !this.talking;
    if (greeting) {
      const to = Math.sin(this.waving * 11) * 0.3;
      Object.assign(pose, { lx: -2.75, le: -0.35, lz: 0.42 + to, lw: 0 });
      if (this.id === "wren") Object.assign(pose, { rx: -2.75, re: -0.35, rz: -0.42 + to, lean: 0, drop: -0.05 * Math.abs(Math.sin(this.waving * 9)) });
      rate = Math.max(rate, 11);
    }
    // They look up when he comes close
    const seen = turnTo(this.facing + (pose.twist ?? 0), toward);
    const near = away < (this.talking ? 9 : greeting ? 12 : 4.6) && Math.abs(seen) < (this.talking ? 2.8 : 1.9);
    this.turned += ((near ? clamp(seen, -1.2, 1.2) : 0) - this.turned) * ease(5, s.dt);
    if (near) {
      if (this.seated) pose.twist = (pose.twist ?? 0) + this.turned * 0.35;
      pose.look = this.turned * (this.seated ? 0.7 : 1);
      if (!this.talking) pose.nod = (pose.nod ?? 0) * 0.35;
      if (this.id === "wren") pose.nod = -0.22;
      else if (this.seated) pose.nod = -0.16 + (pose.nod ?? 0) * 0.4;
    }
    pose.drop = (pose.drop ?? 0) + Math.sin(t * 1.7) * 0.004;
    this.figure.pose(pose, s.dt, rate);
    this.figure.root.rotation.y = this.facing;
    this.figure.root.position.copy(this.at);
  }

  protected hold(hand: THREE.Object3D, geo: THREE.BufferGeometry, paint: Paints) {
    const m = mesh(geo, paint.folk);
    hand.add(m);
    return m;
  }
}

class Smith extends Person {
  private beat = 0;
  private count = 0;
  constructor(s: Stage) {
    super("aldric", s, ...yard("smith", 4.1, 3.3), PLACES.smith.a);
    this.hold(this.figure.rHand, tools.hammer(), s.paint);
    const tongs = this.hold(this.figure.lHand, tools.tongs(), s.paint);
    const iron = mesh(new Builder().add(cyl(0.014, 0.018, 0.34, 5), "#ff9a3c", { at: [0, 0, 0.55], turn: [Math.PI / 2, 0, 0], top: "#ffd98a" }).build(), s.paint.glow, false, false);
    tongs.add(iron);
  }
  protected work(s: Stage): [Pose, number] {
    this.beat += s.dt;
    const left: Pose = { lx: -0.62, le: -0.62, lw: 1.1, lz: -0.24 };
    if (this.count >= 7) { // straightens up and wipes his brow
      if (this.beat > 3.4) { this.count = 0; this.beat = 0; }
      return [{ ...left, rx: -2.1, re: -1.75, rz: 0.35, nod: 0.12, lean: -0.05, tilt: Math.sin(this.beat * 4) * 0.02 }, 5];
    }
    const u = this.beat / 0.95;
    if (u >= 1) {
      this.beat = 0;
      this.count++;
      const [x, z] = yard("smith", 4.1, 4.1);
      const y = this.at.y + 0.95;
      s.sound.clink(loud(s, x, z, 34));
      for (let i = 0; i < 11; i++) s.motes.add({ x, y, z, vx: (Math.random() - 0.5) * 4, vy: 1 + Math.random() * 2.4, vz: (Math.random() - 0.5) * 4, size: 0.026, life: 0.35 + Math.random() * 0.4, color: Math.random() > 0.5 ? "#ffd27a" : "#ff8a2c", fall: 8 });
    }
    const up = u < 0.72;
    return [{ ...left, ...(up ? { rx: -1.9, re: -1.25, rw: 0.1, lean: 0.02 } : { rx: -0.42, re: -0.62, rw: 1.06, lean: 0.2 }), rz: 0.2, nod: 0.36 }, up ? 7 : 26];
  }
}

class Herbalist extends Person {
  constructor(s: Stage) {
    super("maren", s, ...yard("herbs", POT[0], POT[1] - 0.82), PLACES.herbs.a);
    this.hold(this.figure.rHand, tools.spoon(), s.paint);
  }
  protected work(s: Stage): [Pose, number] {
    const t = s.time * 1.9;
    const taste = (s.time + this.own) % 19 > 16.4; // now and then she tastes it
    const [x, z] = yard("herbs", ...POT);
    if (Math.random() < s.dt * 7) s.motes.add({ x: x + (Math.random() - 0.5) * 0.5, y: this.at.y + 0.95, z: z + (Math.random() - 0.5) * 0.5, vy: 0.5, size: 0.14, grow: 0.5, life: 2.4, color: "#cdd8c4", wander: 1.2, alpha: 0.42 });
    if (taste) return [{ rx: -1.25, re: -1.6, rw: 0.9, rz: 0.2, lx: -0.3, le: -1.3, lz: 0.35, nod: 0.05, cock: 0.12 }, 4];
    return [{ rx: -1.02 + Math.sin(t) * 0.13, re: -0.42, rw: 2.55 + Math.cos(t) * 0.12, rz: 0.16 + Math.cos(t) * 0.17, lx: -0.05, le: -1.15, lz: 0.5, lean: 0.12, nod: 0.38, twist: Math.sin(t) * 0.05 }, 9];
  }
}

/** A log on a block that splits in two and is replaced. */
export class Billet {
  private whole: THREE.Mesh;
  private halves: THREE.Mesh[];
  private split = -1;
  private throw = 1;
  readonly at: THREE.Vector3;
  constructor(s: Stage, place: "wood", x: number, z: number, private turn: number) {
    const [wx, wz] = yard(place, x, z);
    this.at = new THREE.Vector3(wx, s.land.soil(wx, wz) + 0.51, wz);
    this.whole = mesh(new Builder().add(cyl(0.13, 0.14, 0.42, 8), "#5d4229", { at: [0, 0.21, 0] }).add(cyl(0.115, 0.115, 0.425, 8), "#c39d68", { at: [0, 0.212, 0] }).build(), s.paint.still);
    const half = new Builder().add(cyl(0.13, 0.14, 0.42, 5), "#5d4229", { size: [0.55, 1, 1] }).add(cyl(0.11, 0.12, 0.424, 5), "#d0ab74", { at: [0.018, 0, 0], size: [0.55, 1, 1] }).build();
    this.halves = [0, 1].map(() => mesh(half, s.paint.still));
    s.scene.add(this.whole, ...this.halves);
    this.whole.position.copy(this.at);
    for (const h of this.halves) h.visible = false;
  }
  get ready() { return this.whole.visible; }
  nudge() { this.whole.rotation.z = 0.12; }
  /** A clean blow throws the halves further. */
  chop(s: Stage, clean = false) {
    this.split = 0;
    this.throw = clean ? 1.5 : 1;
    this.whole.visible = false;
    for (let i = 0; i < (clean ? 26 : 12); i++) s.motes.add({ x: this.at.x, y: this.at.y + 0.25, z: this.at.z, vx: (Math.random() - 0.5) * 3.4, vy: 1 + Math.random() * 2.4, vz: (Math.random() - 0.5) * 3.4, size: 0.045, life: 0.9, color: Math.random() > 0.5 ? "#d7b27a" : "#8a6338", fall: 9, floor: this.at.y - 0.48 });
  }
  step(dt: number) {
    this.whole.rotation.z *= Math.exp(-dt * 5);
    if (this.split < 0) return;
    const before = this.split;
    this.split += dt;
    if (before < 1.3 && this.split >= 1.3) this.whole.visible = true; // the next one's set down
    this.whole.position.y = this.at.y + Math.max(0, 1.55 - this.split) ** 2 * 5;
    const t = Math.min(this.split, 0.62);
    this.halves.forEach((h, i) => {
      const side = i ? 1 : -1;
      h.visible = this.split < 2.7;
      const out = side * (0.09 + t * 1.15 * this.throw);
      h.position.set(this.at.x + Math.cos(this.turn) * out, Math.max(this.at.y - 0.43, this.at.y + 0.2 + t * 1.4 - t * t * 5.6), this.at.z - Math.sin(this.turn) * out);
      h.rotation.set(0, this.turn + (i ? 0 : Math.PI), -Math.min(1.5, t * 3.4), "YXZ");
    });
    if (this.split > 2.9) { this.split = -1; this.whole.position.y = this.at.y; }
  }
}

class Woodcutter extends Person {
  private beat = 0;
  readonly billet: Billet;
  constructor(s: Stage) {
    super("tobb", s, ...yard("wood", BLOCK[0], BLOCK[1] - 0.98), PLACES.wood.a);
    this.hold(this.figure.rHand, tools.axe(), s.paint);
    this.billet = new Billet(s, "wood", ...BLOCK, PLACES.wood.a);
  }
  step(s: Stage) { super.step(s); this.billet.step(s.dt); }
  protected work(s: Stage): [Pose, number] {
    this.beat += s.dt;
    const b = this.beat;
    const wide: Pose = { Rx: -0.12, Lx: 0.1, Rz: -0.16, Lz: 0.16, drop: 0.03 };
    if (b < 1.5) return [{ ...wide, rx: -0.55, lx: -0.62, re: -0.35, le: -0.5, rz: 0.3, lz: -0.36, rw: 0.5, nod: 0.3 }, 5]; // sizes it up
    if (b < 2.45) return [{ ...wide, rx: -2.75, lx: -2.7, re: -0.5, le: -0.55, rz: 0.34, lz: -0.34, rw: 0.1, lean: -0.13, nod: -0.05 }, 5];
    if (b < 2.8) {
      if (this.billet.ready && b > 2.56) { this.billet.chop(s); s.sound.chop(loud(s, this.at.x, this.at.z, 32)); }
      return [{ ...wide, drop: 0.12, Rk: 0.3, Lk: 0.25, rx: -0.72, lx: -0.7, re: -0.08, le: -0.12, rz: 0.36, lz: -0.36, rw: 1.35, lean: 0.4, nod: 0.12 }, 24];
    }
    if (b < 4.2) return [{ ...wide, drop: 0.09, rx: -0.6, lx: -0.6, re: -0.1, le: -0.15, rz: 0.36, lz: -0.36, rw: 1.25, lean: 0.3, nod: 0.2 }, 4];
    if (b < 6) return [{ rx: 0.05, re: -0.3, rw: 0.9, lx: -1.9, le: -1.9, lz: -0.2, lean: -0.08, nod: -0.1, tilt: 0.05 }, 5]; // back of the hand across his forehead
    this.beat = this.billet.ready ? 0 : 5.9;
    return [wide, 5];
  }
}

class Reader extends Person {
  private page: THREE.Group;
  private flip = 0;
  constructor(s: Stage) {
    super("anselm", s, ...yard("books", BENCH[0] - 0.1, BENCH[1] + 0.03), PLACES.books.a, true);
    const book = new THREE.Group();
    const cover = new Builder();
    for (const x of [-1, 1]) cover.within([x * 0.085, 0, 0], [0, 0, x * 0.16], () => { cover.add(cyl(0.12, 0.12, 0.012, 4), "#6d2b26", { turn: [0, Math.PI / 4, 0], size: [1, 1, 1.3] }).add(cyl(0.108, 0.108, 0.024, 4), "#eadfc0", { at: [0, 0.014, 0], turn: [0, Math.PI / 4, 0], size: [1, 1, 1.3] }); });
    book.add(mesh(cover.build(), s.paint.folk));
    this.page = new THREE.Group();
    this.page.position.y = 0.03;
    this.page.add(mesh(new Builder().add(cyl(0.1, 0.1, 0.004, 4), "#f6eed6", { at: [0.075, 0, 0], turn: [0, Math.PI / 4, 0], size: [1, 1, 1.3] }).build(), s.paint.folk, false));
    book.add(this.page);
    book.position.set(0, 0.24, 0.36);
    book.rotation.x = 0.42;
    this.figure.hips.add(book);
  }
  protected idle(): Pose { return { ...sitting(0.32), rx: -0.62, re: -0.95, rz: 0.2, lx: -0.62, le: -0.95, lz: -0.2 }; }
  protected work(s: Stage): [Pose, number] {
    const t = (s.time + this.own) % 9;
    this.flip = t > 8.1 ? (t - 8.1) / 0.9 : 0;
    this.page.rotation.z = this.flip * Math.PI * 0.94;
    this.page.visible = this.flip > 0;
    const turning = t > 7.7;
    return [{ ...this.idle(), nod: 0.5, look: Math.sin(t * 1.4) * 0.1, lean: 0.08, ...(turning ? { rx: -0.8 - this.flip * 0.1, rz: 0.2 + Math.sin(this.flip * Math.PI) * 0.3, re: -1.1 } : {}) }, 6];
  }
}

/** A rod, its line and a float. */
export class Tackle {
  readonly rod: THREE.Mesh;
  private line: THREE.Line;
  private float: THREE.Mesh;
  under = 0; // the float is pulled down by this much
  readonly drag = { x: 0, z: 0 }; // or dragged about
  private tip = new THREE.Vector3();
  private bob = new THREE.Vector3();
  constructor(s: Stage, hand: THREE.Object3D, private x: number, private z: number) {
    this.rod = mesh(tools.rod(), s.paint.folk);
    hand.add(this.rod);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(10 * 3), 3));
    this.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xd9d4c4 }));
    this.line.frustumCulled = false;
    this.float = mesh(new Builder().add(cyl(0.01, 0.05, 0.08, 7), "#e9e2d0", { at: [0, -0.02, 0] }).add(cyl(0.05, 0.012, 0.08, 7), "#c5392c", { at: [0, 0.06, 0] }).build(), s.paint.folk, false);
    s.scene.add(this.line, this.float);
  }
  show(on: boolean) { this.rod.visible = this.line.visible = this.float.visible = on; }
  /** `out` goes from 0, the float at the rod's tip, to 1, resting on the water. */
  step(s: Stage, out = 1) {
    if (!this.rod.visible) return;
    this.rod.localToWorld(this.tip.set(0, 0, 2.28));
    const y = WATER + 0.03 + Math.sin(s.time * 1.7 + this.x) * 0.018 - this.under;
    this.bob.set(this.x + this.drag.x, y, this.z + this.drag.z).lerp(this.tip, 1 - out);
    this.bob.y += Math.sin(out * Math.PI) * 0.7 - (1 - out) * 0.5;
    this.float.position.copy(this.bob);
    this.float.rotation.z = Math.sin(s.time * 1.3) * 0.15;
    const p = this.line.geometry.getAttribute("position");
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      p.setXYZ(i, this.tip.x + (this.bob.x - this.tip.x) * t, this.tip.y + (this.bob.y - this.tip.y) * t - Math.sin(t * Math.PI) * 0.14 * out, this.tip.z + (this.bob.z - this.tip.z) * t);
    }
    p.needsUpdate = true;
  }
}

export const SPOT = { x: DOCK.x + DOCK.long / 2 - 0.16, z: DOCK.z - 0.46 }; // the empty place beside him
class Fisher extends Person {
  private tackle: Tackle;
  private nibble = 6;
  constructor(s: Stage) {
    super("osric", s, SPOT.x, DOCK.z + 0.36, DOCK.a, true);
    this.tackle = new Tackle(s, this.figure.rHand, 28.4, 18.4);
  }
  protected idle(): Pose { return { ...sitting(0.76, -1.5, 1.42 + Math.sin(this.own) * 0.1), rx: -0.55, re: -0.75, rw: 0.72, rz: 0.1, lx: -0.7, le: -0.65, lz: -0.3 }; }
  step(s: Stage) { super.step(s); if (this.figure.root.visible) this.tackle.step(s); }
  protected work(s: Stage): [Pose, number] {
    this.nibble -= s.dt;
    const tug = this.nibble < 0.5;
    this.tackle.under = tug ? 0.05 + Math.sin(s.time * 26) * 0.03 : 0;
    if (this.nibble < 0) { this.nibble = 9 + Math.random() * 14; s.water.ripple(28.4, 18.4, 0.7); s.sound.plop(loud(s, 28.4, 18.4, 14) * 0.6); }
    const p = this.idle();
    const swing = Math.sin(s.time * 0.9) * 0.14;
    return [{ ...p, Rk: 1.35 + swing, Lk: 1.35 - swing, rx: (p.rx ?? 0) - (tug ? 0.12 : 0), nod: 0.16, lean: 0.1, look: Math.sin(s.time * 0.23) * 0.35 }, 5];
  }
}

const COOP_YARD = yard("wood", -3.2, 7.2);

export class Bird {
  readonly hen: Hen;
  readonly at = new THREE.Vector3();
  held = false;
  private goal: [number, number];
  private rest = Math.random() * 3;
  private facing = Math.random() * 6;
  private phase = 0;
  private much = 0;
  private scare = 0;
  private flap = 0;
  constructor(s: Stage, private color: string, private home: [number, number], private range: number, readonly name: string) {
    this.hen = new Hen(color, s.paint);
    this.goal = home;
    this.at.set(home[0] + (Math.random() - 0.5) * range, 0, home[1] + (Math.random() - 0.5) * range);
    s.scene.add(this.hen.root);
  }
  scared = false; // by the knight, just now
  /** Loses a few feathers over it. */
  shed(s: Stage, n: number) { for (let i = 0; i < n; i++) s.motes.add({ x: this.at.x, y: this.at.y + 0.35, z: this.at.z, vx: (Math.random() - 0.5) * 1.6, vy: 0.7 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 1.6, size: 0.05, life: 2.2, color: this.color, wander: 3, drag: 1.6, fall: 0.7, floor: s.land.height(this.at.x, this.at.z) + 0.02 }); }
  move(home: [number, number], range: number) { this.home = home; this.range = range; this.goal = home; this.rest = 0; }
  /** `chaser` is anyone running at it, besides the knight. */
  step(s: Stage, chaser?: THREE.Vector3) {
    const far = Math.hypot(this.at.x - s.walker.x, this.at.z - s.walker.z);
    this.hen.root.visible = far < 45;
    if (far > 45) return;
    this.flap *= Math.exp(-s.dt * 2.5);
    if (this.held) {
      this.flap = Math.max(this.flap, Math.sin(s.time * 0.9) > 0.93 ? 1 : 0);
      this.hen.move(s.time * 3, 0.5, 0, this.flap, s.time);
      return;
    }
    for (const [who, near] of [[s.walker, s.speed > 3.6 ? 2.6 : 0.6], [chaser, 1.5]] as const) {
      if (!who) continue;
      const d = Math.hypot(this.at.x - who.x, this.at.z - who.z);
      if (d > near || this.scare > 0.4) continue;
      const a = Math.atan2(this.at.x - who.x, this.at.z - who.z) + (Math.random() - 0.5) * 1.4;
      this.goal = [this.at.x + Math.sin(a) * 2.4, this.at.z + Math.cos(a) * 2.4];
      const back = Math.hypot(this.goal[0] - this.home[0], this.goal[1] - this.home[1]);
      if (back > this.range) this.goal = [this.home[0] + (Math.random() - 0.5) * this.range, this.home[1] + (Math.random() - 0.5) * this.range];
      this.scare = 1;
      this.flap = 1;
      s.sound.cluck(loud(s, this.at.x, this.at.z, 16));
      if (who === s.walker) this.scared = true;
      this.shed(s, 3);
    }
    this.scare = Math.max(0, this.scare - s.dt * 0.8);
    const dx = this.goal[0] - this.at.x;
    const dz = this.goal[1] - this.at.z;
    const left = Math.hypot(dx, dz);
    const go = left > 0.12 && (this.rest <= 0 || this.scare > 0);
    if (go) {
      const v = this.scare > 0 ? 2.7 : 0.55;
      this.facing += turnTo(this.facing, Math.atan2(dx, dz)) * ease(9, s.dt);
      this.at.x += (dx / left) * Math.min(left, v * s.dt);
      this.at.z += (dz / left) * Math.min(left, v * s.dt);
      this.phase += s.dt * (this.scare > 0 ? 26 : 9);
    } else {
      this.rest -= s.dt;
      if (left <= 0.12 && this.rest <= 0) {
        this.rest = 1.5 + Math.random() * 4;
        this.goal = [this.home[0] + (Math.random() - 0.5) * 2 * this.range * 0.7, this.home[1] + (Math.random() - 0.5) * 2 * this.range * 0.7];
      }
    }
    this.much += ((go ? 1 : 0) - this.much) * ease(12, s.dt);
    this.at.y = s.land.height(this.at.x, this.at.z);
    const peck = go ? 0 : Math.max(0, Math.sin(s.time * 5 + this.facing * 9)) * (Math.sin(s.time * 0.8 + this.facing * 5) > 0 ? 1 : 0);
    this.hen.move(this.phase, this.much, peck, this.flap, s.time);
    this.hen.root.position.copy(this.at);
    this.hen.root.rotation.y = this.facing;
  }
}

class Child extends Person {
  private quarry = 0;
  private pause = 2;
  private phase = 0;
  private pace = 0;
  constructor(s: Stage, readonly hens: Bird[]) { super("wren", s, ...COOP_YARD, 0); }
  step(s: Stage) { super.step(s); for (const h of this.hens) h.step(s, this.talking ? undefined : this.at); }
  protected work(s: Stage): [Pose, number] {
    this.pause -= s.dt;
    const hen = this.hens[this.quarry % this.hens.length];
    const dx = hen.at.x - this.at.x;
    const dz = hen.at.z - this.at.z;
    const d = Math.hypot(dx, dz);
    const chase = this.pause <= 0 && !hen.held && s.walker.distanceTo(this.at) > 3;
    if (chase) {
      this.facing += turnTo(this.facing, Math.atan2(dx, dz)) * ease(7, s.dt);
      const v = 2.1;
      this.at.x += Math.sin(this.facing) * v * s.dt;
      this.at.z += Math.cos(this.facing) * v * s.dt;
      const out = Math.hypot(this.at.x - COOP_YARD[0], this.at.z - COOP_YARD[1]);
      if (out > 2.6) { this.at.x = COOP_YARD[0] + ((this.at.x - COOP_YARD[0]) / out) * 2.6; this.at.z = COOP_YARD[1] + ((this.at.z - COOP_YARD[1]) / out) * 2.6; }
      if (d < 0.75 || out > 2.55) { this.pause = 1.6 + Math.random() * 2.6; this.quarry++; }
    } else if (s.walker.distanceTo(this.at) < 3.4) this.facing += turnTo(this.facing, Math.atan2(s.walker.x - this.at.x, s.walker.z - this.at.z)) * ease(5, s.dt);
    this.pace += ((chase ? 1 : 0) - this.pace) * ease(10, s.dt);
    this.phase += s.dt * 8.6 * this.pace; // her feet land where they should at 2.1 a second
    this.at.y = s.land.height(this.at.x, this.at.z);
    if (this.pace > 0.3) return [{ ...stride(this.phase, 0.8, this.pace), rx: -1.5 + Math.sin(this.phase) * 0.2, lx: -1.5 - Math.sin(this.phase) * 0.2, re: -0.3, le: -0.3 }, 18];
    // Catches her breath, hands on knees, bouncing with it
    const b = Math.sin(s.time * 7) * 0.03;
    return [s.walker.distanceTo(this.at) < 3.4 ? { rz: -0.1, lz: 0.1, drop: Math.abs(b) } : { lean: 0.5 + b, rx: -0.75, lx: -0.75, re: -0.1, le: -0.1, Rx: -0.35, Lx: -0.35, Rk: 0.4, Lk: 0.4, drop: 0.07, nod: -0.4 }, 8];
  }
}

export type Folks = { people: Record<Who, Person>; hens: Bird[]; duchess: Bird };
export function gather(s: Stage, lost: [number, number], home: boolean): Folks {
  const duchess = new Bird(s, "#7a4a26", home ? COOP_YARD : lost, home ? 2.2 : 1.6, "Duchess");
  const hens = [new Bird(s, "#e6dccb", COOP_YARD, 2.2, "Gerald"), new Bird(s, "#3b3532", COOP_YARD, 2.2, "Pepper"), new Bird(s, "#d9b98a", COOP_YARD, 2.2, "Biscuit")];
  return {
    people: { aldric: new Smith(s), maren: new Herbalist(s), tobb: new Woodcutter(s), wren: new Child(s, hens), osric: new Fisher(s), anselm: new Reader(s) },
    hens: [duchess, ...hens], duchess,
  };
}
export const HEN_HOME = COOP_YARD;

/** Bracken. He keeps the fire company until someone is kind to him. */
export class Dog {
  readonly beast: Beast;
  readonly at = new THREE.Vector3(-1.5, 0, -1.75);
  friend = false;
  private facing = 0.5;
  private phase = 0;
  private much = 0;
  private lie = 1;
  private happy = 0;
  private bored = 0;
  private errand: { x: number; z: number; carrying: boolean; wait: number } | null = null;
  private mouthful: THREE.Mesh;
  onReturn: () => void = () => {};
  constructor(s: Stage) {
    this.beast = new Beast(COATS.dog, s.paint);
    s.scene.add(this.beast.root);
    this.mouthful = mesh(tools.stick(), s.paint.folk);
    this.mouthful.position.set(0, 0.095, 0.27);
    this.mouthful.rotation.y = Math.PI / 2;
    this.mouthful.visible = false;
    this.beast.neck.add(this.mouthful);
  }
  get busy() { return !!this.errand; }
  get carrying() { return !!this.errand?.carrying; }
  /** Off after a stick that will land at x, z in `wait` seconds. */
  fetch(x: number, z: number, wait: number) { this.errand = { x, z, carrying: false, wait }; this.happy = 0; }
  pet(s: Stage) { this.happy = 4; this.friend = true; s.sound.bark(); }
  step(s: Stage, seated: THREE.Vector3 | null, behind: number) {
    this.happy -= s.dt;
    let gx = this.at.x;
    let gz = this.at.z;
    let stop = 0.2;
    const job = this.errand;
    if (job) {
      job.wait -= s.dt;
      if (!job.carrying) {
        gx = job.x; gz = job.z; stop = 0.35;
        if (job.wait < 0 && Math.hypot(gx - this.at.x, gz - this.at.z) < 0.5) { job.carrying = this.mouthful.visible = true; s.sound.pick(); }
      } else {
        gx = s.walker.x; gz = s.walker.z; stop = 1.1;
        if (Math.hypot(gx - this.at.x, gz - this.at.z) < 1.35) { this.errand = null; this.mouthful.visible = false; this.happy = 2.5; s.sound.bark(); this.onReturn(); }
      }
    } else if (this.friend && seated) { gx = seated.x; gz = seated.z; }
    else if (this.friend) { gx = s.walker.x - Math.sin(behind) * 1.1 + Math.cos(behind) * 0.9; gz = s.walker.z - Math.cos(behind) * 1.1 - Math.sin(behind) * 0.9; stop = this.much > 0.2 ? 0.3 : 1.1; }
    const dx = gx - this.at.x;
    const dz = gz - this.at.z;
    const d = Math.hypot(dx, dz);
    if (d > 32 && !job) { this.at.x = s.walker.x - Math.sin(behind) * 7; this.at.z = s.walker.z - Math.cos(behind) * 7; } // caught up while nobody was looking
    const go = d > stop && (this.happy < 3 || !!job);
    const v = go ? clamp(d * 1.7, 0.9, 6.6) : 0;
    if (go) {
      this.facing += turnTo(this.facing, Math.atan2(dx, dz)) * ease(8, s.dt);
      this.at.x += (dx / d) * Math.min(d, v * s.dt);
      this.at.z += (dz / d) * Math.min(d, v * s.dt);
      this.bored = 0;
    } else {
      this.bored += s.dt;
      const toward = seated ? Math.atan2(-this.at.x, -this.at.z) : Math.atan2(s.walker.x - this.at.x, s.walker.z - this.at.z);
      if (this.friend && !job) this.facing += turnTo(this.facing, toward) * ease(3, s.dt);
    }
    const down = !go && !job && this.happy < 0 && (!this.friend || (seated && this.bored > 1) || this.bored > 9) ? 1 : 0;
    this.lie += (down - this.lie) * ease(down ? 2.5 : 7, s.dt);
    this.much += (clamp(v / 3, 0, 1) - this.much) * ease(8, s.dt);
    this.phase += s.dt * (5 + v * 2.6) * (go ? 1 : 0);
    const wag = Math.sin(s.time * (this.happy > 0 ? 24 : 11)) * (this.happy > 0 ? 0.9 : this.friend ? 0.35 : 0.06);
    this.beast.move(this.phase, this.much, this.lie * 0.75 - (this.happy > 0 ? 0.25 : 0) + Math.sin(s.time * 1.3) * 0.03, wag, this.lie);
    this.at.y += (Math.max(s.land.height(this.at.x, this.at.z), WATER - 0.28) - this.at.y) * ease(16, s.dt);
    this.beast.root.position.copy(this.at);
    this.beast.root.rotation.y = this.facing;
  }
}

/** Deer graze at the edge of things, and are gone if you hurry. */
export class Deer {
  private beast: Beast;
  private at = new THREE.Vector3();
  private goal = new THREE.Vector3();
  private facing = Math.random() * 6;
  private phase = 0;
  private much = 0;
  private run = 0;
  private nod = 1.5;
  private wait = Math.random() * 6;
  constructor(s: Stage, private home: [number, number], stag: boolean) {
    this.beast = new Beast(stag ? COATS.stag : COATS.doe, s.paint);
    this.at.set(home[0], 0, home[1]);
    this.goal.copy(this.at);
    s.scene.add(this.beast.root);
  }
  private wander(near: THREE.Vector3, reach: number, flee?: THREE.Vector3) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.28;
      const x = near.x + Math.cos(a) * reach;
      const z = near.z + Math.sin(a) * reach;
      if (Math.hypot(x, z) > EDGE + 6 || toWater(x, z) < 2 || toPath(x, z) < 3) continue;
      if (flee && Math.hypot(x - flee.x, z - flee.z) < near.distanceTo(flee) + reach * 0.5) continue;
      this.goal.set(x, 0, z);
      return;
    }
  }
  step(s: Stage) {
    const d = this.at.distanceTo(s.walker);
    this.beast.root.visible = d < 60;
    if (d > 60) return;
    if (d < (s.speed > 3.6 ? 13 : 6.5) && this.run <= 0) { this.run = 3.4; this.wander(this.at, 17, s.walker); }
    this.run -= s.dt;
    this.wait -= s.dt;
    if (this.wait < 0 && this.run < 0) { this.wait = 6 + Math.random() * 9; this.wander(new THREE.Vector3(this.home[0], 0, this.home[1]), 2 + Math.random() * 4); }
    const dx = this.goal.x - this.at.x;
    const dz = this.goal.z - this.at.z;
    const left = Math.hypot(dx, dz);
    const v = left < 0.3 ? 0 : this.run > 0 ? 7.2 : 0.8;
    if (v) {
      this.facing += turnTo(this.facing, Math.atan2(dx, dz)) * ease(this.run > 0 ? 9 : 3, s.dt);
      this.at.x += Math.sin(this.facing) * v * s.dt;
      this.at.z += Math.cos(this.facing) * v * s.dt;
    }
    this.much += ((v > 3 ? 1.15 : v ? 0.42 : 0) - this.much) * ease(7, s.dt);
    this.phase += s.dt * (v > 3 ? 12 : 4.6) * (v ? 1 : 0);
    const alert = d < 15; // lifts its head and watches
    this.nod += ((v > 3 ? 0.35 : v || alert ? 0.05 : 1.7) - this.nod) * ease(3, s.dt);
    this.at.y = s.land.soil(this.at.x, this.at.z) + (v > 3 ? Math.abs(Math.sin(this.phase * 0.5)) * 0.28 : 0);
    this.beast.move(this.phase, this.much, this.nod, Math.sin(s.time * 7) * (Math.sin(s.time * 0.7 + this.facing) > 0.6 ? 0.5 : 0));
    this.beast.root.position.copy(this.at);
    this.beast.root.rotation.y = this.facing;
  }
}

/** Birds over the trees, and butterflies over the flowers. Each is two wings. */
export class Wings {
  private all: { g: THREE.Group; w: THREE.Mesh[]; at: number }[] = [];
  private flight = 99;
  private from = new THREE.Vector3();
  private course = 0;
  private next = 18;
  private flies: { g: THREE.Group; w: THREE.Mesh[]; x: number; z: number; at: number }[] = [];
  constructor(scene: THREE.Scene, private land: Land) {
    const make = (span: number, deep: number, color: string) => {
      const g = new THREE.Group();
      const paint = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      const w = [-1, 1].map((s) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, deep / 2, 0, 0, -deep / 2, s * span, 0, -deep * 0.25], 3));
        const m = new THREE.Mesh(geo, paint);
        g.add(m);
        return m;
      });
      g.visible = false;
      scene.add(g);
      return { g, w };
    };
    for (let i = 0; i < 11; i++) this.all.push({ ...make(0.42, 0.24, "#1d2028"), at: i });
    const spots: [number, number][] = [[6, 8], [-6, -5], [-13, 9], [13, -24], [-16, 14], [8, -5], [12, 24]];
    spots.forEach(([x, z], i) => this.flies.push({ ...make(0.075, 0.1, ["#e8c65a", "#dfe6f2", "#d9784a"][i % 3]), x, z, at: i * 3 }));
  }
  startle(from: THREE.Vector3) { this.from.copy(from); this.flight = 0; this.course = Math.random() * 6.28; this.next = 40; }
  step(time: number, dt: number, night: number, walker: THREE.Vector3) {
    this.next -= dt;
    if (this.next < 0 && night < 0.4 && this.flight > 14) {
      this.course = Math.random() * 6.28;
      this.from.set(walker.x - Math.sin(this.course) * 60, 16, walker.z - Math.cos(this.course) * 60);
      this.flight = 1.5;
      this.next = 30 + Math.random() * 30;
    }
    this.flight += dt;
    for (const { g, w, at } of this.all) {
      g.visible = this.flight < 15;
      if (!g.visible) continue;
      const t = Math.max(0, this.flight - at * 0.06);
      const row = ((at % 2 ? 1 : -1) * Math.ceil(at / 2));
      const side = row * 1.1 + Math.sin(time * 1.1 + at) * 0.5;
      const along = t * 8.5 - Math.abs(row) * 0.9;
      g.position.set(this.from.x + Math.sin(this.course) * along + Math.cos(this.course) * side, this.from.y + Math.min(9, t * 3) + Math.sin(time * 1.7 + at) * 0.3, this.from.z + Math.cos(this.course) * along - Math.sin(this.course) * side);
      g.rotation.y = this.course;
      const beat = Math.sin(time * 13 + at * 2) * (Math.sin(time * 0.9 + at) > -0.5 || t < 4 ? 0.75 : 0.15);
      w[0].rotation.z = -beat;
      w[1].rotation.z = beat;
    }
    for (const { g, w, x, z, at } of this.flies) {
      g.visible = night < 0.3;
      if (!g.visible) continue;
      const t = time * 0.5 + at;
      const px = x + Math.sin(t) * 1.9 + Math.sin(t * 2.7) * 0.6;
      const pz = z + Math.cos(t * 0.8) * 1.9 + Math.cos(t * 3.1) * 0.5;
      g.position.set(px, this.land.soil(px, pz) + 0.65 + Math.sin(t * 5) * 0.18, pz);
      g.rotation.y = t * 1.4;
      const beat = 0.25 + Math.abs(Math.sin(time * 11 + at)) * 1.05;
      w[0].rotation.z = -beat;
      w[1].rotation.z = beat;
    }
  }
}
