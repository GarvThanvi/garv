"use client";

import { TextMorph } from "torph/react";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";

type Props = {
  start: string; // first day, as YYYY-MM-DD
  counts: number[]; // one per day from then on
  levels: string[]; // the squares of each level, as one path
  cell: number;
  step: number; // cell plus gap
};

type Spot = {
  day: number;
  x: number; // in pixels, from the graph's top left
  y: number;
  moves: boolean; // glide from the last square, or start here
};

const dates = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const plural = new Intl.PluralRules("en");

/** The calendar, with one tooltip that glides between days and morphs its text as it goes. */
export function ContributionGraph({ start, counts, levels, cell, step }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null); // kept while fading out
  const [open, setOpen] = useState(false);

  const last = counts.length - 1;
  const width = Math.ceil(counts.length / 7) * step - (step - cell);
  const height = step * 7 - (step - cell);
  const day = spot?.day ?? last;
  const count = counts[day];
  const amount = `${count || "No"} ${plural.select(count) === "one" ? "contribution" : "contributions"}`;
  const date = dates.format(Date.parse(start) + day * 864e5);

  const show = (next: number, moves: boolean) => {
    const scale = ref.current!.clientWidth / width;
    setSpot({ day: next, x: (Math.floor(next / 7) * step + cell / 2) * scale, y: (next % 7) * step * scale, moves: moves && open });
    setOpen(true);
  };

  const point = (e: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const column = Math.floor(((e.clientX - box.left) / box.width) * (width / step));
    const row = Math.floor(((e.clientY - box.top) / box.height) * (height / step));
    const next = column * 7 + Math.min(6, Math.max(0, row));
    if (next < 0 || next > last) return setOpen(false);
    if (!open || next !== day) show(next, true);
  };

  const press = (e: KeyboardEvent) => {
    if (e.key === "Escape") return setOpen(false);
    const by: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1, Home: -last, End: last };
    if (!(e.key in by)) return;
    e.preventDefault();
    show(Math.min(last, Math.max(0, day + by[e.key])), false); // keys jump straight there
  };

  // A tapped day stays up until the next tap or scroll elsewhere
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  return (
    <div
      ref={ref}
      className="calendar"
      role="slider"
      tabIndex={0}
      aria-label="Contributions by day"
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={day}
      aria-valuetext={`${amount}, ${date}`}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setOpen(false); }}
      onKeyDown={press}
      onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) show(day, false); }}
      onBlur={() => setOpen(false)}
    >
      <svg className="graph" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        {levels.map((d, level) => d && <path key={level} className={`level-${level}`} d={d} />)}
        {open && <rect className="picked" x={Math.floor(day / 7) * step} y={(day % 7) * step} width={cell} height={cell} />}
      </svg>
      {spot && (
        <div
          className="tip"
          aria-hidden="true"
          data-open={open || undefined}
          data-moves={spot.moves || undefined}
          // Slides from left-aligned to right-aligned across the graph, so it never leaves the column
          style={{ transform: `translate(${spot.x}px, ${spot.y - 8}px) translate(${(-100 * Math.floor(day / 7)) / Math.floor(last / 7)}%, -100%)` }}
        >
          <div className="tip-body" style={{ transformOrigin: `${(100 * Math.floor(day / 7)) / Math.floor(last / 7)}% 100%` }}>
            <TextMorph as="strong" duration={260} disabled={!spot.moves}>{amount}</TextMorph>
            <TextMorph duration={260} disabled={!spot.moves}>{date}</TextMorph>
          </div>
        </div>
      )}
    </div>
  );
}
