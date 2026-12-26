/** Every sound in the world is made here from noise and tones; there are no recordings to download. */

type Bed = { gain: GainNode; level: number };

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private hiss!: AudioBuffer;
  private beds: Record<string, Bed> = {};
  private nextBird = 2;
  private nextPop = 0;
  private nextCricket = 0;
  on = true;

  /** Browsers only allow sound after a touch or a key, so this is called from one. */
  wake() {
    if (!this.on) return;
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { this.on = false; return; }
    const ctx = this.ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.5;
    this.out.connect(ctx.destination);
    this.hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.beds.wind = this.bed("lowpass", 340, 0.5);
    this.beds.leaves = this.bed("bandpass", 2600, 0.4);
    this.beds.stream = this.bed("bandpass", 950, 0.7);
    this.beds.fire = this.bed("lowpass", 210, 0.8);
  }

  private bed(type: BiquadFilterType, freq: number, q: number): Bed {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.hiss;
    src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.3;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.out);
    src.start();
    return { gain, level: 0 };
  }

  mute(quiet: boolean) {
    this.on = !quiet;
    if (quiet) void this.ctx?.suspend();
    else this.wake();
  }
  pause(hidden: boolean) {
    if (!this.ctx || !this.on) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume());
  }
  close() { void this.ctx?.close(); this.ctx = null; }

  private get ready() { return this.on && this.ctx?.state === "running"; }

  /** What the air sounds like here and now. Each level runs from 0 to 1. */
  air(time: number, near: { fire: number; stream: number; night: number }) {
    if (!this.ready) return;
    const now = this.ctx!.currentTime;
    const gust = 0.6 + 0.4 * Math.sin(time * 0.31) * Math.sin(time * 0.17 + 1);
    const levels: Record<string, number> = { wind: 0.09 * gust, leaves: 0.012 * gust, stream: 0.055 * near.stream, fire: 0.16 * near.fire };
    for (const k in levels) this.beds[k].gain.gain.setTargetAtTime(levels[k], now, 0.25);
    if (near.fire > 0.05 && time > this.nextPop) {
      this.nextPop = time + 0.05 + Math.random() ** 2 * 0.6;
      this.burst(1400 + Math.random() * 2600, 0.016, 0.1 * near.fire * Math.random(), 3);
    }
    if (near.night < 0.4 && time > this.nextBird) {
      this.nextBird = time + 2.5 + Math.random() * 7;
      const base = 2100 + Math.random() * 1700;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) this.tone(base * (1 + Math.random() * 0.2), 0.09, 0.013, "sine", i * 0.13, base * (0.8 + Math.random() * 0.5));
    }
    if (near.night > 0.6 && time > this.nextCricket) {
      this.nextCricket = time + 0.7 + Math.random() * 0.9;
      for (let i = 0; i < 3; i++) this.tone(4300, 0.028, 0.006, "triangle", i * 0.052);
    }
  }

  private tone(freq: number, long: number, loud: number, type: OscillatorType = "sine", wait = 0, to = freq) {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const at = ctx.currentTime + wait;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    osc.connect(g).connect(this.out);
    osc.start(at);
    osc.stop(at + long + 0.02);
  }

  private burst(freq: number, long: number, loud: number, q = 1, type: BiquadFilterType = "bandpass", wait = 0) {
    if (!this.ready || loud <= 0) return;
    const ctx = this.ctx!;
    const at = ctx.currentTime + wait;
    const src = ctx.createBufferSource();
    src.buffer = this.hiss;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    src.connect(f).connect(g).connect(this.out);
    src.start(at, Math.random() * 2);
    src.stop(at + long + 0.02);
  }

  step(on: "grass" | "wood" | "water", hard: number) {
    if (on === "wood") { this.burst(260, 0.08, 0.32 * hard, 2); this.burst(1200, 0.02, 0.07 * hard); }
    else if (on === "water") this.burst(700 + Math.random() * 500, 0.2, 0.2 * hard, 1.2);
    else this.burst(900 + Math.random() * 500, 0.07, 0.09 * hard, 0.7);
    if (hard > 0.7) this.tone(3100 + Math.random() * 700, 0.05, 0.005, "triangle", 0.02); // mail and buckles
  }
  clink(loud: number) {
    for (const [f, k] of [[1870, 1], [2960, 0.6], [4620, 0.35], [6900, 0.2]]) this.tone(f * (0.99 + Math.random() * 0.02), 0.32, 0.075 * k * loud, "sine");
    this.burst(3800, 0.025, 0.24 * loud);
  }
  chop(loud: number) { this.burst(420, 0.1, 0.75 * loud, 1.6); this.burst(1900, 0.04, 0.3 * loud); this.tone(150, 0.1, 0.28 * loud, "sine", 0, 70); }
  splash(loud: number) { this.burst(1100, 0.34, 0.3 * loud, 0.8); this.burst(420, 0.2, 0.3 * loud, 1, "bandpass", 0.03); }
  plop(loud: number) { this.tone(340, 0.1, 0.16 * loud, "sine", 0, 760); }
  bell() {
    for (const [f, k, l] of [[262, 1, 5], [524, 0.6, 3.6], [628, 0.5, 3], [786, 0.32, 2.4], [1048, 0.28, 1.8], [1410, 0.14, 1]]) this.tone(f, l, 0.17 * k, "sine", 0, f * 0.998);
    this.burst(2100, 0.05, 0.22);
  }
  bark() { for (const w of [0, 0.21]) { this.tone(430, 0.1, 0.13, "sawtooth", w, 210); this.burst(900, 0.07, 0.16, 1, "bandpass", w); } }
  cluck(loud = 1) { for (let i = 0; i < 3; i++) this.tone(620 + Math.random() * 160, 0.05, 0.04 * loud, "square", i * 0.11, 440); }
  purr() { for (let i = 0; i < 22; i++) this.burst(130, 0.04, 0.5, 2, "lowpass", i * 0.055); }
  whoosh() { this.burst(650, 0.2, 0.18, 0.8); }
  flare() { this.burst(520, 0.7, 0.4, 0.6); this.burst(1800, 0.3, 0.1, 0.6, "bandpass", 0.06); }
  hush() { this.burst(4200, 1, 0.22, 0.5); }
  pick() { this.tone(520, 0.07, 0.07, "triangle", 0, 860); this.burst(2400, 0.04, 0.06); }
  knock() { for (const w of [0, 0.17, 0.34]) { this.burst(330, 0.07, 0.55, 3, "bandpass", w); this.tone(170, 0.06, 0.18, "sine", w, 120); } }
  scrape() { this.burst(3300, 0.5, 0.16, 5); this.tone(1240, 0.7, 0.028, "triangle", 0.05, 1310); }
  /** Up a scale, one step for each thing done. */
  note(i: number) { const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, i)] / 12); this.tone(f, 0.6, 0.045, "triangle"); this.tone(f * 2, 0.4, 0.014, "sine", 0.02); }
  spit() { this.burst(5200, 0.35, 0.12, 0.8); }
  tick() { this.tone(2200, 0.18, 0.03, "triangle", 0, 2600); }
  gulp() { for (const w of [0, 0.3, 0.6]) this.tone(190, 0.09, 0.09, "sine", w, 320); }
  chime() { this.tone(784, 0.5, 0.05, "triangle"); this.tone(1175, 0.7, 0.045, "triangle", 0.1); }
  /** One soft syllable. Everyone has their own pitch. */
  speak(pitch: number) { this.tone(pitch * (0.92 + Math.random() * 0.2), 0.055, 0.032, "triangle", 0, pitch * (0.85 + Math.random() * 0.2)); }
}
