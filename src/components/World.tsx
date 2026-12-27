"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Game, View } from "@/world/game";
import { paintBrowserBars } from "./clock";
import { pixel, speechTime } from "./Speech";

const START: View = { ready: false, actions: [], talk: null, line: { id: 0, text: "" }, walked: false, map: false, free: false, pick: 0, hurry: 0 };
const PACE = 26; // ms per letter when people talk
const QUIET = "world-quiet";

const onScreen = (change: () => void) => {
  document.addEventListener("fullscreenchange", change);
  return () => document.removeEventListener("fullscreenchange", change);
};
/** Whether it fills the screen, or null where it can't. */
const fills = () => (document.fullscreenEnabled ? !!document.fullscreenElement : null);
type Keyboard = { lock?: (keys: string[]) => Promise<void> };

/** The forest around the banner, on foot. The game draws the world; this draws the words over it. */
export function World() {
  const host = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLButtonElement>(null);
  const game = useRef<Game | null>(null);
  const [view, setView] = useState(START);
  const [failed, setFailed] = useState(false);
  const [quiet, setQuiet] = useState(false);

  // The page behind stays put while you walk. Next keeps the forest around, hidden, after you leave,
  // so a rule that only looked for it in the page would go on holding the portfolio still.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.walking = "";
    return () => { delete root.dataset.walking; };
  }, []);

  useEffect(() => {
    let gone = false;
    let mine: Game | null = null;
    delete document.documentElement.dataset.leaving;
    paintBrowserBars();
    import("@/world/game").then(({ Game }) => {
      if (gone) return;
      game.current = mine = new Game(host.current!, knob.current!, corner.current!, (change) => setView((now) => ({ ...now, ...change })), () => setFailed(true));
      let hush = false;
      try { hush = localStorage.getItem(QUIET) === "1"; } catch {}
      game.current.sound.on = !hush;
      setQuiet(hush);
    }).catch((error) => {
      console.error(error);
      if (!gone) setFailed(true);
    });
    return () => {
      gone = true;
      mine?.close();
      game.current = null;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      setView(START);
    };
  }, []);

  const full = useSyncExternalStore(onScreen, fills, () => null);
  const toggleScreen = async () => {
    if (full) return void document.exitFullscreen().catch(() => {});
    game.current?.capture();
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      // Escape then only brings the mouse back; holding it leaves full screen. Where this is missing, it does both.
      await (navigator as { keyboard?: Keyboard }).keyboard?.lock?.(["Escape"]);
    } catch {}
  };

  const toggleSound = () => {
    game.current?.sound.mute(!quiet);
    setQuiet(!quiet);
    try { localStorage.setItem(QUIET, quiet ? "0" : "1"); } catch {}
  };

  return (
    <div className="world" data-ready={view.ready || undefined}>
      <div className="stage" ref={host} role="application" aria-label="A forest you can walk around in, as the knight" />
      <div className="stick" ref={knob} aria-hidden="true"><i /></div>

      {!view.ready && <p className={`wait ${pixel.className}`} role="status">{failed ? "The forest needs WebGL, which this browser has turned off." : "Into the forest"}</p>}

      <nav className="corner">
        <Link href="/" className="chip">Back</Link>
        <span>
          {full !== null && <button type="button" className="chip mouse" onClick={toggleScreen}>{full ? "Exit full screen" : "Full screen"}</button>}
          <button type="button" className="chip" popoverTarget="keys">Controls</button>
          <button type="button" className="chip" onClick={toggleSound}>{quiet ? "Sound off" : "Sound on"}</button>
        </span>
      </nav>
      <button type="button" className="map" ref={corner} data-open={view.map || undefined} aria-label="Map" aria-expanded={view.map} onClick={(e) => { game.current?.map(); if (e.detail) e.currentTarget.blur(); }}><canvas /></button>
      <dl id="keys" popover="auto" className="keys">
        <div className="mouse"><dt>Walk</dt><dd>W A S D</dd></div>
        <div className="mouse"><dt>Run</dt><dd>Shift</dd></div>
        <div className="mouse"><dt>Look around</dt><dd>Mouse</dd></div>
        <div className="mouse"><dt>Zoom</dt><dd>Scroll</dd></div>
        <div className="mouse"><dt>Jump</dt><dd>Space</dd></div>
        <div className="mouse"><dt>Talk, sit, pick up</dt><dd>E or click</dd></div>
        <div className="mouse"><dt>Choose a reply</dt><dd>W S, then E</dd></div>
        <div className="mouse"><dt>Map</dt><dd>M</dd></div>
        <div className="mouse"><dt>Show the mouse</dt><dd>Esc</dd></div>
        <div className="touch"><dt>Walk</dt><dd>Drag on the left</dd></div>
        <div className="touch"><dt>Run</dt><dd>Drag further</dd></div>
        <div className="touch"><dt>Look around</dt><dd>Drag on the right</dd></div>
        <div className="touch"><dt>Whole map</dt><dd>Tap the small one</dd></div>
      </dl>

      {view.line.text && <Thought key={view.line.id} {...view.line} />}

      <div className="foot">
        {view.talk
          ? <Talking key={view.talk.id} talk={view.talk} pick={view.pick} hurry={view.hurry === view.talk.id} game={game} />
          : view.ready && (
            <>
              {(view.free || !view.walked) && <p className="hint"><span className="mouse">{view.free ? "Click to play" : "WASD to walk, mouse to look"}</span><span className="touch">Drag on the left to walk, on the right to look</span></p>}
              <div className="actions">
                {view.actions.map((a, i) => (
                  <button type="button" className="chip" key={a.key + a.label} onClick={() => game.current?.act(i)}><kbd>{a.key}</kbd>{a.label}</button>
                ))}
              </div>
            </>
          )}
      </div>
    </div>
  );
}

/** What the knight says to himself, in the banner's lettering, or what somebody calls out to him. */
function Thought({ text, who }: { text: string; who?: string }) {
  return <p className={who ? "thought call" : `thought ${pixel.className}`} role="status" style={{ "--time": `${speechTime(text)}ms` } as CSSProperties}>{who && <b>{who}</b>}{text}</p>;
}

function Talking({ talk, pick, hurry, game }: { talk: NonNullable<View["talk"]>; pick: number; hurry: boolean; game: React.RefObject<Game | null> }) {
  const [typed, setShown] = useState(0);
  const shown = hurry ? talk.text.length : typed;
  const done = shown >= talk.text.length;
  useEffect(() => {
    if (hurry) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const at = setTimeout(() => setShown(talk.text.length));
      return () => clearTimeout(at);
    }
    let n = 0;
    const timer = setInterval(() => {
      n++;
      setShown((now) => Math.max(now, n));
      game.current?.voice(n, n < talk.text.length);
      if (n >= talk.text.length) clearInterval(timer);
    }, PACE);
    return () => clearInterval(timer);
  }, [talk, hurry, game]);

  return (
    <section className="talk" aria-label={`Talking to ${talk.name}`}>
      <h2>{talk.name}</h2>
      <p className="said" onClick={() => setShown(talk.text.length)}>
        <span className="sr-only" role="status">{talk.text}</span>
        <span aria-hidden="true">{talk.text.slice(0, shown)}<span className="unsaid">{talk.text.slice(shown)}</span></span>
      </p>
      <ol data-shown={done || undefined}>
        {talk.replies.map((r, i) => (
          <li key={r}><button type="button" data-pick={i === pick || undefined} onClick={() => game.current?.answer(i)}><kbd>{i + 1}</kbd>{r}</button></li>
        ))}
      </ol>
    </section>
  );
}
