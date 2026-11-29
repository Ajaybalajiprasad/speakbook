"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  serverServiceSnapshot,
  speechService,
  subscribeService,
} from "@/voice/service";

const KEY = "sb.type";

export function useTypedBox(): boolean {
  const fromUrl = useSearchParams().get("type") === "1";
  const [stored, setStored] = useState(false);
  useEffect(() => {
    try {
      if (fromUrl) sessionStorage.setItem(KEY, "1");
      setStored(sessionStorage.getItem(KEY) === "1");
    } catch {}
  }, [fromUrl]);
  const fallback = useSyncExternalStore(
    subscribeService,
    () => speechService().typedFallback,
    () => serverServiceSnapshot().typedFallback,
  );
  return fromUrl || stored || fallback;
}
