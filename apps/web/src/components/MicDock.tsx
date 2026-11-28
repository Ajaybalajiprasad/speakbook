"use client";

import type { Phase } from "@/logic/useVoiceTurn";
import { useApp } from "./AppProvider";
import { noisyText } from "@/i18n/more";
import { IconMic, IconWarn } from "./icons";
import { L, type LabelKey } from "./ui";

interface Hold {
  listening: boolean;
  start: () => void;
  stop: () => void;
}

/** The hero: a giant press-and-hold mic fixed above the nav, in thumb reach. */
export function MicDock({
  hold,
  phase,
  interim = "",
  level = 0,
  noisy = false,
}: {
  hold: Hold;
  phase: Phase;
  /** Live words while held (online recognition). */
  interim?: string;
  /** Mic level 0..1 (offline recording only); 0 hides the meter ring. */
  level?: number;
  noisy?: boolean;
}) {
  const { t, lang } = useApp();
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
  const metered = state === "listening" && level > 0;
  return (
    <div
      className="fixed inset-x-0 z-20 border-t-2 border-line bg-bg"
      style={{ bottom: "var(--nav-h)" }}
    >
      {(state === "listening" || (noisy && state === "idle")) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-full mx-auto max-w-3xl px-4 pb-3">
          <div
            className="rounded-2xl border-2 border-listen bg-bg p-4 shadow-lg"
            aria-live="polite"
          >
            {noisy && (
              <p className="mb-2 flex items-start gap-2 text-lg font-bold text-owed">
                <IconWarn className="mt-0.5 shrink-0" />
                <span>{noisyText(lang)}</span>
              </p>
            )}
            {state === "listening" && (
              <p
                className={`break-words [overflow-wrap:anywhere] text-3xl font-extrabold leading-snug ${interim ? "text-ink" : "text-muted"}`}
              >
                {interim || t.listening}
              </p>
            )}
          </div>
        </div>
      )}
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 pb-1 pt-2">
        <div
          className="mic-wrap"
          style={{ "--lvl": level } as React.CSSProperties}
        >
          {metered && <span className="mic-level" aria-hidden="true" />}
          <button
            type="button"
            className="mic"
            data-state={state}
            data-metered={metered ? "1" : undefined}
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
              <IconMic width={56} height={56} />
            )}
          </button>
        </div>
        <p className="text-center text-lg font-extrabold" aria-live="polite">
          <L k={label} className="items-center" />
        </p>
      </div>
    </div>
  );
}
