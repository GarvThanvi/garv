import * as THREE from "three";
import { ball, block, box, Builder, cyl, gem, mesh, type Paints, type Spot } from "./kit";

/** The dog, the deer, the hens and the cat. */

const joint = (parent: THREE.Object3D, at: Spot) => {
  const g = new THREE.Group();
  g.position.set(...at);
  parent.add(g);
  return g;
};
const put = (parent: THREE.Object3D, paint: Paints, make: (b: Builder) => void) => {
  const b = new Builder();
  make(b);
  parent.add(mesh(b.build(), paint.folk));
};

type Coat = { fur: string; pale: string; dark: string; long: number; leg: number; girth: number; neck: number; snout: number; deer?: boolean; antlers?: boolean };
export const COATS = {
  dog: { fur: "#8a5f38", pale: "#d8c4a0", dark: "#4a3322", long: 0.52, leg: 0.3, girth: 0.135, neck: 0.14, snout: 0.13 },
  doe: { fur: "#8c6644", pale: "#d9c7a8", dark: "#4d3827", long: 0.86, leg: 0.68, girth: 0.21, neck: 0.42, snout: 0.15, deer: true },
  stag: { fur: "#7d5839", pale: "#cdb996", dark: "#45311f", long: 0.98, leg: 0.74, girth: 0.24, neck: 0.46, snout: 0.16, deer: true, antlers: true },
} satisfies Record<string, Coat>;

export class Beast {
  readonly root = new THREE.Group();
  readonly body: THREE.Group;
  readonly neck: THREE.Group;
  readonly tail: THREE.Group;
  readonly legs: THREE.Group[] = [];
  private high: number;

  constructor(o: Coat, paint: Paints) {
    this.high = o.leg + o.girth * 0.75;
    this.body = joint(this.root, [0, this.high, 0]);
    put(this.body, paint, (b) => {
      b.add(ball(o.girth, 10, 7), o.fur, { at: [0, 0.01, o.long * 0.24], size: [0.92, 1.08, 1.35], soft: true });
      b.add(ball(o.girth, 10, 7), o.fur, { at: [0, 0.015, -o.long * 0.26], size: [0.94, 1.02, 1.3], soft: true });
      b.add(cyl(o.girth * 0.88, o.girth * 0.9, o.long * 0.6, 10), o.fur, { turn: [Math.PI / 2, 0, 0], soft: true });
      b.add(ball(o.girth * 0.7, 8, 6), o.pale, { at: [0, -o.girth * 0.42, 0], size: [0.9, 0.8, 2.1], soft: true });
      if (o.deer) for (let i = 0; i < 12; i++) b.add(gem(0.02), o.pale, { at: [(i % 2 ? 1 : -1) * o.girth * 0.76, 0.1 - (i % 3) * 0.05, -0.36 + i * 0.055] });
    });
    this.neck = joint(this.body, [0, o.girth * 0.5, o.long * 0.42]);
    const up = o.neck;
    put(this.neck, paint, (b) => {
      b.add(cyl(o.girth * 0.42, o.girth * 0.66, up * 1.15, 8), o.fur, { at: [0, up * 0.42, up * 0.22], turn: [0.45, 0, 0], soft: true });
      const s = o.deer ? 1.1 : 1;
      b.within([0, up * 0.95, up * 0.48], [0, 0, 0], () => {
        b.add(ball(0.09 * s, 9, 7), o.fur, { size: [0.92, 0.95, 1.1], soft: true });
        b.add(block(0.085 * s, o.snout + 0.05, 0.075 * s, 0.75), o.deer ? o.fur : o.pale, { at: [0, -0.022, 0.07 + o.snout / 2], turn: [Math.PI / 2 + 0.1, 0, 0] });
        b.add(box(0.04, 0.032, 0.03), "#1c1614", { at: [0, -0.012, 0.095 + o.snout] });
        for (const x of [-1, 1]) {
          b.add(box(0.02, 0.026, 0.02), "#14100e", { at: [x * 0.066 * s, 0.028, 0.062] });
          if (o.deer) b.add(block(0.055, 0.15, 0.03, 0.3), o.fur, { at: [x * 0.12, 0.08, -0.03], turn: [0, 0, x * -1.05] });
          else b.add(block(0.065, 0.11, 0.03, 0.7), o.dark, { at: [x * 0.085, 0.022, -0.005], turn: [Math.PI, 0, x * 0.25] });
        }
        if (o.antlers) for (const x of [-1, 1]) {
          b.add(cyl(0.012, 0.02, 0.34, 5), "#c9b48c", { at: [x * 0.12, 0.23, -0.06], turn: [-0.3, 0, x * -0.5] }).add(cyl(0.008, 0.014, 0.26, 5), "#c9b48c", { at: [x * 0.24, 0.46, -0.06], turn: [0.2, 0, x * -0.15] });
          for (let i = 0; i < 2; i++) b.add(cyl(0.006, 0.011, 0.16, 4), "#c9b48c", { at: [x * (0.13 + i * 0.07), 0.24 + i * 0.13, 0], turn: [0.95, 0, x * -0.2] });
        }
      });
      if (!o.deer) b.add(cyl(o.girth * 0.58, o.girth * 0.6, 0.035, 9), "#a2302b", { at: [0, up * 0.3, up * 0.16], turn: [0.45, 0, 0] });
    });
    this.tail = joint(this.body, [0, o.girth * 0.5, -o.long * 0.5]);
    put(this.tail, paint, (b) => {
      if (o.deer) b.add(ball(0.05, 6, 5), o.pale, { at: [0, -0.02, -0.03], size: [0.9, 1.5, 0.6] });
      else b.add(cyl(0.012, 0.034, 0.26, 6), o.fur, { at: [0, 0.09, -0.07], turn: [-0.65, 0, 0] }).add(ball(0.022, 5, 4), o.pale, { at: [0, 0.2, -0.15] });
    });
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const leg = joint(this.body, [x * o.girth * 0.52, -o.girth * 0.25, z * o.long * 0.34]);
      const thin = o.deer ? 0.022 : 0.026;
      put(leg, paint, (b) => b.add(cyl(thin * 1.9, thin, o.leg * 0.95, 7), o.fur, { at: [0, -o.leg * 0.47, 0], soft: true }).add(block(thin * 2.5, 0.05, thin * 3.2, 0.85), o.deer ? o.dark : o.pale, { at: [0, -o.leg - 0.025 + 0.02, 0.012] }));
      this.legs.push(leg);
    }
  }

  /** `nod` lowers the head: 0 is up, about 1.6 is grazing. `down` lies it on the ground. */
  move(phase: number, much: number, nod: number, wag: number, down = 0) {
    const s = Math.sin(phase) * much;
    const c = Math.sin(phase + Math.PI * 0.75) * much;
    [s, -s, -c, c].forEach((a, i) => { this.legs[i].rotation.x = a * 0.75 - (i < 2 ? 1.45 : -1.45) * down; });
    this.body.position.y = this.high * (1 - down * 0.62) + Math.abs(Math.sin(phase)) * 0.05 * much;
    this.body.rotation.x = Math.sin(phase * 2) * 0.035 * much;
    this.neck.rotation.x = nod;
    this.tail.rotation.y = wag;
  }
}

export class Hen {
  readonly root = new THREE.Group();
  readonly head: THREE.Group;
  readonly body: THREE.Group;
  private legs: THREE.Group[] = [];
  private wings: THREE.Group[] = [];

  constructor(color: string, paint: Paints) {
    this.body = joint(this.root, [0, 0.21, 0]);
    put(this.body, paint, (b) => {
      b.add(ball(0.12, 9, 7), color, { size: [0.88, 0.95, 1.2], soft: true });
      b.add(ball(0.08, 7, 5), color, { at: [0, 0.075, 0.085], size: [0.9, 1.3, 0.9], soft: true });
      for (let i = 0; i < 3; i++) b.add(block(0.035, 0.17, 0.045, 0.5), i % 2 ? "#4a3322" : color, { at: [(i - 1) * 0.035, 0.1, -0.15], turn: [-0.55, 0, (i - 1) * -0.2] });
    });
    this.head = joint(this.body, [0, 0.17, 0.11]);
    put(this.head, paint, (b) => {
      b.add(ball(0.05, 7, 6), color, { at: [0, 0.04, 0], soft: true }).add(cyl(0, 0.018, 0.05, 4), "#e0a23a", { at: [0, 0.035, 0.065], turn: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 3; i++) b.add(box(0.012, 0.03, 0.02), "#b92f28", { at: [0, 0.095 - Math.abs(i - 1) * 0.008, 0.02 - i * 0.022] });
      b.add(box(0.016, 0.035, 0.012), "#b92f28", { at: [0, 0, 0.045] });
      for (const x of [-1, 1]) b.add(box(0.008, 0.013, 0.013), "#14100e", { at: [x * 0.045, 0.05, 0.018] });
    });
    for (const x of [-1, 1]) {
      const leg = joint(this.body, [x * 0.045, -0.09, 0]);
      put(leg, paint, (b) => b.add(cyl(0.01, 0.01, 0.12, 4), "#d8922e", { at: [0, -0.06, 0] }).add(box(0.05, 0.01, 0.07), "#d8922e", { at: [0, -0.115, 0.02] }));
      this.legs.push(leg);
      const wing = joint(this.body, [x * 0.095, 0.05, 0.02]);
      put(wing, paint, (b) => b.add(ball(0.085, 7, 5), color, { at: [x * 0.01, -0.03, -0.03], size: [0.25, 0.8, 1.2], top: "#5b3d25" }));
      this.wings.push(wing);
    }
  }

  move(phase: number, much: number, peck: number, flap: number, time: number) {
    this.legs[0].rotation.x = Math.sin(phase) * 0.8 * much;
    this.legs[1].rotation.x = -Math.sin(phase) * 0.8 * much;
    this.head.position.z = 0.11 + Math.max(0, Math.sin(phase * 2)) * 0.035 * much;
    this.body.rotation.x = peck * 0.85;
    this.head.rotation.x = peck * 0.6;
    this.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * flap * (0.9 + Math.sin(time * 34) * 0.7); });
  }
}

/** The cat never gets up. */
export function cat(paint: Paints) {
  const root = new THREE.Group();
  const fur = "#2a2826";
  put(root, paint, (b) => {
    b.add(ball(0.13, 10, 7), fur, { at: [0, 0.085, 0], size: [1.45, 0.72, 0.95], soft: true });
    for (const x of [0.02, 0.09]) b.add(box(0.035, 0.03, 0.11), fur, { at: [0.1 + x, 0.02, 0.1] });
  });
  const head = joint(root, [0.17, 0.13, 0.05]);
  put(head, paint, (b) => {
    b.add(ball(0.068, 9, 7), fur, { size: [1.08, 0.92, 0.95], soft: true });
    for (const x of [-1, 1]) b.add(cyl(0, 0.026, 0.05, 4), fur, { at: [x * 0.042, 0.066, 0] }).add(box(0.022, 0.006, 0.006), "#d8b34a", { at: [x * 0.026, 0.01, 0.064] });
    b.add(box(0.012, 0.009, 0.01), "#c98a86", { at: [0, -0.012, 0.066] });
  });
  const tail = joint(root, [-0.17, 0.05, 0.02]);
  put(tail, paint, (b) => b.add(cyl(0.014, 0.022, 0.26, 6), fur, { at: [-0.02, -0.02, 0.11], turn: [Math.PI / 2, 0, 0.2] }));
  return { root, head, tail };
}
