"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  serverServiceSnapshot,
  speechService,
  subscribeService,
} from "@/voice/service";

const KEY = "sb.type";

/**
 * `?type=1` shows the typed box (kept in sessionStorage so it survives in-app
 * navigation). It also shows when the browser has no speech service and the
 * server cannot transcribe (set by useVoiceTurn).
 */
export function useTypedBox(): boolean {
  const fromUrl = useSearchParams().get("type") === "1";
  const [stored, setStored] = useState(false);
  useEffect(() => {
    try {
      if (fromUrl) sessionStorage.setItem(KEY, "1");
      setStored(sessionStorage.getItem(KEY) === "1");
    } catch {
      /* storage blocked: only the URL flag works */
    }
  }, [fromUrl]);
  const fallback = useSyncExternalStore(
    subscribeService,
    () => speechService().typedFallback,
    () => serverServiceSnapshot().typedFallback,
  );
  return fromUrl || stored || fallback;
}
