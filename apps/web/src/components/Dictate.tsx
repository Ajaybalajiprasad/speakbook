"use client";

import { useCallback } from "react";
import type { Lang } from "@/api/types";
import { strings } from "@/i18n";
import { useMicMotion } from "@/motion/anim";
import { type HoldResult, useHoldToTalk } from "@/voice/useHoldToTalk";
import { IconMic } from "./icons";

export function Dictate({
  lang,
  onText,
}: {
  lang: Lang;
  onText: (text: string) => void;
}) {
  const onResult = useCallback(
    (r: HoldResult) => {
      if (r.type === "text" && r.text.trim()) onText(r.text.trim());
    },
    [onText],
  );
  const hold = useHoldToTalk(lang, onResult);
  const { micRef, ringRef } = useMicMotion(
    hold.listening ? "listening" : "idle",
  );
  return (
    <div className="absolute right-2 top-1/2 -translate-y-1/2">
      <div className="mic-wrap">
        <button
          ref={micRef}
          type="button"
          className="mic size-11!"
          data-state={hold.listening ? "listening" : "idle"}
          aria-label={strings(lang).labels.pressAndSpeak}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            hold.start();
          }}
          onPointerUp={hold.stop}
          onPointerCancel={hold.stop}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if ((e.key === " " || e.key === "Enter") && !e.repeat) {
              e.preventDefault();
              hold.start();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === " " || e.key === "Enter") hold.stop();
          }}
        >
          <IconMic width={22} height={22} />
        </button>
        <span
          ref={ringRef}
          className="mic-ring inset-[-6px]!"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
