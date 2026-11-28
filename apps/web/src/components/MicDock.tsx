"use client";

import type { Phase } from "@/logic/useVoiceTurn";
import { type MicMode, useMicMotion, useWave } from "@/motion/anim";
import { useApp } from "./AppProvider";
import { noisyText } from "@/i18n/more";
import { IconMic, IconWarn } from "./icons";
import { L, type LabelKey } from "./ui";

interface Hold {
  listening: boolean;
  start: () => void;
  stop: () => void;
}

const BARS = [0.35, 0.55, 0.8, 0.5, 1, 0.65, 0.85, 0.45, 0.3];

/** Voice bars beside a big mic: sway while idle, bounce while listening. */
export function Wave({
  mode,
  flip = false,
}: {
  mode: MicMode;
  flip?: boolean;
}) {
  const bars = flip ? [...BARS].reverse() : BARS;
  const ref = useWave(mode);
  const on = mode === "listening";
  return (
    <div
      ref={ref}
      className="wave"
      data-on={on ? "1" : undefined}
      aria-hidden="true"
    >
      {bars.map((h, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed decorative bars
          key={i}
          style={{
            height: `${Math.round(h * 56)}px`,
            opacity: 0.45 + h * 0.55,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Press-and-hold mic. `hero`: the big mic in the middle of Home, with voice bars
 * and the state words under it. `float`: fixed above the nav (Ask).
 */
export function MicDock({
  hold,
  phase,
  interim = "",
  level = 0,
  noisy = false,
  variant = "float",
}: {
  hold: Hold;
  phase: Phase;
  /** Live words while held (online recognition). */
  interim?: string;
  /** Mic level 0..1 (offline recording only); 0 hides the meter ring. */
  level?: number;
  noisy?: boolean;
  variant?: "hero" | "float";
}) {
  const { t, en, lang } = useApp();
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
  const hero = variant === "hero";
  const mode: MicMode =
    state === "listening"
      ? metered
        ? "off"
        : "listening"
      : state === "idle"
        ? "idle"
        : "off";
  const { micRef, ringRef } = useMicMotion(mode);

  const button = (
    <div
      className="mic-wrap pointer-events-auto"
      style={{ "--lvl": level } as React.CSSProperties}
    >
      {metered && <span className="mic-level" aria-hidden="true" />}
      <button
        ref={micRef}
        type="button"
        className={`mic ${hero ? "mic-hero" : ""}`}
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
          <IconMic width={hero ? 64 : 40} height={hero ? 64 : 40} />
        )}
      </button>
      <span ref={ringRef} className="mic-ring" aria-hidden="true" />
    </div>
  );

  const live = (state === "listening" || (noisy && state === "idle")) && (
    <div
      className="glass w-full rounded-3xl border border-[#d9d2fb] p-4 shadow-[0_18px_40px_-16px_rgb(61_47_163/0.45)]"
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
  );

  if (hero)
    return (
      <section className="flex flex-col items-center gap-3 pt-3">
        <div className="flex items-center gap-5">
          <Wave mode={mode} />
          {button}
          <Wave mode={mode} flip />
        </div>
        <p className="mt-2 text-center" aria-live="polite">
          <span
            className={`block text-[1.4rem] font-extrabold leading-tight ${state === "asking" ? "text-[#9a3412]" : "text-ink"}`}
          >
            {t[label]}
          </span>
          {lang !== "en" && (
            <span className="block text-base text-muted">{en[label]}</span>
          )}
        </p>
        {live}
      </section>
    );

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 flex flex-col items-center"
      style={{ bottom: "calc(var(--nav-h) + 4px)" }}
    >
      {live ? (
        <div className="mb-4 w-full max-w-3xl px-4">{live}</div>
      ) : (
        <p
          className={`glass mb-3 rounded-full border px-4 py-1.5 text-center text-[15px] font-bold shadow-sm ${state === "asking" ? "border-[#fcd34d] text-[#9a3412]" : "border-line text-action"}`}
          aria-live="polite"
        >
          <L k={label} className="items-center" />
        </p>
      )}
      {button}
    </div>
  );
}
