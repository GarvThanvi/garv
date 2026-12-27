import * as THREE from "three";
import { nextTheme, moment, turnEarth } from "@/components/clock";
import { knight as lines } from "@/data/content";
import { calls, folk, type Known, type Page, type Reply, type Who } from "@/data/folk";
import { Flames, Halos, Motes, Sky, Water } from "./air";
import { cat as makeCat } from "./beasts";
import { Chart } from "./chart";
import { type Forest, mushroom, plant, type Trunk } from "./flora";
import { BELL, BENCH, CANDLES, CAT, HEARTH, POT, ROPE, SEATS, settle, SHRINE_TURN, SPARE, type Built } from "./huts";
import { Builder, clamp, cyl, ease, mesh, mix, paints, type Paints, shared, smooth, turnTo } from "./kit";
import { DOCK, EDGE, GLADE, Land, type Place, PLACES, SHORE, SHRINE, toWater, WATER, WELL, yard } from "./land";
import { Billet, type Bird, Deer, Dog, type Folks, gather, HEN_HOME, loud, type Person, SPOT, type Stage, Tackle, Wings } from "./life";
import { Lens } from "./lens";
import { blade, Knight, type Pose, sitting, stride, strideLength } from "./people";
import { Props, prizes } from "./props";
import { Sound } from "./sound";

export type Talk = { id: number; who: Who; name: string; text: string; replies: string[] };
export type View = {
  ready: boolean;
  actions: { key: string; label: string }[];
  talk: Talk | null;
  line: { id: number; text: string; who?: string }; // the knight, thinking aloud, or somebody calling out
  walked: boolean; // he knows how to move
  map: boolean; // the whole map is open
  free: boolean; // the mouse is out, so it isn't steering the view
  pick: number; // the reply he's about to give
  hurry: number; // the talk whose words should all be there at once
};
type Action = { key: string; label: string; run: () => void };
type Thing = { x: number; z: number; reach: number; label: () => string | null; run: () => void };
type Deed = {
  long: number; pose: (t: number) => Pose; rate?: number; marks?: { t: number; run: () => void }[]; done?: () => void;
  where?: (t: number) => [number, number, number]; // where he stands, when it isn't just where he is
  watch?: true | "front"; // the view comes round to the side, or to face him
  tap?: { label: () => string; run: () => void }; // something to do in the middle of it
};

/** What has happened so far. Kept while the page is open, so leaving the forest and coming back doesn't undo it. */
const memory = new Set<string>();
const turns = new Map<string, number>(); // how far through each list of greetings they are
let caps = 0; // in his hand
let picked = 0;
let given = 0;
let boot = false;
let catches = 0;
let logs = 0;
let throws = 0;
let best = 0;

/** Do all of these for the people here, and the sword comes out. */
const KINDNESS = ["gave caps", "hen home", "gave ring", "candles", "rang", "split"];

const RADIUS = 0.3;
const FOV = 48;

/** How much a device is asked to do. It starts at the top and steps down until it's smooth. `dots` adds to the size of each dot. */
const LEVELS = [
  { dots: 0, rich: true, smooth: 4, shadows: 1, reach: 46 },
  { dots: 0, rich: true, smooth: 0, shadows: 2, reach: 40 },
  { dots: 1, rich: true, smooth: 0, shadows: 3, reach: 34 },
  { dots: 1, rich: false, smooth: 0, shadows: 4, reach: 28 },
  { dots: 3, rich: false, smooth: 0, shadows: 0, reach: 22 },
];
const FOUND = "world-level";

export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.12, 260);
  private canvas: HTMLCanvasElement;
  private lens: Lens;
  private paint: Paints = paints();
  readonly sound = new Sound();

  private land!: Land;
  private sky!: Sky;
  private water!: Water;
  private motes = new Motes();
  private flames!: Flames;
  private halos!: Halos;
  private trunks!: Trunk[];
  private forest!: Forest;
  private built!: Built;
  private folks!: Folks;
  private dog!: Dog;
  private deer!: Deer[];
  private wings!: Wings;
  private cat!: ReturnType<typeof makeCat>;
  private stage!: Stage;
  private chart!: Chart;
  private things: Thing[] = [];

  private knight!: Knight;
  private at = new THREE.Vector3();
  private vy = 0;
  private air = false;
  private facing = Math.PI / 2;
  private speed = 0;
  private phase = 0;
  private stepped = 0;
  private going = 0; // from the first step to full stride
  private squash = 0; // knees, just after a jump
  private bank = 0;
  private faced = Math.PI / 2;
  private walkedFar = 0;
  private seat = 0; // -1 when standing
  private deed: (Deed & { t: number }) | null = null;
  private carrying: Bird | null = null;
  private chat: { who: Who; page: Page } | null = null;
  private chatId = 0;
  private pick = 0;
  private typing = false;
  private lineId = 0;
  private fishing: { t: number; bite: number; state: "cast" | "wait" | "bite" | "fight"; won: number } | null = null;
  private tackle!: Tackle;
  private spareRod!: THREE.Mesh;
  private props!: Props;
  private pile!: THREE.InstancedMesh; // what he has split
  private nicked = false;
  private streak = 0;
  private strokes = 0;
  private prize = new THREE.Group();
  private prizes!: THREE.Mesh[];
  private billet!: Billet;
  private stoneSword!: THREE.Mesh;
  private candles: { flame: THREE.Mesh; lit: boolean }[] = [];
  private swing = 0;
  private skip: { x: number; z: number; y: number; vy: number; v: number; a: number; hops: number; left: number } | null = null;
  private pebble!: THREE.Mesh;
  private later: { t: number; run: () => void }[] = [];

  private fire = { lit: 1, out: false, flare: 0, light: new THREE.PointLight(0xff8a3c, 0, 30, 1.7), card: null as unknown as THREE.Mesh, halo: null as unknown as ReturnType<Halos["add"]> };
  private lamps: { light: THREE.PointLight; power: number; day: number; seed: number }[] = [];
  private lantern = new THREE.PointLight(0xffb067, 0, 9, 1.6);

  private cam = { yaw: 0.05, pitch: 0.1, dist: 4.4, look: new THREE.Vector3(-1.3, 0.95, 0) };
  private aim = { yaw: 0, pitch: 0.12 };
  private dragged = -9;
  private pulled = 1;
  private keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private fingers = new Map<number, { x: number; y: number; stick: boolean }>();
  private actions: Action[] = [];
  private shown = "";
  private frame = 0;
  private last = 0;
  private time = 0;
  private pixel = 1;
  private level = 0;
  private pace = { n: 0, late: 0, took: 0, bad: 0, first: 0, settled: false };
  private drawn = 0;
  private wide = 0; // the view opens a little at a run
  private gone = new AbortController();
  private closed = false;
  private touch: boolean;

  constructor(private host: HTMLElement, private knob: HTMLElement, private corner: HTMLElement, private tell: (v: Partial<View>) => void, private lost: () => void) {
    this.touch = window.matchMedia("(pointer: coarse)").matches;
    this.level = this.touch ? 1 : 0;
    // Begin a step above where this device settled last time, in case that was a bad day
    try { this.level = Math.max(this.level, Math.min(LEVELS.length - 1, Number(localStorage.getItem(FOUND)) - 1 || 0)); } catch {}
    this.canvas = document.createElement("canvas");
    host.prepend(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.info.autoReset = false;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.lens = new Lens(this.renderer, this.camera.near, this.camera.far);

    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV === "development"; // asking makes the page wait for the answer
    void this.build().catch((error) => { if (this.closed) return; console.error(error); this.lost(); });
  }

  /** Makes the world a piece at a time, with a breath in between, so the page never locks up. */
  private async build() {
    const breath = () => new Promise<void>((done, stop) => setTimeout(() => (this.closed ? stop(new Error("closed")) : done())));
    await breath();
    this.land = new Land();
    this.scene.add(this.land.ground);
    await breath();
    ({ trunks: this.trunks, forest: this.forest } = plant(this.scene, this.land, this.paint, this.touch));
    await breath();
    const wild = this.trunks.length; // the rest are posts and barrels
    this.built = settle(this.scene, this.land, this.paint, this.trunks);
    await breath();
    this.sky = new Sky(this.scene, this.land, this.touch);
    this.water = new Water(this.land);
    this.scene.add(this.water.mesh, this.motes.points);
    this.flames = new Flames(this.scene);
    this.halos = new Halos(this.scene);

    await breath();
    this.stage = { scene: this.scene, land: this.land, paint: this.paint, motes: this.motes, water: this.water, sound: this.sound, walker: this.at, speed: 0, time: 0, dt: 0.016 };
    this.folks = gather(this.stage, [GLADE.x + 2.2, GLADE.z + 1.4], memory.has("hen home"));
    this.dog = new Dog(this.stage);
    this.dog.friend = memory.has("dog");
    this.dog.onReturn = () => { this.fetched++; if (this.fetched === 1 || this.fetched % 4 === 0) this.say(["Good. Again?", "He would do this until spring.", "Neither of us is getting any younger."][Math.floor(this.fetched / 4) % 3], 500); };
    this.deer = [new Deer(this.stage, [38, -14], true), new Deer(this.stage, [41, -11], false), new Deer(this.stage, [36, -17], false), new Deer(this.stage, [-44, 32], false)];
    this.wings = new Wings(this.scene, this.land);
    for (const p of Object.values(this.folks.people)) if (p.id !== "wren") this.trunks.push({ x: p.at.x, z: p.at.z, r: 0.3 });
    this.cat = makeCat(this.paint);
    const [cx, cz] = yard("herbs", CAT[0], CAT[2]);
    this.cat.root.position.set(cx, this.land.soil(cx, cz) + CAT[1], cz);
    this.cat.root.rotation.y = PLACES.herbs.a;
    this.scene.add(this.cat.root);

    await breath();
    const trees = this.trunks.slice(0, wild);
    this.chart = new Chart(this.corner, this.land, trees, this.built, Object.values(this.folks.people).map((p) => ({ name: p.name.replace("Brother ", ""), at: p.at })));
    await breath();
    this.knight = new Knight(this.paint);
    this.scene.add(this.knight.root);
    this.lantern.position.set(0, 1.5, 0.5);
    this.knight.root.add(this.lantern);
    this.tackle = new Tackle(this.stage, this.knight.rHand, 28.2, 16.2);
    this.tackle.show(false);
    this.spareRod = mesh(this.tackle.rod.geometry, this.paint.folk);
    this.spareRod.position.set(SPOT.x - 1.6, DOCK.y + 0.06, SPOT.z - 0.28);
    this.spareRod.rotation.y = Math.PI / 2;
    this.scene.add(this.spareRod);
    this.prizes = prizes(this.paint);
    this.prize.add(...this.prizes);
    this.scene.add(this.prize);
    this.props = new Props(this.scene, this.paint);
    this.pebble = mesh(new Builder().add(cyl(0.06, 0.06, 0.025, 7), "#a09a8a").build(), this.paint.still);
    this.pebble.visible = false;
    this.scene.add(this.pebble);
    this.billet = new Billet(this.stage, "wood", ...SPARE, PLACES.wood.a);
    this.pile = this.stack();

    this.stoneSword = mesh(blade(), this.paint.folk);
    this.stoneSword.position.set(GLADE.x, this.land.soil(GLADE.x, GLADE.z) + 1.62, GLADE.z);
    this.stoneSword.rotation.set(0.08, 0.5, 0.05);
    this.scene.add(this.stoneSword);

    await breath();
    this.kindle();
    this.arrange();
    this.sitDown(0, true);
    this.listen();
    this.resize();
    this.step(0.016);
    await breath();
    await this.begin();
  }

  /** The graphics card gets everything ready in the background where it can, so the page never locks up while it does. */
  private async begin() {
    this.renderer.setRenderTarget(this.lens.target);
    const ready = this.renderer.compileAsync(this.scene, this.camera).catch(() => {});
    this.renderer.setRenderTarget(null);
    await Promise.race([ready, new Promise((done) => setTimeout(done, 6000))]);
    if (this.closed) return;
    this.draw();
    this.tell({ ready: true, free: this.steers });
    if (navigator.userActivation?.isActive) this.capture(); // he came by the banner, so he's already playing
    this.last = performance.now();
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.loop);
  }

  /** The logs he has split, heaped beside the block. */
  private stack() {
    const half = new Builder().add(cyl(0.12, 0.12, 0.44, 6), "#5d4229", { turn: [Math.PI / 2, 0, 0], size: [1, 1, 1] }).add(cyl(0.1, 0.1, 0.446, 6), "#d0ab74", { turn: [Math.PI / 2, 0, 0] }).build();
    const pile = new THREE.InstancedMesh(half, this.paint.still, 15);
    pile.castShadow = pile.receiveShadow = true;
    const [x, z] = yard("wood", SPARE[0] - 1.25, SPARE[1] + 0.15);
    pile.position.set(x, this.land.soil(x, z), z);
    pile.rotation.y = PLACES.wood.a;
    const m = new THREE.Matrix4();
    let i = 0;
    for (let row = 0; row < 5; row++) for (let k = 0; k < 5 - row; k++, i++) pile.setMatrixAt(i, m.makeRotationY(Math.sin(i * 7) * 0.09).setPosition((k - (4 - row) / 2) * 0.225, 0.1 + row * 0.185, Math.sin(i * 3) * 0.03));
    pile.count = Math.min(15, logs * 2);
    pile.frustumCulled = false;
    this.scene.add(pile);
    return pile;
  }

  /** Every flame, and the light it gives. */
  private kindle() {
    const y0 = this.land.soil(0, 0);
    this.fire.card = this.flames.add(0, y0 + 0.08, 0, 1.55);
    this.fire.light.position.set(0, y0 + 1, 0);
    this.fire.halo = this.halos.add(new THREE.Vector3(0, y0 + 0.7, 0), 5.4, 0.62, 0.4);
    this.scene.add(this.fire.light);
    const lamp = (at: THREE.Vector3, color: number, power: number, reach: number, day: number, halo: number) => {
      const light = new THREE.PointLight(color, power, reach, 1.6);
      light.position.copy(at);
      this.scene.add(light);
      this.lamps.push({ light, power, day, seed: this.lamps.length * 9 });
      this.halos.add(at, halo, 0.5, day * 0.6);
    };
    const spot = (place: Place, x: number, y: number, z: number) => { const [wx, wz] = yard(place, x, z); return new THREE.Vector3(wx, this.land.soil(PLACES[place].x, PLACES[place].z) + y, wz); };
    const hearth = spot("smith", HEARTH[0], HEARTH[1] + 0.45, HEARTH[2] + 0.35);
    lamp(hearth, 0xff6a26, 11, 11, 0.7, 2.6);
    this.flames.add(hearth.x, hearth.y - 0.5, hearth.z, 0.62);
    const pot = spot("herbs", POT[0], 0.35, POT[1]);
    lamp(pot, 0xff7e34, 6, 8, 0.6, 2);
    this.flames.add(pot.x, pot.y - 0.32, pot.z, 0.42);
    lamp(spot("books", BENCH[0] + 1.22, 1.55, BENCH[1] + 0.3), 0xffab58, 7, 10, 0, 2.2);
    lamp(new THREE.Vector3(DOCK.x + DOCK.long / 2 - 0.25, DOCK.y + 1.33, DOCK.z + 0.64), 0xffab58, 6, 10, 0, 2.2);
    for (const id of Object.keys(PLACES) as Place[]) { // the lantern by each door
      const [w, d] = { smith: [5.4, 4.4], herbs: [4.8, 4.2], wood: [5.2, 4.4], fish: [4.4, 3.8], books: [4.8, 4.4] }[id];
      this.halos.add(spot(id, -w * 0.18 + 0.86, 1.8, d / 2 + 0.36), 2, 0.5, 0);
    }
    const a = SHRINE_TURN;
    for (const [x, h] of CANDLES) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.1, 5), new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }));
      const z = 0.27;
      flame.position.set(SHRINE.x + x * Math.cos(a) + z * Math.sin(a), this.land.soil(SHRINE.x, SHRINE.z) + 1.09 + h, SHRINE.z - x * Math.sin(a) + z * Math.cos(a));
      flame.visible = false;
      this.scene.add(flame);
      this.candles.push({ flame, lit: false });
    }
    if (memory.has("candles")) for (const c of this.candles) this.lightCandle(c);
  }
  private lightCandle(c: Game["candles"][number]) {
    c.lit = c.flame.visible = true;
    this.halos.add(c.flame.position, 0.9, 0.6, 0.5);
  }

  /** Everything he can do something with. */
  private arrange() {
    const add = (x: number, z: number, reach: number, label: () => string | null, run: () => void) => this.things.push({ x, z, reach, label, run });
    const { people } = this.folks;

    SEATS.forEach(([x, z], i) => add(x, z, 1.25, () => "Sit by the fire", () => this.sitDown(i)));
    add(-1, 2.6, 1.1, () => (this.fire.out ? "Light the fire" : "Put a log on"), () => (this.fire.out ? this.light() : this.stoke()));

    const [ax, az] = yard("wood", SPARE[0], SPARE[1] - 1);
    add(ax, az, 1.5, () => (this.billet.ready ? "Split the log" : null), () => this.splitLog(ax, az));

    let sips = 0;
    add(WELL.x, WELL.z, 1.9, () => "Drink from the well", () => {
      this.face(WELL.x, WELL.z);
      const drinking = (t: number) => smooth(0.85, 1.15, t) * smooth(2.1, 1.85, t);
      this.props.tip = (t) => drinking(t) * -1.05;
      this.perform({
        long: 2.5, watch: true,
        pose: (t) => (t < 0.7 ? { lean: 0.62, drop: 0.08, rx: -0.75, re: -0.15, lx: -0.5, le: -0.9, nod: 0.2, Rk: 0.3, Lk: 0.2, Rx: -0.2 } : t < 2.1 ? { rx: -1.15, re: -1.85 + drinking(t) * 0.15, rz: 0.22, nod: -0.34 * drinking(t), lean: -0.06 * drinking(t), lx: 0.1, le: -0.5 } : { rx: -0.4, re: -0.5 }),
        marks: [
          { t: 0.4, run: () => { this.sound.splash(0.35); this.props.hold("cup"); } },
          { t: 1.15, run: () => this.sound.gulp() },
          { t: 1.4, run: () => { const p = this.props.at; for (let i = 0; i < 6; i++) this.motes.add({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 0.5, vz: (Math.random() - 0.5) * 0.5, size: 0.025, life: 0.8, color: "#cfe2ea", fall: 7 }); } },
        ],
      });
      this.say(["Cold. It tastes of iron.", "Somewhere down there, a coin catches the light.", "I have drunk from worse helmets.", "Most of it went down my neck."][sips++ % 4], 1700);
    });

    add(SHRINE.x + Math.sin(SHRINE_TURN) * 1, SHRINE.z + Math.cos(SHRINE_TURN) * 1, 1.4, () => (this.candles.every((c) => c.lit) ? null : "Light a candle"), () => {
      const i = this.candles.findIndex((k) => !k.lit);
      const c = this.candles[i];
      if (!c) return;
      const at = c.flame.position;
      this.face(at.x, at.z);
      this.props.hold("taper");
      this.perform({ long: 1.35, watch: true, pose: (t) => (t < 1 ? { rx: -1.02, re: -0.3, rz: 0.16, nod: 0.22, lean: 0.2, lx: 0.1, le: -0.4 } : { rx: -0.6, re: -0.9 }), marks: [{ t: 0.7, run: () => {
        this.lightCandle(c);
        this.sound.note(i * 2);
        for (let k = 0; k < 7; k++) this.motes.add({ x: at.x, y: at.y + 0.05, z: at.z, vx: (Math.random() - 0.5) * 0.4, vy: 0.4 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.4, size: 0.02, life: 0.6 + Math.random() * 0.5, color: "#ffd27a", wander: 2 });
        if (this.candles.every((k) => k.lit)) { memory.add("candles"); this.after(0.35, () => this.sound.chime()); this.say("There. Whoever you were.", 700); }
      } }] });
    });

    add(GLADE.x, GLADE.z, 1.9, () => (memory.has("drawn") || (this.strokes > 3 && !this.kind) ? null : "Pull the sword"), () => this.pullSword());

    const [bx, bz] = yard("books", BELL[0] + 0.4, BELL[1] + 0.6);
    add(bx, bz, 1.4, () => "Ring the bell", () => {
      const { bell } = this.built;
      const rope = bell.localToWorld(new THREE.Vector3(ROPE[0], 0, ROPE[2]));
      const a = Math.atan2(bx - bell.position.x, bz - bell.position.z);
      const from = this.at.clone();
      const pull = (t: number) => smooth(0.5, 0.75, t) * smooth(1.35, 0.95, t);
      this.face(rope.x - Math.sin(a) * 2, rope.z - Math.cos(a) * 2);
      this.want = a + Math.PI;
      this.haul = pull;
      this.perform({ long: 1.9, watch: true, where: (t) => { const k = smooth(0, 0.3, t); return [mix(from.x, rope.x + Math.sin(a) * 0.36, k), from.y, mix(from.z, rope.z + Math.cos(a) * 0.36, k)]; }, pose: (t) => (t < 1.45 ? { rx: -2.55 + pull(t) * 1.15, lx: -2.4 + pull(t) * 1.15, re: -0.25 - pull(t) * 0.75, le: -0.35 - pull(t) * 0.75, rz: 0.36, lz: -0.36, nod: -0.32 + pull(t) * 0.4, drop: pull(t) * 0.2, Rk: pull(t) * 0.75, Lk: pull(t) * 0.75, Rx: pull(t) * -0.4, Lx: pull(t) * -0.4, Rf: pull(t) * -0.35, Lf: pull(t) * -0.35, lean: pull(t) * 0.14 } : {}), rate: 16, marks: [{ t: 0.75, run: () => {
        this.sound.bell();
        this.swing = 1;
        this.wings.startle(this.built.bell.position);
        const first = !memory.has("rang");
        memory.add("rang");
        // Aldric answers from across the wood
        const far = Math.max(0.12, loud(this.stage, people.aldric.at.x, people.aldric.at.z, 90));
        this.after(2.6, () => this.sound.clink(far));
        this.after(3.1, () => this.sound.clink(far));
        if (first) this.after(3.9, () => this.say("Someone heard."));
      } }] });
    });

    add(SHORE.x, SHORE.z, 1.6, () => (this.skip ? null : "Skip a stone"), () => this.skipStone());
    add(SPOT.x - 0.5, SPOT.z, 1.2, () => "Fish", () => this.startFishing());
    let strokes = 0;
    add(this.cat.root.position.x, this.cat.root.position.z, 1.3, () => "Pet the cat", () => {
      this.face(this.cat.root.position.x, this.cat.root.position.z);
      const enough = ++strokes % 4 === 0;
      this.perform({
        long: enough ? 1.8 : 2.4, watch: true, rate: enough ? 14 : 9,
        pose: (t) => (enough && t > 0.95 ? { lean: -0.14, rx: -1.5, re: -1.6, rz: -0.5, nod: 0.2 } : { lean: 0.55, rx: -0.95 + Math.sin(t * 5) * 0.09, re: -0.3, drop: 0.12, Rx: -0.4, Lx: -0.4, Rk: 0.6, Lk: 0.6, nod: 0.1 }),
        marks: [{ t: 0.5, run: () => { this.sound.purr(); this.pleased = 2.2; } }, ...(enough ? [{ t: 0.92, run: () => { this.sound.spit(); this.pleased = -0.8; } }] : [])],
      });
      if (enough) this.say("That was one too many.", 1300);
      else if (!memory.has("petted cat")) this.say("He has decided I may live.", 900);
      memory.add("petted cat");
    });

    // Red caps, somewhere under the trees
    const model = mushroom("#b8302a");
    for (const [x0, z0] of [[5.2, -5.6], [12.2, -8.6], [-31, -16.5], [-33, 17], [9, -37], [23, 30], [-11, -32]]) {
      let [x, z] = [x0, z0];
      for (let i = 0; i < 30 && (toWater(x, z) < 1 || this.trunks.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.35)); i++) { x = x0 + Math.cos(i * 2.4) * i * 0.18; z = z0 + Math.sin(i * 2.4) * i * 0.18; }
      const cap = mesh(model, this.paint.still);
      cap.scale.setScalar(1.7);
      cap.position.set(x, this.land.soil(x, z) - 0.02, z);
      this.scene.add(cap);
      add(x, z, 1.15, () => (cap.visible ? "Pick the red caps" : null), () => {
        this.face(x, z);
        this.perform({ long: 2, pose: (t) => (t < 0.75 ? { lean: 0.75, drop: 0.32, Rx: -1.1, Lx: -0.5, Rk: 1.5, Lk: 1.2, rx: -0.75, re: -0.1, nod: 0.1 } : t < 1.7 ? { rx: -0.95, re: -1.25, rz: 0.12, nod: 0.3, cock: 0.1 } : { rx: 0.2, re: -0.9 }), marks: [{ t: 0.55, run: () => {
          cap.visible = false;
          this.props.hold("cap");
          this.sound.note(Math.min(8, picked * 2));
          for (let i = 0; i < 6; i++) this.motes.add({ x, y: cap.position.y + 0.1, z, vx: (Math.random() - 0.5) * 1.2, vy: 0.6 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 1.2, size: 0.03, life: 0.7, color: "#6b5a3c", fall: 5 });
          caps++;
          picked++;
          const asked = memory.has("asked caps");
          this.say(picked === 1 ? "White spots on top. That's one." : picked === 2 ? "That's two." : picked === 3 ? (asked ? "Three. Maren will be pleased." : "A handful of red caps. Someone will want these.") : picked === 7 ? "That must be the last in the wood." : "I seem to have got into the habit.");
        } }] });
      });
    }

    const out: Record<Place, string[]> = {
      smith: ["No answer. He's at the anvil.", "A very good hinge, though.", "Still at the anvil."],
      herbs: ["No answer. She's at the pot.", "It smells of thyme in there.", "Still at the pot."],
      wood: ["No answer. They're all in the yard.", "Something in there clucked.", "Still in the yard."],
      fish: ["No answer. I should try the dock.", "The house of a man who is never in.", "Still on the dock."],
      books: ["No answer. He's under the tree.", "The door is held shut by books.", "Still under the tree."],
    };
    const knocks: Partial<Record<Place, number>> = {};
    for (const id of Object.keys(PLACES) as Place[]) {
      const d = this.built.doors[id];
      add(d.x, d.z, 1.15, () => "Knock", () => {
        this.face(PLACES[id].x - Math.cos(PLACES[id].a), PLACES[id].z + Math.sin(PLACES[id].a));
        this.perform({ long: 1.1, pose: (t) => ({ rx: -1.45 + Math.sin(t * 34) * 0.13 * (t > 0.3 && t < 0.85 ? 1 : 0), re: -0.9 }), rate: 16, marks: [{ t: 0.35, run: () => this.sound.knock() }], done: () => this.say(out[id][(knocks[id] = (knocks[id] ?? -1) + 1) % 3]) });
      });
    }
  }
  private get kind() { return KINDNESS.every((k) => memory.has(k)); }
  private haul: ((t: number) => number) | null = null; // how far down the bell rope is
  private pleased = 0; // the cat
  private fetched = 0;

  // ---- what he does ----

  private face(x: number, z: number) { this.want = Math.atan2(x - this.at.x, z - this.at.z); }
  private want: number | null = null;
  private perform(d: Deed) {
    this.deed = { ...d, t: 0 };
    if (d.watch) this.aim = { yaw: this.outlook(this.want ?? this.facing, d.watch === "front"), pitch: d.watch === "front" ? 0.06 : 0.2 };
  }
  /** The best side to watch him from: near where you're looking already, and not from inside a wall. */
  private outlook(facing: number, front: boolean) {
    const look = new THREE.Vector3(this.at.x, this.at.y + 1.3, this.at.z);
    const tree = (yaw: number) => this.trunks.some((t) => Math.hypot(t.x - look.x - Math.sin(yaw) * 4.6, t.z - look.z - Math.cos(yaw) * 4.6) < 2.2);
    const score = (yaw: number) => Math.min(4, this.clear(look, yaw, 0.2, 4.4)) - (tree(yaw) ? 1.2 : 0) - Math.abs(turnTo(this.cam.yaw, yaw)) * 0.5;
    return (front ? [0.6, -0.6, 1, -1] : [1.1, -1.1, 1.5, -1.5, 1.9, -1.9]).map((side) => facing + (front ? 0 : Math.PI) + side).sort((a, b) => score(b) - score(a))[0];
  }
  /** Somebody nearby says something in passing. */
  private call(key: keyof typeof calls, wait = 0) {
    const { who, say } = calls[key];
    const p = this.folks.people[who];
    if (memory.has(`call ${key}`) || p.at.distanceTo(this.at) > 18) return;
    memory.add(`call ${key}`);
    this.after(wait, () => {
      if (this.chat) return;
      p.wave();
      for (let i = 0; i < 5; i++) this.after(i * 0.09, () => this.sound.speak(folk[who].pitch * 1.1));
      this.tell({ line: { id: ++this.lineId, text: say, who: folk[who].name } });
    });
  }
  /** Whether everything in the list has happened. The rest of the list is in folk.ts. */
  private knows(what?: Known) {
    return !what || [what].flat().every((k) => (k === "cap" ? caps > 0 : k === "boot" ? boot : k === "night" ? this.sky.night > 0.55 : memory.has(k)));
  }
  private after(t: number, run: () => void) { this.later.push({ t, run }); }
  private say(text: string, wait = 0) {
    if (wait) return this.after(wait / 1000, () => this.say(text));
    this.tell({ line: { id: ++this.lineId, text } });
  }

  private sitDown(i: number, now = false) {
    this.seat = i;
    const [x, z] = SEATS[i];
    this.carrying = null;
    this.want = Math.atan2(-x, -z);
    // Watch from the side, as in the banner
    const side = this.want - Math.PI / 2;
    this.aim = { yaw: now ? 0 : [side, side + Math.PI].sort((a, b) => Math.abs(turnTo(this.cam.yaw, a)) - Math.abs(turnTo(this.cam.yaw, b)))[0], pitch: 0.12 };
    this.dragged = -9;
    this.pulled = now ? 0.35 : 1;
    this.knight.settle(true);
    if (now) { this.at.set(x, this.land.soil(x, z), z); this.facing = this.want; for (let k = 0; k < 30; k++) this.knight.pose(this.seated(), 0.1); }
    else this.sound.step("wood", 0.8);
  }
  private seated(): Pose {
    const t = this.time;
    return { ...sitting(0.3, -1.45, 1.3), rx: -1.22, lx: -1.22, re: -0.36, le: -0.36, rz: 0.43, lz: -0.43, lean: 0.13 + Math.sin(t * 1.5) * 0.012, nod: 0.16 + Math.sin(t * 0.4) * 0.05, look: Math.sin(t * 0.23) * 0.1 };
  }
  private stand() {
    if (this.seat < 0) return;
    const [x, z] = SEATS[this.seat];
    const d = Math.hypot(x, z);
    this.at.x = x - (x / d) * 0.72;
    this.at.z = z - (z / d) * 0.72;
    this.seat = -1;
    this.knight.settle(false);
    this.aim.pitch = 0.26;
    this.sound.step("grass", 1);
  }

  private stoke() {
    this.want = Math.atan2(1, -2.6); // the woodpile, then the fire
    this.perform({
      long: 1.9, rate: 11, watch: true,
      pose: (t) => (t < 0.5 ? { lean: 0.7, drop: 0.3, Rx: -1, Lx: -0.6, Rk: 1.4, Lk: 1.2, rx: -0.7, re: -0.1, lx: -0.2, le: -0.8 } : t < 1 ? { rx: 0.55, re: -0.7, rz: -0.25, twist: -0.4, lean: 0.05, lx: -0.5, drop: 0.05, Rk: 0.2 } : t < 1.45 ? { rx: -1.35, re: -0.15, twist: 0.35, lean: 0.22, lx: 0.4 } : {}),
      marks: [
        { t: 0.42, run: () => { this.props.hold("log"); this.sound.step("wood", 0.6); this.face(0, 0); } },
        { t: 1.08, run: () => {
          this.sound.whoosh();
          const y = this.land.soil(0, 0);
          this.props.toss("log", new THREE.Vector3((Math.random() - 0.5) * 0.2, y + 0.42, 0.1), 0.42, 0.5, () => {
            this.fire.flare = 1;
            this.sound.flare();
            this.sound.chop(0.35);
            for (let i = 0; i < 46; i++) this.motes.add({ x: (Math.random() - 0.5) * 0.6, y: y + 0.5, z: (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 1.5, vy: 1.6 + Math.random() * 3.2, vz: (Math.random() - 0.5) * 1.5, size: 0.035, life: 1 + Math.random() * 1.6, color: Math.random() > 0.4 ? "#ffb04a" : "#ff6a20", wander: 5, drag: 0.6 });
          }, 9);
        } },
      ],
    });
  }
  private light() {
    if (this.seat < 0) this.perform({ long: 1.1, pose: () => ({ lean: 0.6, drop: 0.25, Rx: -0.9, Lx: -0.6, Rk: 1.3, Lk: 1.1, rx: -0.9, re: -0.2 }) });
    this.after(0.5, () => { this.fire.out = false; this.fire.flare = 0.7; this.sound.flare(); });
  }
  private darkSaid = 0;
  private douse() {
    this.fire.out = true;
    this.sound.hush();
    const y = this.land.soil(0, 0) + 0.3;
    for (let i = 0; i < 40; i++) this.motes.add({ x: (Math.random() - 0.5) * 0.8, y, z: (Math.random() - 0.5) * 0.8, vy: 0.5 + Math.random() * 1.1, size: 0.25, grow: 0.9, life: 2 + Math.random() * 2.4, color: "#9aa0a8", wander: 1.6, alpha: 0.55, drag: 0.3 });
    this.say(lines.dark[this.darkSaid++ % lines.dark.length], 900);
  }

  /** Lift, hold until it goes still, and come down. Strike on the glint and it falls open in one. */
  private splitLog(x: number, z: number) {
    const from = this.at.clone();
    this.want = Math.atan2(this.billet.at.x - x, this.billet.at.z - z);
    this.knight.draw(true);
    const up: Pose = { rx: -2.6, lx: -2.55, re: -0.7, le: -0.75, rz: 0.33, lz: -0.33, rw: 0.1, lean: -0.14, Rx: -0.18, Lx: 0.14, Rk: 0.08, Lk: 0.1 };
    const down: Pose = { rx: -0.7, lx: -0.68, re: -0.1, le: -0.14, rz: 0.36, lz: -0.36, rw: 1.15, lean: 0.42, drop: 0.16, Rx: -0.36, Lx: 0.06, Rk: 0.55, Lk: 0.4 };
    const [still, late] = [0.78, 1.28];
    const where = (t: number): [number, number, number] => { const k = smooth(0, 0.35, t); const px = mix(from.x, x, k); const pz = mix(from.z, z, k); return [px, this.land.height(px, pz), pz]; };
    const strike = () => {
      const t = this.deed?.t ?? 9;
      const clean = t >= still - 0.04 && t <= late;
      this.perform({ long: 0.95, rate: 26, pose: () => down, marks: [{ t: 0.11, run: () => this.blow(clean) }], done: () => (this.nicked ? this.splitLog(x, z) : this.knight.draw(false)) });
    };
    this.perform({
      long: 1.9, rate: 8, watch: true, where,
      pose: (t) => (t > late ? { ...up, rz: 0.33 + Math.sin(t * 46) * 0.02, lean: -0.14 + (t - late) * 0.12 } : up), // it gets heavy
      marks: [{ t: still, run: () => {
        this.sound.tick();
        const tip = this.knight.drawn.localToWorld(new THREE.Vector3(0, -0.9, 0));
        for (let i = 0; i < 9; i++) this.motes.add({ x: tip.x, y: tip.y, z: tip.z, vx: (Math.random() - 0.5) * 1.1, vy: (Math.random() - 0.3) * 1.1, vz: (Math.random() - 0.5) * 1.1, size: 0.035, life: 0.4, color: "#ffffff" });
      } }],
      tap: { label: () => ((this.deed?.t ?? 0) >= still && (this.deed?.t ?? 9) <= late ? "Now!" : "Strike"), run: strike },
      done: strike,
    });
  }
  private blow(clean: boolean) {
    const sharp = memory.has("sharp");
    this.sound.whoosh();
    this.sound.chop(clean ? 1.2 : 1);
    this.shake = clean ? 0.2 : 0.12;
    if (!clean && !sharp && !this.nicked) { this.nicked = true; this.streak = 0; this.billet.nudge(); return; } // a blunt sword needs another go
    this.nicked = false;
    this.billet.chop(this.stage, clean);
    logs++;
    this.pile.count = Math.min(15, logs * 2);
    for (const n of [3, 7]) if (logs === n) memory.add(`split ${n}`);
    const first = !memory.has("split");
    memory.add("split");
    this.streak = clean ? this.streak + 1 : 0;
    if (clean) { memory.add("clean"); this.sound.note(Math.min(8, this.streak)); }
    if (first && !clean) { this.say(sharp ? "One blow. Aldric knows his trade." : "Two blows. It used to be one.", 500); this.call("split", 4.5); }
    else if (clean && !memory.has("call clean")) this.call("clean", 0.6);
    else if (this.streak > 1) this.say(["Two in a row.", "Three. It's all in the holding.", "Four.", "Five. I should have done this for a living."][Math.min(3, this.streak - 2)], 300);
  }

  /** Up onto the stone, both hands, and heave. */
  private pullSword() {
    const a = Math.atan2(this.at.x - GLADE.x, this.at.z - GLADE.z);
    const y = this.land.soil(GLADE.x, GLADE.z);
    const spot = (d: number, high: number): [number, number, number] => [GLADE.x + Math.sin(a) * d, high, GLADE.z + Math.cos(a) * d];
    const [low, top, foot] = [this.at.toArray() as [number, number, number], spot(0.35, y + 0.9), spot(1.42, this.land.soil(...(([x, , z]) => [x, z] as const)(spot(1.42, 0))))];
    const free = this.kind;
    const long = free ? 6.2 : 2.7;
    const hop = (p: number[], q: number[], k: number): [number, number, number] => [mix(p[0], q[0], k), mix(p[1], q[1], k) + Math.sin(k * Math.PI) * 0.35, mix(p[2], q[2], k)];
    const heave = (t: number) => smooth(0.85, 1.05, t) * smooth(2.1, 1.9, t);
    const lift = (t: number) => smooth(1.2, 2.6, t) * smooth(5.3, 4.2, t);
    const base = y + 1.62;
    const leap: Pose = { Rx: -1.05, Rk: 1.3, Lx: -0.2, Lk: 0.7, rx: -0.9, lx: -0.9, re: -0.5, le: -0.5, lean: 0.25 };
    this.want = a + Math.PI;
    this.sound.whoosh();
    this.blade = (t) => { this.stoneSword.position.y = base + (free ? lift(t) * 0.86 : 0); };
    this.perform({
      long, watch: free ? "front" : true, rate: 15,
      where: (t) => (t < 0.45 ? hop(low, top, smooth(0, 0.45, t)) : t > long - 0.45 ? hop(top, foot, smooth(long - 0.45, long - 0.05, t)) : top),
      pose: (t) => {
        if (t < 0.36 || t > long - 0.4) return leap;
        if (free) { const k = lift(t); return { rx: -0.62 - k * 1.85, lx: -0.62 - k * 1.85, re: -0.2, le: -0.2, rz: 0.4, lz: -0.4, lean: 0.24 * (1 - k), nod: 0.2 - k * 0.6, Rk: 0.2, Lk: 0.2, Rx: -0.12, Lx: -0.12, drop: 0.02 }; }
        const k = heave(t);
        return { rx: -0.62, lx: -0.62, re: -0.15 - k * 0.2, le: -0.15 - k * 0.2, rz: 0.4, lz: -0.4, lean: 0.3 - k * 0.34 + Math.sin(t * 42) * 0.022 * k, nod: 0.2 - k * 0.45, Rx: -0.35, Lx: -0.35, Rk: 0.75 - k * 0.3, Lk: 0.75 - k * 0.3, Rf: -0.35, Lf: -0.35, drop: 0.13 - k * 0.07 };
      },
      marks: free ? [
        { t: 0.45, run: () => this.sound.step("wood", 0.9) },
        { t: 1.25, run: () => this.sound.scrape() },
        { t: 2.5, run: () => {
          this.sound.chime();
          this.wings.startle(this.stoneSword.position);
          for (let i = 0; i < 60; i++) this.motes.add({ x: GLADE.x + (Math.random() - 0.5) * 2.4, y: y + 1 + Math.random() * 1.5, z: GLADE.z + (Math.random() - 0.5) * 2.4, vy: 0.25 + Math.random() * 0.5, size: 0.035, life: 2 + Math.random() * 2.5, color: "#ffe2a0", wander: 1.6 });
          this.say("Oh.");
        } },
        { t: 4.9, run: () => this.sound.scrape() },
      ] : [{ t: 0.45, run: () => this.sound.step("wood", 0.9) }, { t: 1, run: () => { this.sound.scrape(); if (this.strokes === 1) this.shake = 0.08; } }],
      done: () => {
        this.blade = null;
        this.stoneSword.position.y = base;
        memory.add("stone");
        if (free) { memory.add("drawn"); this.say("It can stay. Somebody else might need it."); }
        else this.say(["It doesn't move.", "It moved. No. That was me.", "It can stay. I have one already.", "Perhaps it's waiting for something."][Math.min(3, this.strokes++)]);
      },
    });
  }
  private blade: ((t: number) => void) | null = null;

  private throwStick() {
    // Somewhere open ahead of him, and dry
    const dry = (d: number) => { const [x, z] = [this.at.x + Math.sin(this.facing) * d, this.at.z + Math.cos(this.facing) * d]; return toWater(x, z) > 0.6 && Math.hypot(x, z) < EDGE - 2 && !this.trunks.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.4) && !this.built.walls.some((w) => Math.hypot(w.x - x, w.z - z) < Math.max(w.w, w.d) + 1); };
    const far = [10, 9, 8, 7, 6, 5, 4, 3].find(dry) ?? 2;
    const [x, z] = [this.at.x + Math.sin(this.facing) * far, this.at.z + Math.cos(this.facing) * far];
    this.props.hold("stick");
    this.perform({ long: 1.15, rate: 14, pose: (t) => (t < 0.45 ? { rx: 0.9, re: -1.1, rz: -0.4, twist: -0.55, lean: -0.05, lx: -0.8 } : { rx: -1.9 + (t - 0.45), re: -0.1, twist: 0.45, lean: 0.24, lx: 0.4, Rx: 0.25, Lx: -0.35, Lk: 0.3 }), marks: [{ t: 0.53, run: () => {
      this.sound.whoosh();
      const long = 0.35 + far * 0.07;
      this.props.toss("stick", new THREE.Vector3(x, this.land.height(x, z) + 0.04, z), long, 1 + far * 0.14, () => this.sound.step("wood", 0.4));
      this.dog.fetch(x, z, long);
    } }] });
  }
  private shake = 0;

  private skipStone() {
    const a = Math.atan2(29.5 - this.at.x, 16.5 - this.at.z);
    this.want = a;
    this.props.hold("stone");
    this.perform({ long: 1.3, rate: 14, pose: (t) => (t < 0.45 ? { rx: 0.7, re: -0.9, rz: -0.6, twist: -0.6, lean: 0.12, lx: -0.7, drop: 0.08, Rk: 0.3 } : { rx: -1.2, re: -0.1, rz: 0.5, twist: 0.5, lean: 0.25, lx: 0.5 }), marks: [{ t: 0.55, run: () => {
      this.sound.whoosh();
      this.props.hold(null);
      const hops = Math.min(9, 2 + Math.floor(Math.random() * 3.6) + Math.min(5, Math.floor(++throws * 0.6)));
      this.skip = { x: this.at.x + Math.sin(a) * 0.6, z: this.at.z + Math.cos(a) * 0.6, y: this.at.y + 0.7, vy: 0.5, v: 8.5, a, hops: 0, left: hops };
      this.pebble.visible = true;
    } }] });
  }

  private startFishing() {
    this.at.set(SPOT.x, DOCK.y, SPOT.z);
    this.want = DOCK.a;
    this.fishing = { t: 0, bite: 3.5 + Math.random() * 5, state: "cast", won: 0 };
    this.tackle.show(true);
    this.spareRod.visible = false;
    this.aim = { yaw: DOCK.a + Math.PI - 0.75, pitch: 0.24 };
    this.dragged = -9;
    this.sound.whoosh();
  }
  private stopFishing() {
    this.fishing = null;
    this.tackle.drag.x = this.tackle.drag.z = 0;
    this.tackle.show(false);
    this.spareRod.visible = true;
    this.at.x = SPOT.x - 0.5;
  }
  private pull() {
    const f = this.fishing;
    if (!f || this.deed) return;
    if (f.state === "fight") {
      this.sound.splash(0.5);
      this.water.ripple(28.2 + this.tackle.drag.x, 16.2 + this.tackle.drag.z, 1.2);
      if (this.running(f.t)) { f.won = Math.max(0, f.won - 1); return; }
      f.t = 0;
      this.sound.note(++f.won * 2);
      if (f.won < 3) return;
    } else if (f.state === "bite" && catches > 1 && !memory.has("bishop") && Math.random() < (memory.has("asked bishop") ? 0.7 : 0.3)) {
      // The old pike. Pull when he rests, and let him run when he runs
      Object.assign(f, { state: "fight", t: 0, won: 0 });
      this.sound.splash(1);
      this.say("That's no trout.");
      return;
    }
    const bishop = f.state === "fight";
    const caught = f.state === "bite" || bishop;
    this.sound.splash(caught ? 0.8 : 0.3);
    this.water.ripple(28.2, 16.2, 1);
    if (!caught) {
      this.say(f.state === "wait" ? "Too soon. Everyone pulls before." : "Patience.");
      f.t = 0; f.state = "cast"; f.bite = 3 + Math.random() * 5;
      this.sound.whoosh();
      return;
    }
    const kind = bishop ? 3 : catches === 0 ? 0 : catches === 1 && !memory.has("ring") ? 1 : !memory.has("boot") && Math.random() < 0.4 ? 2 : 0;
    const count = catches++;
    this.tackle.drag.x = this.tackle.drag.z = 0;
    this.prizes.forEach((p, i) => { p.visible = i === kind; });
    const from = new THREE.Vector3(28.2, WATER, 16.2);
    const hand = new THREE.Vector3(this.at.x + 0.5, this.at.y + 0.95, this.at.z);
    const back = new THREE.Vector3(27.4, WATER, 15.4);
    this.sound.chime();
    this.perform({
      long: kind === 0 || kind === 3 ? 3.4 : 2.6, rate: 7,
      pose: () => ({ ...sitting(0.76, -1.5, 1.4), rx: -1, re: -0.9, rw: 0.4, lx: -1.15, le: -0.5, lz: -0.25, nod: 0.18 }),
      done: () => {
        this.prizes.forEach((p) => { p.visible = false; });
        memory.add("caught");
        if (kind === 1) memory.add("ring");
        if (kind === 2) { memory.add("boot"); boot = true; }
        if (kind === 3) memory.add("bishop");
        if (this.fishing) Object.assign(this.fishing, { t: 0, state: "cast", bite: 3.5 + Math.random() * 6 });
      },
      marks: kind === 1 || kind === 2 ? [] : [{ t: 2.95, run: () => { this.sound.splash(kind === 3 ? 1.1 : 0.6); this.water.ripple(back.x, back.z, 1); } }],
    });
    this.prizePath = (t) => {
      const go = clamp(t / 0.6, 0, 1);
      this.prize.position.lerpVectors(from, hand, go);
      this.prize.position.y += Math.sin(go * Math.PI) * 0.9;
      if ((kind === 0 || kind === 3) && t > 2.3) { const u = clamp((t - 2.3) / 0.65, 0, 1); this.prize.position.lerpVectors(hand, back, u); this.prize.position.y += Math.sin(u * Math.PI) * 0.6; }
      this.prize.rotation.set(0, this.time * (kind === 1 ? 2 : 0) + 1.6, kind === 0 ? Math.sin(this.time * 26) * 0.25 : kind === 3 ? Math.sin(this.time * 9) * 0.16 : 0);
    };
    const fish = ["A trout. Go on, back you go.", "A perch. He looks annoyed.", "A small one. I won't tell anyone.", "I believe we've met.", "Back you go. Mind the hook."];
    this.say([fish[count === 0 ? 0 : count % fish.length], "A ring. Silver, with a leaf on it.", "A boot. Not one of mine.", "So you're Bishop. Go on, sir."][kind], 700);
    if (kind === 3) this.call("bishop", 4.4);
  }
  private prizePath: ((t: number) => void) | null = null;
  /** A hooked pike runs for a while, then rests. */
  private running(t: number) { return t % 2.6 < 1.2; }

  private lift(hen: Bird) {
    this.carrying = hen;
    hen.held = true;
    this.sound.cluck();
    this.perform({ long: 0.6, pose: () => ({ lean: 0.7, drop: 0.3, Rx: -1, Lx: -0.6, Rk: 1.4, Lk: 1.2, rx: -0.9, lx: -0.9, rz: 0.2, lz: -0.2 }) });
    this.after(0.35, () => hen.shed(this.stage, 5));
    if (hen === this.folks.duchess && !memory.has("hen home")) this.say(memory.has("asked hen") ? "Your majesty." : "Somebody will be missing you.", 700);
  }
  private release(home: boolean) {
    const hen = this.carrying;
    if (!hen) return;
    this.carrying = null;
    hen.held = false;
    hen.at.set(this.at.x + Math.sin(this.facing) * 0.6, this.at.y, this.at.z + Math.cos(this.facing) * 0.6);
    this.sound.cluck();
    if (home) { memory.add("hen home"); hen.move(HEN_HOME, 2.2); this.sound.chime(); this.speakTo("wren"); }
    else if (hen === this.folks.duchess && !memory.has("hen home")) hen.move([hen.at.x, hen.at.z], 1.6);
  }

  // ---- talking ----

  private speakTo(who: Who, about?: string) {
    const f = folk[who];
    const pages = (o: (typeof f.opens)[number]) => [o.page].flat();
    const heard = (o: (typeof f.opens)[number]) => `heard ${who} ${pages(o)[0]}`;
    const open = f.opens.find((o) => this.knows(o.needs) && !(o.unless && memory.has(o.unless)) && !(o.once && memory.has(heard(o))))!;
    const turn = turns.get(heard(open)) ?? 0;
    if (!about) { memory.add(heard(open)); turns.set(heard(open), turn + 1); }
    this.tell({ line: { id: ++this.lineId, text: "" } });
    this.folks.people[who].talking = true;
    const p = this.folks.people[who];
    this.face(p.at.x, p.at.z);
    const a = Math.atan2(p.at.x - this.at.x, p.at.z - this.at.z);
    // Step in or back to a comfortable distance
    const d = Math.hypot(p.at.x - this.at.x, p.at.z - this.at.z);
    if (d < 1.25) { this.at.x = p.at.x - Math.sin(a) * 1.25; this.at.z = p.at.z - Math.cos(a) * 1.25; }
    if (who === "osric") { this.at.x = p.at.x - 0.5; this.at.z = p.at.z - 0.95; } // there's only one side of him to stand on
    const side = [a + Math.PI - 0.72, a + Math.PI + 0.72].sort((x, y) => Math.abs(turnTo(this.cam.yaw, x)) - Math.abs(turnTo(this.cam.yaw, y)))[0];
    this.aim = { yaw: who === "osric" ? DOCK.a - 0.5 : side, pitch: 0.1 };
    this.dragged = -9;
    this.open(who, about ?? pages(open)[turn % pages(open).length]);
  }
  private open(who: Who, id: string) {
    this.map(false);
    const page = folk[who].pages[id];
    this.chat = { who, page };
    this.pick = 0;
    this.typing = false;
    this.props.hold(page.holds ?? null);
    this.tell({ pick: 0, talk: { id: ++this.chatId, who, name: folk[who].name, text: page.says, replies: this.replies().map((r) => r.say) } });
  }
  private replies(): Reply[] {
    return this.chat ? this.chat.page.replies.filter((r) => this.knows(r.needs) && !(r.unless && memory.has(r.unless))) : [];
  }
  /** Without a cursor, replies are chosen with the walking keys or the wheel. */
  private browse(by: number) {
    const n = this.replies().length;
    if (n) this.tell({ pick: (this.pick = (this.pick + by + n) % n) });
  }
  /** The first press finishes what they're saying, the next one answers. */
  private reply() {
    if (!this.typing) return this.answer(this.pick);
    this.voice(1, false);
    this.tell({ hurry: this.chatId });
  }
  answer(i: number) {
    const r = this.replies()[i];
    if (!r || !this.chat) return;
    if (r.gives === "cap") { caps--; memory.add(`gave ${++given}`); this.sound.note(Math.min(8, given * 2)); }
    if (r.gives === "boot") { boot = false; this.sound.chime(); }
    if (r.sets) { memory.add(r.sets); if (r.sets === "sharp") this.sound.scrape(); if (r.sets.startsWith("gave")) this.sound.chime(); }
    if (r.to) this.open(this.chat.who, r.to);
    else this.leave();
  }
  leave() {
    if (!this.chat) return;
    const p = this.folks.people[this.chat.who];
    p.talking = p.speaking = false;
    this.chat = null;
    this.props.hold(null);
    this.aim.pitch = 0.26;
    this.tell({ talk: null });
  }
  /** Called as their words appear, one letter at a time. */
  voice(letter: number, more: boolean) {
    if (!this.chat) return;
    this.typing = this.folks.people[this.chat.who].speaking = more;
    if (letter % 3 === 0 && more) this.sound.speak(folk[this.chat.who].pitch);
  }

  // ---- controls ----

  /** Opens or folds away the whole map. */
  map(open = !this.chart?.open) {
    if (!this.chart || open === this.chart.open || (open && this.chat)) return;
    this.chart.open = open;
    this.tell({ map: open });
  }

  act(i: number) { this.sound.wake(); if (!this.deed || this.deed.tap) this.actions[i]?.run(); }

  /** Whether the mouse can steer the view here. */
  private get steers() { return !this.touch && "requestPointerLock" in this.canvas; }
  private get held() { return document.pointerLockElement === this.canvas; }
  private again = 0;
  /** Hides the mouse, and has it steer the view until Escape is pressed. */
  capture(retry = true) {
    clearTimeout(this.again);
    if (!this.steers || this.held) return;
    // Browsers refuse for about a second after Escape, so it asks once more. Older ones don't return a promise.
    const no = () => { if (retry && !this.closed) this.again = window.setTimeout(() => { if (!this.closed && document.hasFocus()) this.capture(false); }, 1300); };
    try { void Promise.resolve(this.canvas.requestPointerLock() as unknown).catch(no); } catch { no(); }
  }
  private turn(dx: number, dy: number, k: number) {
    this.cam.yaw -= dx * k;
    this.cam.pitch = clamp(this.cam.pitch + dy * k * 0.8, -0.12, 1.15);
    this.aim = { yaw: this.cam.yaw, pitch: this.cam.pitch };
    this.dragged = this.time;
  }

  private listen() {
    const on = { signal: this.gone.signal };
    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      this.sound.wake();
      if (e.code === "Escape") {
        clearTimeout(this.again);
        if (this.held) return document.exitPointerLock(); // in full screen, the browser may leave this to the page
      }
      else if (!e.repeat && /^(Key|Arrow|Space|Digit)/.test(e.code) && !(e.target as Element).closest?.("button, a")) this.capture();
      if (this.chat) {
        const n = Number(e.key);
        if (n >= 1 && n <= 4) this.answer(n - 1);
        if (e.key === "Escape") this.leave();
        if (e.repeat || (e.target as Element).closest?.("button, a")) return;
        if (e.code === "KeyW" || e.code === "ArrowUp") this.browse(-1);
        if (e.code === "KeyS" || e.code === "ArrowDown") this.browse(1);
        if (/^(KeyE|Enter|Space)$/.test(e.code)) { e.preventDefault(); this.reply(); }
        return;
      }
      if (/^(Arrow|Space)/.test(e.code) && !(e.target as Element).closest?.("button, a")) e.preventDefault();
      if (e.repeat) return;
      if (e.code === "KeyM") this.map();
      if (e.code === "Escape") this.map(false);
      this.keys.add(e.code);
      if (e.code === "Space" && !(e.target as Element).closest?.("button, a")) this.jump();
      const k = this.actions.findIndex((a) => `Key${a.key}` === e.code);
      if (k >= 0) this.act(k);
    }, on);
    window.addEventListener("keyup", (e) => this.keys.delete(e.code), on);
    window.addEventListener("blur", () => { this.keys.clear(); this.fingers.clear(); this.rest(); }, on);
    // The browsers inside other apps change size as they open, and don't always say so
    const watch = new ResizeObserver(() => { if (this.resize() && this.drawn) this.draw(); });
    watch.observe(this.host);
    this.gone.signal.addEventListener("abort", () => watch.disconnect());
    document.addEventListener("visibilitychange", () => {
      this.sound.pause(document.hidden);
      cancelAnimationFrame(this.frame);
      if (!document.hidden && !this.closed && this.drawn) { this.last = performance.now(); this.frame = requestAnimationFrame(this.loop); }
    }, on);

    const c = this.canvas;
    document.addEventListener("pointerlockchange", () => {
      if (this.held) (document.activeElement as HTMLElement | null)?.blur?.(); // or Space would press the last button he clicked
      else this.keys.clear();
      this.fingers.clear();
      this.tell({ free: !this.held });
    }, on);
    // Stops those same browsers from pulling the page down or swiping back mid-walk
    for (const type of ["touchstart", "touchmove"]) c.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { ...on, passive: false });
    c.addEventListener("touchend", () => this.sound.wake(), on); // iPhones only allow sound once a finger lifts
    c.addEventListener("contextmenu", (e) => e.preventDefault(), on);
    c.addEventListener("pointerdown", (e) => {
      this.sound.wake();
      const reading = this.chart?.open;
      this.map(false);
      if (e.pointerType === "mouse") {
        if (this.held) { if (e.button === 0 && !reading) { if (this.chat) this.reply(); else this.act(0); } return; }
        this.capture();
      }
      (document.activeElement as HTMLElement | null)?.blur?.();
      try { c.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
      const stick = e.pointerType !== "mouse" && e.clientX < window.innerWidth * 0.5 && ![...this.fingers.values()].some((f) => f.stick);
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, stick });
      if (stick && !this.chat) { this.knob.style.translate = `${e.clientX}px ${e.clientY}px`; this.knob.dataset.on = ""; }
    }, on);
    c.addEventListener("pointermove", (e) => {
      if (this.held) {
        // Some browsers report a wild leap now and then
        if (!this.chat && Math.hypot(e.movementX, e.movementY) < 400) this.turn(e.movementX, e.movementY, 0.0026);
        return;
      }
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      const dx = e.clientX - f.x;
      const dy = e.clientY - f.y;
      if (f.stick) {
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 52);
        this.stick = { x: (dx / d) * k, y: (dy / d) * k };
        (this.knob.firstElementChild as HTMLElement).style.translate = `${this.stick.x * 40}px ${this.stick.y * 40}px`;
        return;
      }
      f.x = e.clientX;
      f.y = e.clientY;
      this.turn(dx, dy, e.pointerType === "mouse" ? 0.0048 : 0.0068);
    }, on);
    const lift = (e: PointerEvent) => { const f = this.fingers.get(e.pointerId); this.fingers.delete(e.pointerId); if (f?.stick) this.rest(); };
    c.addEventListener("pointerup", lift, on);
    c.addEventListener("pointercancel", lift, on);
    c.addEventListener("wheel", (e) => { e.preventDefault(); if (this.chat) { if (this.time - this.rolled > 0.12 && e.deltaY) { this.rolled = this.time; this.browse(Math.sign(e.deltaY)); } return; } this.pulled = clamp(this.pulled * (1 + e.deltaY * 0.001), 0.55, 1.9); }, { ...on, passive: false });
    c.addEventListener("webglcontextlost", (e) => e.preventDefault(), on);
  }
  private rolled = 0;
  private rest() {
    this.stick = { x: 0, y: 0 };
    delete this.knob.dataset.on;
    (this.knob.firstElementChild as HTMLElement).style.translate = "0 0";
  }
  jump() {
    this.sound.wake();
    if (this.seat >= 0) return this.stand();
    if (this.air || this.deed || this.chat || this.fishing) return;
    this.vy = 4.3;
    this.air = true;
    this.sound.whoosh();
  }

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    const dpr = window.devicePixelRatio || 1;
    // Whole screen pixels per dot, so every dot is the same size
    const css = Math.min(w, h) < 560 ? 1.1 : clamp(h / 620, 1.5, 3);
    const { dots, smooth } = LEVELS[this.level];
    this.pixel = Math.max(1, Math.round(css * dpr) + dots);
    const cw = Math.ceil((w * dpr) / this.pixel);
    const ch = Math.ceil((h * dpr) / this.pixel);
    const key = [cw, ch, this.pixel, dpr, smooth].join();
    if (key === this.sized) return false;
    this.sized = key;
    this.renderer.setSize(cw, ch, false);
    this.lens.size(cw, ch, smooth);
    this.canvas.style.width = `${(cw * this.pixel) / dpr}px`;
    this.canvas.style.height = `${(ch * this.pixel) / dpr}px`;
    this.camera.aspect = cw / ch;
    this.camera.fov = w < h ? 58 : FOV;
    this.camera.updateProjectionMatrix();
    return true;
  }
  private sized = "";

  /** Watches how long frames take, and asks for less until they come quickly. */
  private judge(real: number) {
    const p = this.pace;
    if (p.settled || real > 0.25 || this.time < 1.5) return;
    // Only a steady run of late frames counts, not a hiccup from something else on the device
    if (real > 0.0225) { p.late++; p.took += real; }
    if (++p.n < 40) return;
    const late = p.late;
    const took = p.took / Math.max(1, late);
    p.n = p.late = p.took = 0;
    p.bad = late > 16 ? p.bad + 1 : 0;
    if (p.bad < 2) return;
    p.bad = 0;
    p.first ||= took;
    if (this.level < LEVELS.length - 1) this.level++;
    // Nothing helped, so the browser itself is holding the pace down (a phone saving its battery does this). Look good at that pace instead.
    else if (took > p.first * 0.88 && took < 0.036) { this.level = Math.min(this.level, 2); p.settled = true; }
    else p.settled = true;
    try { localStorage.setItem(FOUND, String(p.settled && this.level === 2 ? 0 : this.level)); } catch {}
    this.sky.sun.shadow.intensity = LEVELS[this.level].shadows ? 0.85 : 0;
    this.resize();
  }

  // ---- each moment ----

  private loop = (now: number) => {
    if (this.closed) return;
    this.frame = requestAnimationFrame(this.loop);
    const real = (now - this.last) / 1000;
    if (this.touch && real < 0.0105) return; // a steady 60 on fast phone screens, so they stay cool
    this.last = now;
    this.judge(real);
    this.step(Math.min(0.05, real));
    this.draw();
    if (this.drawn % 2) this.chart.draw(this.at, this.facing, this.cam.yaw, !!this.chat || (this.seat >= 0 && !this.chart.open));
  };

  private step(dt: number) {
    this.time += dt;
    shared.uTime.value = this.time;
    const s = this.stage;
    s.dt = dt;
    s.time = this.time;
    for (let i = this.later.length - 1; i >= 0; i--) if ((this.later[i].t -= dt) <= 0) this.later.splice(i, 1)[0].run();

    this.walk(dt);
    s.speed = this.speed;
    for (const p of Object.values(this.folks.people)) p.step(s);
    this.folks.duchess.step(s);
    if (this.carrying) {
      const hen = this.carrying.hen.root;
      this.carrying.at.copy(this.at);
      this.knight.chest.updateWorldMatrix(true, false);
      hen.position.copy(this.knight.chest.localToWorld(new THREE.Vector3(0, 0.02, 0.37)));
      hen.rotation.y = this.facing + 0.5;
    }
    if (this.dog.carrying) this.props.hide("stick");
    this.dog.step(s, this.seat >= 0 ? new THREE.Vector3(-1.5, 0, -1.75) : null, this.facing);
    for (const d of this.deer) d.step(s);
    this.billet.step(dt);
    this.pleased -= Math.sign(this.pleased) * Math.min(Math.abs(this.pleased), dt);
    this.cat.tail.rotation.y = this.pleased < 0 ? Math.sin(this.time * 26) * 0.5 : Math.max(0, Math.sin(this.time * (this.pleased > 0 ? 3 : 1.4))) ** 6 * 0.7;
    this.cat.head.rotation.x += ((this.pleased > 0 ? -0.38 : 0.1) + Math.sin(this.time * 0.9) * 0.04 - this.cat.head.rotation.x) * ease(8, dt);
    this.cat.head.rotation.z += ((this.pleased > 0 ? Math.sin(this.time * 4) * 0.22 : 0) - this.cat.head.rotation.z) * ease(6, dt);
    this.swing *= Math.exp(-dt * 0.5);
    this.built.bell.rotation.x = Math.sin(this.time * 5.4) * 0.6 * this.swing;
    this.built.rope.position.y = ROPE[1] - (this.deed && this.haul ? this.haul(this.deed.t) * 0.42 : 0);
    this.built.rope.rotation.x = -this.built.bell.rotation.x * 0.9; // it hangs straight, more or less
    this.passing();

    this.drift(dt);
    this.follow(dt);
    shared.uWalker.value.copy(this.at);
    const { hour } = moment();
    this.sky.set(hour, this.camera.position, this.at, this.water);
    this.wings.step(this.time, dt, this.sky.night, this.at);
    this.burn(dt);
    this.choose();
    const wet = Math.max(0, toWater(this.at.x, this.at.z));
    this.sound.air(this.time, { fire: this.fire.lit * clamp(1 - Math.hypot(this.at.x, this.at.z) / 13, 0, 1), stream: clamp(1 - wet / 15, 0, 1) ** 1.5, night: this.sky.night });
  }

  /** Things people remark on as he goes by. */
  private passing() {
    const { people, hens } = this.folks;
    if (this.speed > 4.4 && this.land.planks(this.at.x, this.at.z) !== null && this.at.x > 15) this.call("dock");
    for (const h of hens) if (h.scared) { h.scared = false; if (this.speed > 3.6 && people.wren.at.distanceTo(this.at) < 9) this.call("hens"); }
    const [x, z] = this.coals;
    if (this.speed > 0.6 && Math.hypot(x - this.at.x, z - this.at.z) < 1.9) this.call("sparks");
  }
  private coals = yard("smith", HEARTH[0], HEARTH[2]);

  private walk(dt: number) {
    const k = this.keys;
    let x = this.stick.x + (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    let y = this.stick.y + (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0);
    const push = Math.min(1, Math.hypot(x, y));
    if (push > 0.25 && !this.deed && !this.chat) {
      if (this.seat >= 0) this.stand();
      if (this.fishing) this.stopFishing();
    }
    const free = this.seat < 0 && !this.deed && !this.chat && !this.fishing;
    if (!free || push < 0.12) x = y = 0;
    const run = k.has("ShiftLeft") || k.has("ShiftRight") || Math.hypot(this.stick.x, this.stick.y) > 0.94;
    const wading = !this.air && this.land.height(this.at.x, this.at.z) < WATER - 0.12;
    const top = (run ? 6 : 3.1) * (wading ? 0.6 : 1) * (this.carrying ? 0.85 : 1);
    const goal = x || y ? top * push : 0;
    this.speed += (goal - this.speed) * ease(goal ? 9 : 13, dt);

    if (x || y) {
      const way = Math.atan2(x, y) + this.cam.yaw; // which way that is on the ground
      this.facing += turnTo(this.facing, way) * ease(11, dt);
      this.want = null;
      // The view swings round gently behind him, unless you're looking somewhere yourself
      if (this.time - this.dragged > 0.9 || this.touch) this.cam.yaw -= (x / (push || 1)) * dt * 0.95 * (this.fingers.size > 1 ? 0 : 1);
      this.aim.yaw = this.cam.yaw;
      this.walkedFar += this.speed * dt;
      if (this.walkedFar > 5 && this.walkedFar - this.speed * dt <= 5) this.tell({ walked: true });
    } else if (this.want !== null) {
      this.facing += turnTo(this.facing, this.want) * ease(9, dt);
      if (Math.abs(turnTo(this.facing, this.want)) < 0.02) this.want = null;
    }

    if (this.speed > 0.05 && free) this.go(Math.sin(this.facing) * this.speed * dt, Math.cos(this.facing) * this.speed * dt);

    const floor = this.seat >= 0 ? this.land.soil(this.at.x, this.at.z) : this.fishing ? DOCK.y : this.land.height(this.at.x, this.at.z);
    if (this.seat >= 0) {
      const [sx, sz] = SEATS[this.seat];
      this.at.x += (sx - this.at.x) * ease(9, dt);
      this.at.z += (sz - this.at.z) * ease(9, dt);
    }
    if (this.deed?.where) { this.at.set(...this.deed.where(this.deed.t)); this.air = false; }
    else if (this.air) {
      this.vy -= 12.5 * dt;
      this.at.y += this.vy * dt;
      if (this.at.y <= floor && this.vy < 0) { this.air = false; this.at.y = floor; this.foot(1.3); this.squash = 0.12; this.going = 0; }
    } else if (this.at.y - floor > 0.5) { this.air = true; this.vy = 0; } // off the edge of something
    else this.at.y += (floor - this.at.y) * ease(20, dt);

    // What his body is doing
    let pose: Pose;
    let rate = 12;
    const deed = this.deed;
    if (deed) {
      const before = deed.t;
      deed.t += dt;
      for (const m of deed.marks ?? []) if (m.t > before && m.t <= deed.t) m.run();
      pose = deed.pose(deed.t);
      rate = deed.rate ?? 9;
      this.prizePath?.(deed.t);
      this.blade?.(deed.t);
      if (deed.t >= deed.long && this.deed === deed) { this.deed = this.prizePath = this.haul = null; this.props.hold(null); deed.done?.(); }
    } else if (this.seat >= 0) { pose = this.seated(); rate = 8; }
    else if (this.fishing) { pose = this.fish(dt); rate = 7; }
    else if (this.air) { pose = { Rx: -0.7, Rk: 0.95, Lx: 0.25, Lk: 0.5, rx: 0.5, lx: -0.7, re: -0.6, le: -0.7, lean: 0.12, rz: -0.35, lz: 0.35 }; rate = 13; }
    else {
      const much = clamp(this.speed / 2.4, 0, 1);
      const fast = clamp((this.speed - 3) / 3, 0, 1);
      const before = Math.floor(this.phase / Math.PI);
      this.phase += (this.speed * dt * Math.PI * 2) / strideLength(fast, much);
      if (Math.floor(this.phase / Math.PI) !== before && this.speed > 0.8) this.foot(0.5 + fast * 0.5);
      pose = stride(this.phase, fast, much);
      const still = 1 - much;
      pose.lean = (pose.lean ?? 0) + Math.sin(this.time * 1.6) * 0.012 * still;
      pose.look = Math.sin(this.time * 0.37) * 0.24 * still;
      pose.lx = (pose.lx ?? 0) + 0.24 * still;
      pose.le = (pose.le ?? 0) - 0.62 * still; // hand resting on the hilt
      // Quick enough that his feet stay where they land, once he's into his stride
      this.going = clamp(this.going + dt * 4 * (much > 0.2 ? 1 : -1), 0, 1);
      rate = mix(14, 70, this.going);
      pose.drop = (pose.drop ?? 0) + this.squash;
      if (this.squash > 0.01) for (const k of ["Rx", "Lx"] as const) { pose[k] = (pose[k] ?? 0) - this.squash * 4; pose[k === "Rx" ? "Rk" : "Lk"] = (pose[k === "Rx" ? "Rk" : "Lk"] ?? 0) + this.squash * 8; pose[k === "Rx" ? "Rf" : "Lf"] = (pose[k === "Rx" ? "Rf" : "Lf"] ?? 0) - this.squash * 4; }
      pose.lean = (pose.lean ?? 0) + clamp((goal - this.speed) * 0.05, -0.16, 0.16); // into the start, back on the stop
      if (this.chat) {
        const p = this.folks.people[this.chat.who];
        const low = p.headHeight - this.at.y;
        pose.nod = clamp((1.55 - low) * 0.42, -0.1, 0.45);
        pose.look = 0;
        rate = 8;
        if (this.props.held) Object.assign(pose, { rx: -0.85, re: -0.75, rz: 0.16 }); // holds it out to them
      }
    }
    if (this.carrying && !deed) Object.assign(pose, { rx: -0.95, lx: -0.95, re: -1.05, le: -1.05, rz: 0.3, lz: -0.3, twist: 0 });
    this.knight.pose(pose, dt, rate);
    this.knight.root.position.copy(this.at);
    this.props.step(this.knight, this.facing, deed?.t ?? 0, dt);
    this.squash *= Math.exp(-dt * 9);
    // He leans into a turn, more the faster he's going
    const swerve = dt > 0 ? turnTo(this.faced, this.facing) / dt : 0;
    this.faced = this.facing;
    this.bank += (clamp(swerve * this.speed * -0.011, -0.2, 0.2) - this.bank) * ease(7, dt);
    this.knight.root.rotation.set(0, this.facing, this.air ? 0 : this.bank);
    this.knight.drape(this.time, this.air ? 3 : this.speed, this.seat >= 0 || !!this.fishing, dt);
    this.tackle.step(this.stage, this.fishing ? (this.fishing.state === "cast" ? clamp((this.fishing.t - 0.45) / 0.6, 0, 1) : this.deed ? 0.15 : 1) : 0);
  }

  private fish(dt: number): Pose {
    const f = this.fishing!;
    f.t += dt;
    const base: Pose = { ...sitting(0.76, -1.5, 1.4), lx: -0.7, le: -0.7, lz: -0.3, rx: -0.55, re: -0.75, rw: 0.72, nod: 0.14 };
    if (f.state === "cast") {
      if (f.t > 1.05) { f.state = "wait"; f.t = 0; this.water.ripple(28.2, 16.2, 1); this.sound.plop(1); }
      return f.t < 0.45 ? { ...base, rx: -2.3, re: -1.2, rw: 0.2 } : base;
    }
    this.tackle.under = 0;
    if (f.state === "wait") {
      const teasing = f.t > f.bite * 0.55 && f.t < f.bite * 0.55 + 0.35;
      if (teasing) this.tackle.under = 0.035;
      if (f.t > f.bite) { f.state = "bite"; f.t = 0; this.sound.plop(1.6); this.water.ripple(28.2, 16.2, 1.4); }
    } else if (f.state === "fight") {
      const run = this.running(f.t);
      const { drag } = this.tackle;
      const k = ease(run ? 5 : 2, dt);
      drag.x += ((run ? Math.sin(this.time * 2.3) * 1.5 : 0.3) - drag.x) * k;
      drag.z += ((run ? Math.cos(this.time * 1.7) * 1.3 : 0) - drag.z) * k;
      this.tackle.under = run ? 0.15 : 0.08;
      if (Math.random() < dt * (run ? 9 : 2)) this.water.ripple(28.2 + drag.x, 16.2 + drag.z, 0.9);
      if (run && Math.random() < dt * 14) this.motes.add({ x: 28.2 + drag.x, y: WATER, z: 16.2 + drag.z, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 2, size: 0.045, life: 0.6, color: "#d5e4ea", fall: 7 });
      if (f.t > 15) { Object.assign(f, { state: "wait", t: 0, bite: 3 + Math.random() * 4 }); drag.x = drag.z = 0; this.say("Gone. He was only being polite."); }
      return { ...base, rx: run ? -0.95 : -0.6, rw: run ? 0.35 : 0.72, lean: run ? 0.16 + Math.sin(this.time * 21) * 0.02 : -0.16, lx: -0.95 };
    } else {
      this.tackle.under = 0.13 + Math.sin(this.time * 30) * 0.04;
      if (Math.random() < dt * 5) this.water.ripple(28.2, 16.2, 0.8);
      if (f.t > 1.7) { f.state = "wait"; f.t = 0; f.bite = 3 + Math.random() * 5; this.say("Gone. It will be back."); }
      return { ...base, rx: -0.75 + Math.sin(this.time * 24) * 0.05, lean: -0.06 };
    }
    return base;
  }

  private foot(hard: number) {
    if (this.time - this.stepped < 0.12) return;
    this.stepped = this.time;
    const { x, y, z } = this.at;
    const wet = this.land.height(x, z) < WATER - 0.04;
    this.sound.step(wet ? "water" : this.land.planks(x, z) !== null ? "wood" : "grass", hard);
    if (wet) {
      this.water.ripple(x, z, 0.7);
      for (let i = 0; i < 5; i++) this.motes.add({ x, y: WATER, z, vx: (Math.random() - 0.5) * 1.6, vy: 0.8 + Math.random() * 1.3 * hard, vz: (Math.random() - 0.5) * 1.6, size: 0.04, life: 0.5, color: "#d5e4ea", fall: 7 });
    } else if (hard > 0.8) for (let i = 0; i < 4; i++) this.motes.add({ x, y: y + 0.04, z, vx: (Math.random() - 0.5) * 0.8, vy: 0.3 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.8, size: 0.09, grow: 0.12, life: 0.55, color: "#8a7a5c", alpha: 0.4, drag: 2 });
  }

  /** Moves him, sliding along whatever is in the way. */
  private go(dx: number, dz: number) {
    const deep = (x: number, z: number) => this.land.height(x, z) < -1.62;
    const p = this.at;
    let x = p.x + dx;
    let z = p.z + dz;
    if (deep(x, z)) { if (!deep(x, p.z)) z = p.z; else if (!deep(p.x, z)) x = p.x; else return; }
    for (const t of this.trunks) {
      const ox = x - t.x;
      const oz = z - t.z;
      const r = t.r + RADIUS;
      const d = ox * ox + oz * oz;
      if (d >= r * r || d === 0) continue;
      const k = r / Math.sqrt(d);
      x = t.x + ox * k;
      z = t.z + oz * k;
    }
    for (const w of this.built.walls) {
      const c = Math.cos(w.a);
      const s = Math.sin(w.a);
      const ox = x - w.x;
      const oz = z - w.z;
      const u = ox * c - oz * s;
      const v = ox * s + oz * c;
      const eu = w.w + RADIUS - Math.abs(u);
      const ev = w.d + RADIUS - Math.abs(v);
      if (eu <= 0 || ev <= 0) continue;
      const nu = eu < ev ? Math.sign(u) * (w.w + RADIUS) : u;
      const nv = eu < ev ? v : Math.sign(v) * (w.d + RADIUS);
      x = w.x + nu * c + nv * s;
      z = w.z - nu * s + nv * c;
    }
    const r = Math.hypot(x, z);
    if (r > EDGE) { x *= EDGE / r; z *= EDGE / r; }
    if (deep(x, z)) return;
    p.x = x;
    p.z = z;
  }

  /** Smoke, sparks, leaves, fireflies, and the skipping stone. */
  private drift(dt: number) {
    const often = (rate: number) => Math.random() < rate * dt;
    const near = (x: number, z: number, d: number) => (x - this.at.x) ** 2 + (z - this.at.z) ** 2 < d * d;
    this.built.smoke.forEach((p) => {
      if (near(p.x, p.z, 55) && often(3.2)) this.motes.add({ x: p.x, y: p.y, z: p.z, vx: 0.18, vy: 0.75, vz: 0.05, size: 0.35, grow: 1.5, life: 5.5, color: this.sky.night > 0.5 ? "#59606e" : "#c9ccce", wander: 0.55, alpha: 0.5 });
    });
    const y0 = this.land.soil(0, 0);
    if (near(0, 0, 40) && this.fire.lit > 0.4) {
      if (often(9)) this.motes.add({ x: (Math.random() - 0.5) * 0.5, y: y0 + 0.6, z: (Math.random() - 0.5) * 0.5, vx: (Math.random() - 0.5) * 0.5, vy: 0.9 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.5, size: 0.03, life: 1.2 + Math.random() * 2, color: Math.random() > 0.4 ? "#ffb04a" : "#ff6a20", wander: 4.5, drag: 0.25 });
      if (often(2.6)) this.motes.add({ x: 0, y: y0 + 1.35, z: 0, vx: 0.12, vy: 0.8, size: 0.2, grow: 1.1, life: 4, color: this.sky.night > 0.5 ? "#6a625f" : "#a9a8a6", wander: 0.8, alpha: 0.3 });
    } else if (this.fire.out && near(0, 0, 25) && often(3)) this.motes.add({ x: 0, y: y0 + 0.3, z: 0, vy: 0.55, size: 0.12, grow: 0.6, life: 3, color: "#8f949c", wander: 0.8, alpha: 0.4 });
    const a = Math.random() * 6.28;
    const r = 2 + Math.random() * 13;
    const x = this.at.x + Math.cos(a) * r;
    const z = this.at.z + Math.sin(a) * r;
    if (this.sky.night > 0.5 && often(7)) this.motes.add({ x, y: this.land.height(x, z) + 0.3 + Math.random() * 1.4, z, size: 0.05, life: 1.6 + Math.random() * 2.6, color: "#d9ff7e", wander: 2.2, vy: 0.08, drag: 0.8 });
    if (this.sky.night < 0.5 && often(2.4)) this.motes.add({ x, y: this.land.height(x, z) + 4 + Math.random() * 3, z, vx: 0.4, vy: -0.6, size: 0.075, life: 7, color: ["#a4b04e", "#c98f3a", "#7f9a45"][Math.floor(Math.random() * 3)], wander: 3.4, drag: 0.6, fall: 0.35, floor: this.land.height(x, z) + 0.02 });

    const k = this.skip;
    if (!k) return;
    k.vy -= 9 * dt;
    k.x += Math.sin(k.a) * k.v * dt;
    k.z += Math.cos(k.a) * k.v * dt;
    k.y += k.vy * dt;
    this.pebble.position.set(k.x, k.y, k.z);
    this.pebble.rotation.y += dt * 20;
    if (k.y > WATER || k.vy > 0) return;
    this.water.ripple(k.x, k.z, 1);
    this.sound.plop(1 - k.hops * 0.1);
    k.y = WATER;
    k.v *= 0.8;
    k.vy = 1.75 * 0.86 ** k.hops;
    k.hops++;
    if (--k.left > 0 && toWater(k.x, k.z) < 0) return;
    this.skip = null;
    this.pebble.visible = false;
    const count = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"][k.hops];
    const record = k.hops > best && best > 0;
    best = Math.max(best, k.hops);
    if (k.hops === 9 && !memory.has("nine")) { memory.add("nine"); this.sound.chime(); this.say("Nine. There you are, brother.", 400); this.call("nine", 4.6); }
    else this.say(throws === 1 ? `${count}. My brother once did nine.` : record ? `${count}. That's my best.` : `${count}.`, 400);
  }

  private burn(dt: number) {
    const f = this.fire;
    f.lit += ((f.out ? 0 : 1) - f.lit) * ease(f.out ? 5 : 1.6, dt);
    f.flare *= Math.exp(-dt * 0.9);
    this.flames.step(this.time, this.camera.position);
    const waver = 0.86 + Math.sin(this.time * 9.1) * 0.05 + Math.sin(this.time * 23) * 0.04 + Math.sin(this.time * 3.3) * 0.05;
    const night = this.sky.night;
    f.card.visible = f.lit > 0.05;
    f.card.scale.setScalar(f.lit * (1 + f.flare * 0.5));
    f.light.intensity = (mix(9, 30, night) * waver + f.flare * 26) * f.lit;
    f.halo.power = (0.6 + f.flare * 0.5) * f.lit;
    for (const l of this.lamps) l.light.intensity = l.power * mix(l.day, 1, night) * (0.9 + Math.sin(this.time * 7 + l.seed) * 0.06 + Math.sin(this.time * 17 + l.seed) * 0.04);
    this.lantern.intensity = 2.6 * night;
    for (const c of this.candles) if (c.lit) c.flame.scale.set(1, 0.9 + Math.sin(this.time * 12 + c.flame.position.x * 30) * 0.18, 1);
    this.halos.step(night, this.time);
  }

  private follow(dt: number) {
    const tall = this.camera.aspect < 1;
    const goal = new THREE.Vector3(this.at.x, this.at.y + 1.42, this.at.z);
    let dist = (tall ? 5.6 : 5) * this.pulled;
    if (this.chat) {
      const p = this.folks.people[this.chat.who];
      goal.set(mix(this.at.x, p.at.x, 0.66), mix(this.at.y + 1.5, p.headHeight, 0.66) - (tall ? 0.62 : 0.34), mix(this.at.z, p.at.z, 0.66));
      dist = tall ? 4.5 : 3.7;
      if (!tall && innerHeight <= 500) goal.add(new THREE.Vector3(Math.cos(this.cam.yaw), 0, -Math.sin(this.cam.yaw)).multiplyScalar(1.35)); // the words are on the right
    } else if (this.seat >= 0) {
      goal.set(this.at.x * 0.55, this.at.y + 0.98, this.at.z * 0.55);
      dist = (tall ? 8.2 : 5.6) * mix(0.8, 1, this.pulled);
      this.pulled += (1 - this.pulled) * ease(0.6, dt) * (this.pulled < 1 ? 1 : 0);
    } else if (this.fishing) {
      goal.set(this.at.x + 1.2, this.at.y + 0.55, this.at.z + 0.35);
      dist = tall ? 6.4 : 5;
    }
    const steering = this.time - this.dragged < 0.6;
    if (!steering && (this.chat || this.seat >= 0 || this.fishing || this.deed?.watch)) {
      this.cam.yaw += turnTo(this.cam.yaw, this.aim.yaw) * ease(3, dt);
      this.cam.pitch += (this.aim.pitch - this.cam.pitch) * ease(3, dt);
    } else if (!steering && this.time - this.dragged > 2.5 && this.speed > 1) this.cam.pitch += (0.26 - this.cam.pitch) * ease(0.7, dt);
    this.cam.look.lerp(goal, ease(this.speed > 1 ? 11 : 4.5, dt));

    // Keep out of the ground and out of houses
    const dir = new THREE.Vector3(Math.sin(this.cam.yaw) * Math.cos(this.cam.pitch), Math.sin(this.cam.pitch), Math.cos(this.cam.yaw) * Math.cos(this.cam.pitch));
    const clear = this.clear(this.cam.look, this.cam.yaw, this.cam.pitch, dist);
    this.cam.dist += (clear - this.cam.dist) * ease(clear < this.cam.dist ? 14 : 3, dt);
    const eye = this.camera.position.copy(this.cam.look).addScaledVector(dir, this.cam.dist);
    eye.y = Math.max(eye.y, this.land.height(eye.x, eye.z) + 0.35, WATER + 0.3);
    if (this.shake > 0.004) { eye.y += Math.sin(this.time * 70) * this.shake * 0.25; this.shake *= Math.exp(-dt * 11); }
    this.camera.lookAt(this.cam.look);
    this.camera.updateMatrixWorld();
    // Leaves and walls thin out in front of him
    shared.uFocus.value.set(this.at.x, this.at.y + (this.seat >= 0 ? 0.8 : 1.1), this.at.z).applyMatrix4(this.camera.matrixWorldInverse);
    if (this.seat >= 0 || this.knight.drawn.visible) shared.uFocus.value.z = 1; // nothing to see through from here
  }

  /** How far back the view can go before it's inside a house. */
  private clear(look: THREE.Vector3, yaw: number, pitch: number, dist: number) {
    const [dx, dy, dz] = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    for (let d = 0.6; d <= dist; d += 0.2) {
      const [x, y, z] = [look.x + dx * d, look.y + dy * d, look.z + dz * d];
      for (const w of this.built.walls) {
        if (w.w < 1.9 || y > this.land.soil(w.x, w.z) + 4.2) continue;
        const [ox, oz] = [x - w.x, z - w.z];
        if (Math.abs(ox * Math.cos(w.a) - oz * Math.sin(w.a)) < w.w + 0.55 && Math.abs(ox * Math.sin(w.a) + oz * Math.cos(w.a)) < w.d + 0.6) return Math.max(0.9, d - 0.25);
      }
    }
    return dist;
  }

  /** What can be done from here. The nearest thing wins. */
  private choose() {
    const list: Action[] = [];
    if (this.deed?.tap) list.push({ key: "E", label: this.deed.tap.label(), run: this.deed.tap.run });
    else if (this.deed || this.chat || this.air) { /* busy */ }
    else if (this.seat >= 0) {
      list.push({ key: "E", label: "Stand up", run: () => this.stand() });
      list.push(this.fire.out ? { key: "F", label: "Light the fire", run: () => this.light() } : { key: "F", label: "Put out the fire", run: () => this.douse() });
      if (!moment().turning) list.push({ key: "R", label: `Rest until ${nextTheme()}`, run: () => turnEarth() });
      list.push({ key: "Q", label: "Think", run: () => this.think() });
    } else if (this.fishing) list.push({ key: "E", label: this.fishing.state === "fight" ? (this.running(this.fishing.t) ? "Let him run" : "Pull!") : this.fishing.state === "bite" ? "Pull!" : "Pull", run: () => this.pull() }, { key: "Q", label: "Stop fishing", run: () => this.stopFishing() });
    else if (this.carrying) {
      const wren = this.folks.people.wren;
      const near = this.at.distanceTo(wren.at) < 2.8;
      const { duchess } = this.folks;
      if (near && this.carrying === duchess && !memory.has("hen home")) list.push({ key: "E", label: "Give Duchess to Wren", run: () => this.release(true) });
      else {
        list.push({ key: "E", label: "Put her down", run: () => this.release(false) });
        if (near && this.carrying !== duchess) list.push({ key: "F", label: "Show Wren", run: () => { const name = this.carrying!.name.toLowerCase(); this.release(false); this.speakTo("wren", name); } });
      }
    } else {
      const found: (Action & { score: number; talk: boolean })[] = [];
      const consider = (x: number, z: number, reach: number, label: () => string | null, run: () => void, bias = 0, talk = false) => {
        const dx = x - this.at.x;
        const dz = z - this.at.z;
        const d = Math.hypot(dx, dz);
        if (d > reach) return;
        const score = d + Math.abs(turnTo(this.facing, Math.atan2(dx, dz))) * 0.45 - bias;
        const words = label();
        if (words) found.push({ key: "E", label: words, run, score, talk });
      };
      for (const p of Object.values(this.folks.people) as Person[]) consider(p.at.x, p.at.z, p.id === "wren" ? 2.4 : 2.3, () => `Talk to ${p.name}`, () => this.speakTo(p.id), 0.7, true);
      for (const t of this.things) consider(t.x, t.z, t.reach, t.label, t.run);
      const dog = memory.has("heard wren dog") ? "Pet Bracken" : "Pet the dog";
      consider(this.dog.at.x, this.dog.at.z, 1.35, () => (this.dog.busy ? null : dog), () => {
        this.face(this.dog.at.x, this.dog.at.z);
        const first = !this.dog.friend;
        this.dog.pet(this.stage);
        memory.add("dog");
        this.perform({ long: 1.6, pose: (t) => ({ lean: 0.62, drop: 0.3, Rx: -1, Lx: -0.5, Rk: 1.45, Lk: 1.15, rx: -0.85 + Math.sin(t * 9) * 0.1, re: -0.1 }) });
        if (first) this.say("Come along, then.", 900);
      }, 0.1);
      for (const h of this.folks.hens) consider(h.at.x, h.at.z, 1.2, () => (h === this.folks.duchess && memory.has("asked hen") ? "Pick up Duchess" : "Pick up the hen"), () => this.lift(h), -0.1);
      found.sort((a, b) => a.score - b.score);
      const [pick] = found;
      if (pick) list.push(pick);
      // Someone standing by doesn't hide what there is to do, nor the other way round
      const other = pick && found.find((f) => f.talk !== pick.talk);
      if (other) list.push({ ...other, key: "F" });
      if (pick?.label === dog && !other && this.dog.friend) list.push({ key: "F", label: "Throw a stick", run: () => this.throwStick() });
    }
    this.actions = list;
    const key = list.map((a) => a.key + a.label).join("|");
    if (key === this.shown) return;
    this.shown = key;
    this.tell({ actions: list.map(({ key: k, label }) => ({ key: k, label })) });
  }
  private thought = 0;
  private think() { this.say(lines.thoughts[this.thought++ % lines.thoughts.length]); }

  private draw() {
    const level = LEVELS[this.level];
    const { camera, sky } = this;
    // The view opens up a little as he runs
    this.wide += (clamp((this.speed - 3.4) / 2.6, 0, 1) - this.wide) * ease(3, this.stage.dt);
    const fov = (camera.aspect < 1 ? 58 : FOV) + this.wide * 5;
    if (Math.abs(fov - camera.fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
    shared.uReach.value = level.reach;
    shared.uSun.value.copy(sky.toward).transformDirection(camera.matrixWorldInverse);
    shared.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    this.forest.look(camera, this.at, level.reach);
    this.motes.step(this.stage.dt, this.lens.target.height / (2 * Math.tan((camera.fov * Math.PI) / 360)), sky.fog);
    this.renderer.info.reset();
    this.renderer.shadowMap.needsUpdate = this.drawn === 0 || (level.shadows > 0 && this.drawn % level.shadows === 0);
    this.drawn++;
    this.renderer.setRenderTarget(this.lens.target);
    this.renderer.render(this.scene, camera);
    this.lens.show(level.rich, camera, sky.toward, shared.uSunTint.value, sky.night);
  }

  close() {
    this.closed = true;
    clearTimeout(this.again);
    if (this.held) document.exitPointerLock();
    cancelAnimationFrame(this.frame);
    this.gone.abort();
    this.sound.close();
    this.chart?.close();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const p of [m.material].flat()) p?.dispose?.();
    });
    this.lens.close();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
