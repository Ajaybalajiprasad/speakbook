"use client";

import { useEffect } from "react";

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
      } catch {}
    };
    acquire();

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
