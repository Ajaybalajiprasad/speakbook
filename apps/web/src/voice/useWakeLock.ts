"use client";

import { useEffect } from "react";

/** Keeps the screen on while the page is visible; re-acquires after the tab comes back. */
export function useWakeLock() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const acquire = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released))
        return;
      try {
        const l = await navigator.wakeLock.request("screen");
        if (alive) lock = l;
        else l.release().catch(() => {});
      } catch {
        /* denied (battery saver, no gesture yet): screen may sleep */
      }
    };
    acquire();
    // The first request can fail before any tap; try again on the first touch.
    window.addEventListener("pointerdown", acquire, { once: true });
    document.addEventListener("visibilitychange", acquire);
    return () => {
      alive = false;
      window.removeEventListener("pointerdown", acquire);
      document.removeEventListener("visibilitychange", acquire);
      lock?.release().catch(() => {});
    };
  }, []);
}
