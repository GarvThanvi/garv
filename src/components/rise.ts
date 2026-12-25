import type { CSSProperties } from "react";

/**
 * Marks an element as one beat of its group's entrance. The gaps shrink as the group goes on (90ms, 70ms, 55ms...),
 * so it reads as one wave, and a long list never keeps its last row waiting.
 */
export const rise = (beat = 0) => ({
  "data-rise": "",
  style: { "--delay": `${Math.round(400 * (1 - 0.775 ** beat))}ms` } as CSSProperties,
});
