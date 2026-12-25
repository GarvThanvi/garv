"use client";

import { Jacquard_12 } from "next/font/google";
import { type CSSProperties, useEffect, useState } from "react";

// Blackletter. At 24px its pixels are the same size as the banner's
export const pixel = Jacquard_12({ weight: "400", subsets: ["latin"], preload: false });

const PACE = 45; // ms per letter
const HOLD = 3000; // ms to read it once it's all there

export const speechTime = (text: string) => text.length * PACE + HOLD;

/** What the knight says, written out letter by letter. Render with a new key for each line. */
export function Speech({ text, onDone }: { text: string; onDone: () => void }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const whole = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setInterval(() => setShown((n) => (whole ? text.length : Math.min(text.length, n + 1))), PACE);
    return () => clearInterval(timer);
  }, [text]);

  return (
    <p className={`speech ${pixel.className}`} aria-hidden="true" style={{ "--time": `${speechTime(text)}ms` } as CSSProperties} onAnimationEnd={onDone}>
      {text.slice(0, shown)}
      <span>{text.slice(shown)}</span>
    </p>
  );
}
