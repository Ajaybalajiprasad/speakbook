"use client";

import { type RefObject, useEffect } from "react";

/**
 * After a new result renders, scrolls so its last line sits above the mic dock
 * and the nav (or its top is in view when it is taller than the space).
 */
export function useReveal(ref: RefObject<HTMLElement | null>, key: unknown) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !key) return;
    const raf = requestAnimationFrame(() => {
      const css = getComputedStyle(document.documentElement);
      const covered =
        parseFloat(css.getPropertyValue("--dock-h")) +
        parseFloat(css.getPropertyValue("--nav-h"));
      const r = el.getBoundingClientRect();
      const bottomLimit = window.innerHeight - covered - 12;
      if (r.top < 12) window.scrollBy({ top: r.top - 12 });
      else if (r.bottom > bottomLimit)
        window.scrollBy({ top: Math.min(r.bottom - bottomLimit, r.top - 12) });
    });
    return () => cancelAnimationFrame(raf);
  }, [ref, key]);
}
