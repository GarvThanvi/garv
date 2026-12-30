"use client";

import { useEffect } from "react";

/**
 * Holds back the entrance of anything below the fold until it's about to be scrolled to, once.
 * The animation itself is CSS (see [data-rise]), so without JavaScript everything simply shows.
 */
export function Reveal() {
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.setAttribute("data-reveal", "shown");
        seen.unobserve(target);
      }
    }, { rootMargin: "0px 0px 60px" });

    const groups = document.querySelectorAll("[data-reveal='']");
    for (const group of groups) {
      if (group.getBoundingClientRect().top < window.innerHeight) continue; // already on its way in
      group.setAttribute("data-reveal", "wait");
      seen.observe(group);
    }
    return () => {
      seen.disconnect();
      for (const group of groups) if (group.getAttribute("data-reveal") === "wait") group.setAttribute("data-reveal", "");
    };
  }, []);

  return null;
}
