"use client";

import { useEffect, useSyncExternalStore } from "react";
import { followSun, nextTheme, onTheme, paintBrowserBars, turnEarth } from "./clock";

// Drawn on a 9 x 9 grid, in the same square pixels as the banner
const ICONS = {
  morning: ["....#....", ".#.....#.", "...###...", "..#####..", "#.#####.#", "..#####..", "...###...", ".#.....#.", "....#...."],
  evening: ["....#....", ".#.....#.", "...###...", "..#####..", "#.#####.#", ".........", "#########", ".........", "..#####.."], // setting over water
  night: ["..###....", ".###.....", "###......", "###......", "####.....", "#####...#", ".#######.", "..#####..", "........."],
};

const path = (rows: string[]) =>
  rows.flatMap((row, y) => [...row].map((c, x) => (c === "#" ? `M${x} ${y}h1v1h-1z` : ""))).join("");

/** Turns the earth on to the next part of the day. The icon shows what comes next; the stylesheet picks it. */
export function ThemeSwitch() {
  const next = useSyncExternalStore(onTheme, nextTheme, () => "morning" as const);
  useEffect(() => {
    paintBrowserBars();
    return followSun();
  }, []);

  return (
    <button type="button" className="switch" aria-label={`Turn to ${next}`} title={`Turn to ${next}`} onClick={turnEarth}>
      <svg viewBox="0 0 9 9" width="18" height="18" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
        {Object.entries(ICONS).map(([name, rows]) => <path key={name} className={`to-${name}`} d={path(rows)} />)}
      </svg>
    </button>
  );
}
