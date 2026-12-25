/**
 * There is one sun and one moon. At rest they're part of the banner's picture. When the earth turns, the one that's up
 * lifts out of the picture, over the trees and the edge, and sets on the page; the other rises on the page and flies in
 * to take its place. From morning to evening it's the same sun, so it stays in the picture and drifts down. Both the banner and the page draw them from here, so they're always the same thing in one place.
 */

/** Where the banner's picture is on screen: its top left corner, and how many screen pixels one of its units takes. */
export type Stage = { x: number; y: number; scale: number };
/**
 * Positions are in screen pixels. `low` runs from 0 high in the sky to 1 at the horizon. `lifted` is how far it has come
 * out in front of the picture: 0 is painted into it, 1 is all the way out.
 */
export type Body = { sun: boolean; x: number; y: number; r: number; low: number; size: number; lifted: number };

type Spot = { inBanner: boolean; x: number; y: number }; // banner units, or a share of the screen
type Track = { sun: boolean; from: Spot; to: Spot; low: [number, number]; size: number; leaving: boolean; start: number; time: number };

const EXIT: Spot = { inBanner: false, x: 0.9, y: 1.1 };
const ENTRY: Spot = { inBanner: false, x: 0.1, y: 1.1 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * u * (u * (6 * u - 15) + 10); };

let stage: () => Stage = () => ({ x: 0, y: 0, scale: 1 });
export const setStage = (find: () => Stage) => { stage = find; found = -1; };

// Measuring the page is slow while it's changing, so it's done once a frame
let found: unknown = -1;
let spot = stage();
export const findStage = () => {
  const frame = document.timeline.currentTime;
  if (frame !== found) {
    found = frame;
    spot = stage();
  }
  return spot;
};

/** The one body in the banner's sky at an hour. It keeps to the gap between the knight and the trees, which phones show too. */
function atRest(hour: number) {
  const sun = hour > 5.9 && hour < 19.3;
  const along = sun ? (hour - 5.6) / 13.3 : (((hour + 12) % 24) - 6.9) / 10.7; // 0 is rising, 1 is setting
  return { sun, x: 278 + along * 118, y: 100 - Math.sin(along * Math.PI) * 72, low: Math.min(1, Math.abs(along - 0.5) * 2) };
}

let tracks: Track[] = [];

const place = (spot: Spot, on: Stage) => spot.inBanner
  ? { x: on.x + spot.x * on.scale, y: on.y + spot.y * on.scale }
  : { x: spot.x * window.innerWidth, y: spot.y * window.innerHeight };

function follow(track: Track, now: number, on: Stage): Body | null {
  const u = (now - track.start) / track.time;
  if (u < 0 || u >= 1) return null;
  const a = place(track.from, on);
  const b = place(track.to, on);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const over = 100 * on.scale; // it arcs up and over the trees and the knight
  const e = track.leaving ? u ** 1.7 : 1 - (1 - u) ** 1.7; // gathers speed as it goes, or slows into place
  const page = track.leaving ? b : a;
  const home = track.leaving ? a : b;
  const bend = { x: page.x, y: home.y - over };
  const c = { x: a.x + ((bend.x - a.x) * 2) / 3, y: a.y + ((bend.y - a.y) * 2) / 3 };
  const d = { x: b.x + ((bend.x - b.x) * 2) / 3, y: b.y + ((bend.y - b.y) * 2) / 3 };
  if (!track.leaving) {
    d.x = Math.min(d.x, on.x + 30 * on.scale); // on phones, up the edge and over his helmet
    d.y -= 14 * on.scale;
  }
  const size = track.leaving ? mix(track.size, 1, smooth(e / 0.62)) : 1 - smooth((e - 0.38) / 0.62);
  const at = (k: "x" | "y") => (1 - e) ** 3 * a[k] + 3 * e * (1 - e) ** 2 * c[k] + 3 * e * e * (1 - e) * d[k] + e ** 3 * b[k];
  const rise = track.from.inBanner ? smooth(u / 0.2) : 1;
  const settle = track.to.inBanner ? 1 - smooth((u - 0.86) / 0.14) : 1;
  const full = 17 + Math.min(w, h) * 0.014;
  return { sun: track.sun, x: at("x"), y: at("y"), r: mix((track.sun ? 9.5 : 8) * on.scale, full, size), low: mix(...track.low, e), size, lifted: Math.min(rise, settle) };
}

/** Sends whatever is up on its way, and the next one after it. */
export function setOff(from: number, to: number, by: number, now: number, time: number) {
  const on = findStage();
  const flying = tracks.filter((t) => now < t.start + t.time);
  const old = atRest(from);
  const next = atRest(to);
  tracks = [];
  if (!flying.length && old.sun === next.sun && by < 12) return; // the same sun, which follows the hour across the picture

  const leave = (sun: boolean, spot: Spot, low: number, size: number) =>
    tracks.push({ sun, from: spot, to: EXIT, low: [low, 1], size, leaving: true, start: now, time: time * 0.54 });
  if (!flying.length) leave(old.sun, { inBanner: true, x: old.x, y: old.y }, old.low, 0);
  for (const track of flying) {
    if (track.leaving) {
      tracks.push(track);
      continue;
    }
    // Pressed again before it had settled: it turns round from wherever it is
    const body = follow(track, now, on);
    if (body) leave(body.sun, { inBanner: false, x: body.x / window.innerWidth, y: body.y / window.innerHeight }, body.low, body.size);
  }
  tracks.push({ sun: next.sun, from: ENTRY, to: { inBanner: true, x: next.x, y: next.y }, low: [1, next.low], size: 0, leaving: false, start: now + time * 0.42, time: time * 0.58 });
}

/** Everything in the sky right now. */
export function bodies(hour: number, now = performance.now()): Body[] {
  const on = findStage();
  if (tracks.some((t) => now < t.start + t.time)) return tracks.flatMap((t) => follow(t, now, on) ?? []);
  tracks = [];
  const { sun, x, y, low } = atRest(hour);
  return [{ sun, ...place({ inBanner: true, x, y }, on), r: (sun ? 9.5 : 8) * on.scale, low, size: 0, lifted: 0 }];
}
