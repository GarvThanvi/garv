let last = 0;
let gap = 16; // ms between frames, smoothed
let count = 0;
let slow = false;

/**
 * Shares out the work of a turn on slow phones. When frames start running late, the banner and the page's sky take
 * turns to repaint, while the sun and moon still move on every frame. Pass the frame's own time.
 */
export function myTurn(now: number, who: 0 | 1) {
  if (now !== last) {
    const took = now - last;
    last = now;
    count++;
    if (took > 400) {
      gap = 16; // a new turn: assume the best
      slow = false;
    } else gap += (took - gap) * 0.2;
    slow ||= gap > 21;
  }
  return !slow || count % 2 === who;
}
