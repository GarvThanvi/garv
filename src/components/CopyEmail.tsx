"use client";

import { TextMorph } from "torph/react";
import { gmailTo } from "./gmail";
import { useEffect, useState } from "react";

export function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch {
      // Clipboard blocked: open a draft so the button still does something useful.
      window.location.href = gmailTo(email);
    }
  };

  return (
    <button type="button" className="copy" onClick={copy}>
      <TextMorph duration={260}>{copied ? "Copied" : "Copy"}</TextMorph>
      <span className="sr-only"> email address</span>
      <span className="sr-only" role="status">{copied ? "Email address copied" : ""}</span>
    </button>
  );
}
