import * as THREE from "three";
import { mushroom } from "./flora";
import { ball, box, Builder, cyl, mesh, type Paints, ring } from "./kit";
import { type Knight, tools } from "./people";

/** Small things that pass through the knight's hand, and what comes out of the pond. */

const fish = (long: number, side: string, back: string) => new Builder()
  .add(ball(0.09, 8, 6), side, { size: [0.55 * long, 0.8 * long, 2 * long], top: back, shine: 1 })
  .add(box(0.02, 0.13 * long, 0.08 * long), back, { at: [0, 0, -0.2 * long] })
  .add(box(0.015, 0.06 * long, 0.1 * long), back, { at: [0, 0.075 * long, -0.04 * long] });
const band = () => new Builder().add(ring(0.045, 0.012, 12, 5), "#dfe6ef", { shine: 1.5 }).add(box(0.03, 0.02, 0.02), "#b9d6b0", { at: [0, 0.05, 0], shine: 1 });
const boot = () => new Builder().add(cyl(0.075, 0.065, 0.2, 8), "#4a3524", { at: [0, 0.1, 0] }).add(box(0.1, 0.07, 0.22), "#3c2a1c", { at: [0, 0, 0.05] });

/** A fish, a ring, a boot, and Bishop. */
export const prizes = (paint: Paints) => [fish(1, "#8fa3a0", "#5f7a6d"), band(), boot(), fish(2.1, "#8d9a6c", "#4c5a38")].map((b) => { const m = mesh(b.build(), paint.folk); m.visible = false; return m; });

const makes = {
  cup: () => new Builder().add(cyl(0.05, 0.04, 0.11, 9), "#7a5531").add(cyl(0.052, 0.052, 0.014, 9), "#3a3836", { at: [0, 0.03, 0] }).add(cyl(0.042, 0.042, 0.006, 9), "#6f97a8", { at: [0, 0.053, 0] }).build(),
  bowl: () => new Builder().add(cyl(0.11, 0.06, 0.075, 11), "#8a6338").add(cyl(0.098, 0.098, 0.008, 11), "#b86a34", { at: [0, 0.036, 0] }).add(ball(0.022, 5, 4), "#b8302a", { at: [0.03, 0.042, 0.02], size: [1, 0.5, 1] }).add(ball(0.018, 5, 4), "#6f8a44", { at: [-0.035, 0.042, -0.01], size: [1, 0.5, 1] }).build(),
  cap: () => mushroom("#b8302a").scale(1.15, 1.15, 1.15).translate(0, -0.02, 0) as THREE.BufferGeometry,
  log: () => new Builder().add(cyl(0.07, 0.07, 0.7, 7), "#5d4229", { turn: [0, 0, Math.PI / 2] }).add(cyl(0.06, 0.06, 0.705, 7), "#c39d68", { turn: [0, 0, Math.PI / 2] }).build(),
  taper: () => new Builder().add(cyl(0.01, 0.013, 0.36, 5), "#e9dfc4", { at: [0, 0.1, 0.12], turn: [0.9, 0, 0] }).add(ball(0.026, 6, 5), "#ffce6a", { at: [0, 0.225, 0.275], size: [0.8, 1.5, 0.8], shine: 1.5 }).build(),
  ring: () => band().build(),
  boot: () => boot().build(),
  stick: () => tools.stick(),
  stone: () => new Builder().add(cyl(0.06, 0.06, 0.025, 7), "#a09a8a").build(),
};
export type Prop = keyof typeof makes;

export class Props {
  private all = new Map<Prop, THREE.Mesh>();
  held: Prop | null = null;
  readonly at = new THREE.Vector3(); // where the hand is
  /** How far what he's holding is tipped toward him, through whatever he's doing. */
  tip: ((t: number) => number) | null = null;
  private flying: { m: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; long: number; high: number; done: () => void }[] = [];
  private fading: { m: THREE.Mesh; left: number }[] = [];

  constructor(scene: THREE.Scene, paint: Paints) {
    for (const k of Object.keys(makes) as Prop[]) {
      const m = mesh(makes[k](), paint.folk);
      m.visible = false;
      m.rotation.order = "YXZ";
      scene.add(m);
      this.all.set(k, m);
    }
  }
  hold(k: Prop | null) {
    if (this.held) this.hide(this.held);
    this.held = k;
    if (k) { this.hide(k); this.all.get(k)!.visible = true; }
    else this.tip = null;
  }
  hide(k: Prop) {
    const m = this.all.get(k)!;
    m.visible = false;
    m.scale.setScalar(1);
    this.flying = this.flying.filter((f) => f.m !== m);
    this.fading = this.fading.filter((f) => f.m !== m);
  }
  /** Out of his hand and through the air. It lies where it lands, for `rest` seconds if that's given. */
  toss(k: Prop, to: THREE.Vector3, long: number, high: number, done: () => void, rest?: number) {
    this.hold(null);
    const m = this.all.get(k)!;
    m.visible = true;
    this.flying.push({ m, from: this.at.clone(), to, t: 0, long, high, done: () => { if (rest) this.fading.push({ m, left: rest }); done(); } });
  }
  step(knight: Knight, facing: number, t: number, dt: number) {
    knight.rHand.updateWorldMatrix(true, false);
    knight.rHand.localToWorld(this.at.set(0, -0.07, 0.055));
    if (this.held) {
      const m = this.all.get(this.held)!;
      m.position.copy(this.at);
      m.rotation.set(this.tip?.(t) ?? 0, facing, 0);
    }
    for (const f of [...this.flying]) {
      f.t = Math.min(f.long, f.t + dt);
      const k = f.t / f.long;
      f.m.position.lerpVectors(f.from, f.to, k);
      f.m.position.y += Math.sin(k * Math.PI) * f.high;
      f.m.rotation.set(k * 9.6, facing + k * 2, 0);
      if (k === 1) { this.flying.splice(this.flying.indexOf(f), 1); f.m.rotation.x = 0; f.done(); }
    }
    for (const f of [...this.fading]) {
      f.left -= dt;
      f.m.scale.setScalar(Math.min(1, Math.max(0.01, f.left)));
      if (f.left <= 0) { f.m.visible = false; f.m.scale.setScalar(1); this.fading.splice(this.fading.indexOf(f), 1); }
    }
  }
}
