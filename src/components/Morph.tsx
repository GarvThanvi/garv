"use client";

import { type ComponentType, type ReactNode, useEffect, useState } from "react";

type Props = { as?: "span" | "strong"; duration?: number; disabled?: boolean; children: ReactNode };

/** Text that morphs when it changes. The library for it is only fetched a little after the page has loaded; until then the text just swaps. */
export function Morph(props: Props) {
  const [TextMorph, setTextMorph] = useState<ComponentType<Props> | null>(null);

  useEffect(() => {
    let gone = false;
    let timer = 0;
    const fetch = () => {
      import("torph/react").then((torph) => { if (!gone) setTextMorph(() => torph.TextMorph as ComponentType<Props>); }, () => {});
    };
    const wait = () => { timer = window.setTimeout(fetch, 2000); }; // clear of everything else that's starting up
    if (document.readyState === "complete") wait();
    else window.addEventListener("load", wait, { once: true });
    return () => {
      gone = true;
      clearTimeout(timer);
      window.removeEventListener("load", wait);
    };
  }, []);

  if (TextMorph) return <TextMorph {...props} />;
  const Tag = props.as ?? "span";
  return <Tag>{props.children}</Tag>;
}
