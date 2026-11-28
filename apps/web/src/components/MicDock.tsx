"use client";

import type { Phase } from "@/logic/useVoiceTurn";
import { useApp } from "./AppProvider";
import { IconMic } from "./icons";
import { L, type LabelKey } from "./ui";

interface Hold {
  listening: boolean;
  start: () => void;
  stop: () => void;
}

/** The hero: a giant press-and-hold mic fixed above the nav, in thumb reach. */
export function MicDock({ hold, phase }: { hold: Hold; phase: Phase }) {
  const { t } = useApp();
  const state = hold.listening
    ? "listening"
    : phase === "parsing"
      ? "parsing"
      : phase === "asking"
        ? "asking"
        : "idle";
  const label: LabelKey =
    state === "listening"
      ? "listening"
      : state === "parsing"
        ? "parsing"
        : state === "asking"
          ? "answerNow"
          : "pressAndSpeak";
  const busy = state === "parsing";
  return (
    <div
      className="fixed inset-x-0 z-20 border-t-2 border-line bg-bg"
      style={{ bottom: "var(--nav-h)" }}
    >
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 pb-2 pt-3">
        <button
          type="button"
          className="mic"
          data-state={state}
          disabled={busy}
          aria-label={t[label]}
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
          {busy ? (
            <span
              className="spinner"
              style={{ borderColor: "#ffffff66", borderTopColor: "#fff" }}
            />
          ) : (
            <IconMic width={64} height={64} />
          )}
        </button>
        <p className="text-center text-xl font-extrabold" aria-live="polite">
          <L k={label} className="items-center" />
        </p>
      </div>
    </div>
  );
}
