import type { Built } from "./huts";
import type { Trunk } from "./flora";
import { clamp } from "./kit";
import { BRIDGE, DOCK, EDGE, FIRE, GLADE, type Land, SHRINE, SIZE, toWater, WELL } from "./land";

type Mark = { x: number; z: number };
type Soul = { name: string; at: Mark };

const SPAN = EDGE + 5; // metres from the middle to the rim of the whole map
const SHARP = 2; // dots per metre
const NEAR = 27; // metres from the knight to the rim of the small one
const INK = "#14161d";
const CREAM = "#f6efdc";
const EMBER = "#ff9a3c";
const BESIDE: Record<string, number> = { Tobb: -1, Wren: 1, Well: -1, Campfire: 1 };

/** The map in the corner. It turns with the view, so ahead is always up. Opened, it shows the whole forest, north up. */
export class Chart {
  open = false;
  private picture = document.createElement("canvas");
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private size = 0; // in CSS pixels
  private watch: ResizeObserver;
  private shown = false;
  private drawn = "";
  private font: string;

  constructor(private host: HTMLElement, land: Land, trees: Trunk[], built: Built, private souls: Soul[]) {
    this.canvas = host.querySelector("canvas")!;
    this.ctx = this.canvas.getContext("2d")!;
    this.font = getComputedStyle(document.body).fontFamily;
    this.survey(land, trees, built);
    this.watch = new ResizeObserver(() => this.fit());
    this.watch.observe(host);
    this.fit();
  }

  /** Draws the forest from above, once. */
  private survey(land: Land, trees: Trunk[], built: Built) {
    const N = (this.picture.width = this.picture.height = SPAN * 2 * SHARP);
    const ctx = this.picture.getContext("2d")!;
    ctx.scale(SHARP, SHARP);
    ctx.translate(SPAN, SPAN);
    ctx.filter = "brightness(1.15) saturate(0.8)"; // where it isn't supported, the map is only a little darker
    ctx.drawImage(land.picture, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
    ctx.filter = "none";

    const M = SPAN * 2;
    const water = document.createElement("canvas");
    water.width = water.height = M;
    const wet = water.getContext("2d")!;
    const img = wet.createImageData(M, M);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const [x, z] = [i + 0.5 - SPAN, j + 0.5 - SPAN];
      if (Math.hypot(x, z) > SPAN + 1) continue;
      const k = clamp(0.7 - toWater(x, z), 0, 1);
      if (k) img.data.set([92, 146, 172, k * 255], (j * M + i) * 4);
    }
    wet.putImageData(img, 0, 0);
    ctx.drawImage(water, -SPAN, -SPAN);

    for (const [color, r, up] of [["#26351f", 1.25, 0], ["#4c6a37", 0.8, 0.3]] as const) {
      ctx.fillStyle = color;
      for (const t of trees) {
        if (Math.hypot(t.x, t.z) > SPAN) continue;
        ctx.beginPath();
        ctx.arc(t.x - up, t.z - up, r, 0, 7);
        ctx.fill();
      }
    }
    const slab = (x: number, z: number, w: number, d: number, a: number, color: string) => {
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(-a);
      ctx.fillStyle = INK;
      ctx.fillRect(-w - 0.4, -d - 0.4, w * 2 + 0.8, d * 2 + 0.8);
      ctx.fillStyle = color;
      ctx.fillRect(-w, -d, w * 2, d * 2);
      ctx.restore();
    };
    for (const deck of [DOCK, BRIDGE]) slab(deck.x, deck.z, deck.wide / 2, deck.long / 2, deck.a, "#b58d5c");
    for (const w of built.walls) if (Math.min(w.w, w.d) > 1.2) slab(w.x, w.z, w.w, w.d, w.a, "#a8623f");
    for (const s of [WELL, SHRINE, GLADE]) {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(s.x, s.z, 1.5, 0, 7); ctx.fill();
      ctx.fillStyle = "#b9b7ae";
      ctx.beginPath(); ctx.arc(s.x, s.z, 1.05, 0, 7); ctx.fill();
    }
    // The hills around it fall away into the dark
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const rim = ctx.createRadialGradient(N / 2, N / 2, (EDGE - 6) * SHARP, N / 2, N / 2, SPAN * SHARP);
    rim.addColorStop(0, `${INK}00`);
    rim.addColorStop(1, INK);
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, N, N);
  }

  private fit() {
    const size = this.host.clientWidth;
    if (!size) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.size = size;
    this.canvas.width = this.canvas.height = Math.round(size * dpr);
    this.drawn = "";
  }

  /** `yaw` is where the view looks from, `facing` where he does. */
  draw(at: Mark, facing: number, yaw: number, away: boolean) {
    const shown = !away;
    if (shown !== this.shown) this.host.toggleAttribute("data-on", (this.shown = shown));
    if (!shown || !this.size) return;
    const turn = this.open ? 0 : yaw;
    const now = [this.open, at.x.toFixed(1), at.z.toFixed(1), facing.toFixed(2), turn.toFixed(2)].join() + this.souls.map((s) => (s.at.x + s.at.z).toFixed(1));
    if (now === this.drawn) return;
    this.drawn = now;

    const { ctx, size, open } = this;
    const mid = size / 2;
    const zoom = mid / (open ? SPAN : NEAR);
    const [ox, oz] = open ? [0, 0] : [at.x, at.z];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const place = (p: Mark): [number, number] => {
      const [x, z] = [(p.x - ox) * zoom, (p.z - oz) * zoom];
      return [x * c - z * s, x * s + z * c];
    };
    const k = this.canvas.width / size;
    ctx.setTransform(k, 0, 0, k, k * mid, k * mid);
    ctx.fillStyle = INK;
    ctx.fillRect(-mid, -mid, size, size);
    ctx.save();
    ctx.rotate(turn);
    ctx.drawImage(this.picture, (-SPAN - ox) * zoom, (-SPAN - oz) * zoom, SPAN * 2 * zoom, SPAN * 2 * zoom);
    ctx.restore();

    ctx.lineJoin = "round";
    const dot = (p: Mark, color: string, r: number) => {
      let [x, y] = place(p);
      const d = Math.hypot(x, y);
      const most = mid - r - 4;
      const far = d > most; // too far to show, so it waits at the rim, pointing the way
      if (far) { x *= most / d; y *= most / d; }
      ctx.beginPath();
      ctx.arc(x, y, far ? r * 0.8 : r, 0, 7);
      ctx.fillStyle = color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fill();
      return [x, y];
    };
    const r = open ? 4 : 3;
    // Names sit under their mark, or beside it where two are close
    const label = (text: string, x: number, y: number) => {
      const side = BESIDE[text] ?? 0;
      ctx.font = `500 ${size < 400 ? 12 : 14}px ${this.font}`;
      ctx.textAlign = side < 0 ? "right" : side > 0 ? "left" : "center";
      ctx.textBaseline = side ? "middle" : "top";
      x += side * 9;
      if (!side) y += 7;
      ctx.lineWidth = 4;
      ctx.strokeStyle = `${INK}d0`;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = CREAM;
      ctx.fillText(text, x, y);
    };
    if (open) for (const [name, p] of [["Well", WELL], ["Shrine", SHRINE], ["Old stones", GLADE]] as const) { const [x, y] = place(p); label(name, x, y); }
    for (const soul of this.souls) {
      const [x, y] = dot(soul.at, CREAM, r);
      if (open) label(soul.name, x, y);
    }
    const [fx, fy] = dot(FIRE, EMBER, r + 1);
    if (open) label("Campfire", fx, fy);

    // Him
    const [x, y] = place(at);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI - facing + turn);
    const b = open ? 1.25 : 1;
    ctx.beginPath();
    ctx.moveTo(0, -8 * b); ctx.lineTo(5.5 * b, 6 * b); ctx.lineTo(0, 3 * b); ctx.lineTo(-5.5 * b, 6 * b);
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = "#e5484d"; // his cloak
    ctx.fill();
    ctx.restore();
  }

  close() { this.watch.disconnect(); this.host.removeAttribute("data-on"); }
}
