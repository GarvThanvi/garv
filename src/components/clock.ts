/**
 * One clock runs the page. The banner's sky and the page's colours both follow it, so they always agree.
 * It keeps the visitor's own time, and the switch turns the earth on to the next part of the day.
 */
import { currentHour, travel } from "./daylight";
import { setOff } from "./orbit";

export type Theme = "morning" | "evening" | "night";

// When each part of the day begins. Night runs on past midnight.
const BEGINS: [number, Theme][] = [[6, "morning"], [17.3, "evening"], [19.3, "night"]];
const NEXT: Record<Theme, Theme> = { morning: "evening", evening: "night", night: "morning" };
// Where the clock goes when the visitor picks a part of the day that isn't outside their window
const CHOSEN: Record<Theme, number> = { morning: 9.5, evening: 18.2, night: 23 };
const PAPER: Record<Theme, string> = { morning: "#f3f5f4", evening: "#1a1220", night: "#09090a" }; // same as --bg, for the browser's own bars
const KEY = "theme";
const TURN = 4200; // ms to travel to the next part of the day

const themeAt = (hour: number): Theme => BEGINS.findLast(([from]) => hour >= from)?.[1] ?? "night";

/** Runs in the head, before anything is painted. Must agree with currentHour, themeAt and the saved choice. */
export const themeScript = `(function(){var d=new Date,h=d.getHours()+d.getMinutes()/60,q=new URLSearchParams(location.search).get("hour"),s,t="night";
if(q&&isFinite(q))h=(q%24+24)%24;else try{s=sessionStorage.getItem("${KEY}")}catch(e){}
${JSON.stringify(BEGINS)}.forEach(function(b){if(h>=b[0])t=b[1]});
document.documentElement.dataset.theme=${JSON.stringify(NEXT)}[s]?s:t})()`;

export const theme = () => (document.documentElement.dataset.theme ?? "night") as Theme;
export const nextTheme = () => NEXT[theme()];

let heading: Theme | null = null; // where the clock is going, or has gone
let turning: { from: number; by: number; start: number } | null = null;

/** The hour to show once everything is at rest: the real one, unless the visitor chose another part of the day. */
function restingHour() {
  const now = currentHour();
  const side = heading ?? theme();
  return themeAt(now) === side ? now : CHOSEN[side];
}

/** The hour right now. While the earth turns, `trail` is how many hours went by in the last moment and `t` runs from 0 to 1. */
export function moment(at = performance.now()) {
  if (!turning) return { hour: restingHour(), trail: 0, t: 1, turning: false };
  const { from, by, start } = turning;
  const t = Math.min(1, Math.max(0, (at - start) / TURN));
  const hourAt = (u: number) => travel(from, by, u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2);
  const hour = hourAt(t);
  return { hour: hour % 24, trail: hour - hourAt(Math.max(0, t - 26 / TURN)), t, turning: t < 1 };
}

/** Calls back whenever the colours change. They ease over in the stylesheet. */
export function onTheme(run: () => void) {
  window.addEventListener("themechange", run);
  return () => window.removeEventListener("themechange", run);
}

/** Calls back when the earth starts to turn, so the sky can travel to its new hour. */
export function onTurn(run: () => void) {
  window.addEventListener("earthturn", run);
  return () => window.removeEventListener("earthturn", run);
}

export function paintBrowserBars() {
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PAPER[theme()]);
}

function wear(side: Theme) {
  if (theme() === side) return;
  document.documentElement.dataset.theme = side;
  paintBrowserBars();
  window.dispatchEvent(new Event("themechange"));
}

let frame = 0;

function turnTo(side: Theme) {
  const from = moment().hour;
  heading = side;
  turning = null;
  cancelAnimationFrame(frame);
  const by = (restingHour() - from + 24) % 24;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || document.hidden || by < 0.05 || by > 23.5) wear(side);
  else {
    turning = { from, by, start: performance.now() };
    setOff(from, restingHour(), by, turning.start, TURN);
    // The words change colour as the sky behind them does: at sunrise, at sunset, and when the last light goes
    const began = theme();
    let going = false;
    const follow = () => {
      const { hour, turning: more } = moment();
      if (!more) {
        turning = null;
        return wear(side);
      }
      const light = hour > 6.3 && hour < 17.7 ? "morning" : hour >= 17.7 && hour < 19.4 ? "evening" : "night";
      // Early in a part of the day the light still belongs to the one before. Don't go back to it.
      going ||= light === began || light === NEXT[began];
      if (going) wear(light);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
  }
  window.dispatchEvent(new Event("earthturn"));
}

/** The switch. A choice lasts for this visit; coming round to the real part of the day goes back to following the clock. */
export function turnEarth() {
  const side = NEXT[heading ?? theme()];
  try {
    if (themeAt(currentHour()) === side) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, side);
  } catch {
    // Storage blocked: the choice lasts until the page is closed
  }
  turnTo(side);
}

/** Lets the day go by on a page that has been left open. */
export function followSun() {
  let side = themeAt(currentHour());
  const timer = setInterval(() => {
    const now = themeAt(currentHour());
    if (now === side) return;
    side = now;
    if (theme() !== now) {
      let saved = null;
      try { saved = sessionStorage.getItem(KEY); } catch {}
      if (!saved) turnTo(now);
    }
  }, 30_000);
  return () => clearInterval(timer);
}
