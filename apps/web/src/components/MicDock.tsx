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

/** The voice orb: press and hold, set into the centre of the nav in thumb reach. */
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
      className="pointer-events-none fixed inset-x-0 z-40 flex flex-col items-center"
      style={{ bottom: "calc(var(--nav-h) - 46px)" }}
    >
      {state === "listening" || (noisy && state === "idle") ? (
        <div className="mb-4 w-full max-w-3xl px-4">
          <div
            className="glass rounded-3xl border border-[#f0abfc] p-4 shadow-[0_18px_40px_-16px_rgb(147_51_234/0.45)]"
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
                className={`break-words [overflow-wrap:anywhere] text-2xl font-extrabold leading-snug ${interim ? "text-ink" : "text-muted"}`}
              >
                {interim || t.listening}
              </p>
            )}
          </div>
        </div>
      ) : (
        <p
          className={`glass mb-3 rounded-full border px-4 py-1.5 text-center text-[15px] font-bold shadow-sm ${state === "asking" ? "border-[#fcd34d] text-[#9a3412]" : "border-line text-action"}`}
          aria-live="polite"
        >
          <L k={label} className="items-center" small />
        </p>
      )}
      <div
        className="mic-wrap pointer-events-auto"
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
            <IconMic width={40} height={40} />
          )}
        </button>
      </div>
    </div>
  );
}
