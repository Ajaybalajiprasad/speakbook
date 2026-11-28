"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const KEY = "sb.type";

/** `?type=1` shows the typed box. It is kept in sessionStorage so it survives in-app navigation. */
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
  return fromUrl || stored;
}
