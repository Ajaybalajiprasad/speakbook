"use client";

import { useEffect } from "react";

/** Registers /sw.js in production builds only; renders nothing. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const v = process.env.NEXT_PUBLIC_BUILD_ID ?? "1";
    navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(v)}`, {
        scope: "/",
        updateViaCache: "none",
      })
      .catch(() => {});
  }, []);
  return null;
}
