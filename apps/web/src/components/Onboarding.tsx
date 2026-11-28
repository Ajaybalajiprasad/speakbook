"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { Lang } from "@/api/types";
import { db } from "@/db/db";
import { demoVendorFor, ensureSeeded } from "@/db/seed";
import { setActiveVendor, setAppLanguage } from "@/db/settings";
import { LANG_NAMES, LANGS, strings } from "@/i18n";
import { m } from "@/i18n/more";
import { createVendor } from "@/logic/business";
import { useEnter, useMicMotion, usePop } from "@/motion/anim";
import { speak } from "@/voice/speak";
import { type HoldResult, useHoldToTalk } from "@/voice/useHoldToTalk";
import { IconCheck, IconChevron, IconMic, IconWarn } from "./icons";
import { Wave } from "./MicDock";
import { MORE_TRADES, type Trade, TRADES } from "./trades";
import { Wordmark } from "./IntroScreen";

const ENGLISH_NAMES = {
  ta: "Tamil",
  te: "Telugu",
  kn: "Kannada",
  ml: "Malayalam",
  bn: "Bengali",
  mr: "Marathi",
  gu: "Gujarati",
  en: "English",
} as const;

/** Main trade cards (icon from the owner's screen-03 mockup) and the trade text stored on a new business. */

const PAGE =
  "mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5";

/** Onboarding steps after the intro: language, voice check, business, setup. */
const STEPS = 4;

function Top({
  onBack,
  label,
  at,
}: {
  onBack: () => void;
  label: string;
  /** 1-based step for the progress bar. */
  at: number;
}) {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Wordmark />
        <button
          type="button"
          className="min-h-11 rounded-full px-3 text-base font-bold text-muted"
          onClick={onBack}
        >
          {label}
        </button>
      </div>
      <div
        className="flex justify-center gap-1.5"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={STEPS}
        aria-valuenow={at}
      >
        {Array.from({ length: STEPS }, (_, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed step dots
            key={i}
            className={`h-2 w-9 rounded-full ${i < at ? "bg-action" : "bg-lav"}`}
          />
        ))}
      </div>
    </header>
  );
}

/** /onboarding/language: each card names itself in its own script. */
export function LanguageStep() {
  const router = useRouter();
  const enter = useEnter<HTMLElement>();
  return (
    <main ref={enter} className={PAGE}>
      <Top onBack={() => router.push("/onboarding")} label="Back" at={1} />

      <section className="mt-4 flex items-end gap-3">
        <div className="min-w-0 flex-1 pb-4">
          <h1 className="text-[1.6rem] font-extrabold leading-tight tracking-tight text-ink">
            Which language do you speak?
          </h1>
          <p className="mt-2 text-base text-muted">
            You can change it later in Settings.
          </p>
        </div>
        <Image
          src="/art/intro/woman.webp"
          alt=""
          width={572}
          height={667}
          priority
          className="h-28 w-auto shrink-0 min-[400px]:h-36"
        />
      </section>

      <ul className="mt-2 grid grid-cols-2 gap-3">
        {LANGS.map((l) => (
          <li key={l}>
            <button
              type="button"
              lang={l}
              className="flex min-h-16 w-full flex-col items-start justify-center rounded-2xl border border-line bg-bg px-4 py-2 text-left shadow-[0_1px_2px_rgb(27_26_58/0.06)] active:border-action active:bg-lav"
              onClick={() => {
                router.push(`/onboarding/${l}/voice`);
                // Inside the tap, so the browser allows the audio.
                speak(m(l, "tryVoice"), l);
              }}
            >
              <span className="text-xl font-bold text-ink">
                {LANG_NAMES[l]}
              </span>
              {l !== "en" && (
                <span className="text-sm text-muted" lang="en">
                  {ENGLISH_NAMES[l]}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** A block that springs in when it appears. */
function Pop({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  const ref = usePop<HTMLSpanElement>();
  return (
    <span ref={ref} className={className}>
      {children}
    </span>
  );
}

type Check = "idle" | "ok" | "retry" | "denied" | "unsupported";

/** /onboarding/[lang]/voice: hold the mic and say anything, so the user learns the gesture and we know the mic works. */
export function VoiceCheck({ lang }: { lang: Lang }) {
  const router = useRouter();
  const onBack = () => router.push("/onboarding/language");
  const onDone = () => router.push(`/onboarding/${lang}/business`);
  const t = strings(lang).labels;
  const [check, setCheck] = useState<Check>("idle");
  const [heard, setHeard] = useState("");

  const onResult = useCallback(
    (r: HoldResult) => {
      if (r.type === "text" && r.text.trim()) {
        setHeard(r.text.trim());
        setCheck("ok");
        speak(m(lang, "gotIt"), lang);
      } else if (r.type === "audio") {
        // Recorded offline or without a speech service: the mic works, words come later.
        setHeard("");
        setCheck("ok");
        speak(m(lang, "gotIt"), lang);
      } else if (r.type === "error" && r.error === "denied") {
        setCheck("denied");
      } else if (
        r.type === "error" &&
        (r.error === "unsupported" || r.error === "no_service")
      ) {
        setCheck("unsupported");
      } else {
        setCheck("retry");
        speak(m(lang, "notCaught"), lang);
      }
    },
    [lang],
  );
  const hold = useHoldToTalk(lang, onResult);
  const ok = check === "ok";
  const { micRef, ringRef } = useMicMotion(
    hold.listening ? "listening" : "idle",
  );
  const enter = useEnter<HTMLElement>();

  return (
    <main ref={enter} className={PAGE} lang={lang}>
      <Top onBack={onBack} label={m(lang, "backBtn")} at={2} />

      <h1 className="mt-6 text-center text-[1.6rem] font-extrabold leading-tight tracking-tight text-ink">
        {m(lang, "tryVoice")}
      </h1>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-7 py-6">
        <div className="flex items-center gap-3">
          <Wave mode={hold.listening ? "listening" : "idle"} />
          <div className="mic-wrap">
            <button
              ref={micRef}
              type="button"
              className="mic mic-hero"
              data-state={hold.listening ? "listening" : "idle"}
              aria-label={t.pressAndSpeak}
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
              <IconMic width={64} height={64} />
            </button>
            <span ref={ringRef} className="mic-ring" aria-hidden="true" />
          </div>
          <Wave mode={hold.listening ? "listening" : "idle"} flip />
        </div>
        <p
          className={`max-w-[18rem] text-center text-lg ${hold.listening ? "font-extrabold text-[#c0307a]" : "text-muted"}`}
          aria-live="polite"
        >
          {hold.listening ? t.listening : m(lang, "tryHint")}
        </p>
        {hold.listening && hold.interim && (
          <p className="max-w-full break-words rounded-2xl bg-bg px-4 py-2 text-center text-lg text-ink [overflow-wrap:anywhere]">
            {hold.interim}
          </p>
        )}
      </div>

      <div aria-live="polite">
        {ok && !hold.listening && (
          <Pop className="flex items-start gap-3 rounded-2xl bg-ok-soft p-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bg text-ok">
              <IconCheck width={20} height={20} />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-extrabold text-ok">
                {m(lang, "gotIt")}
              </p>
              {heard && (
                <p className="break-words text-base text-ink [overflow-wrap:anywhere]">
                  “{heard}”
                </p>
              )}
            </div>
          </Pop>
        )}
        {!ok && check !== "idle" && !hold.listening && (
          <p className="flex items-start gap-3 rounded-2xl bg-peach p-4 text-lg font-bold text-ink [overflow-wrap:anywhere]">
            <IconWarn className="mt-0.5 shrink-0 text-[#9a3412]" />
            {check === "denied"
              ? t.micDenied
              : check === "unsupported"
                ? t.noSpeech
                : m(lang, "notCaught")}
          </p>
        )}
      </div>

      <button
        type="button"
        className={`btn btn-lg mt-4 w-full text-xl ${ok ? "btn-solid" : "btn-outline"}`}
        onClick={onDone}
      >
        {m(lang, ok ? "continueBtn" : "skipBtn")}
      </button>
    </main>
  );
}

const ARROW = (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/** /onboarding/[lang]/business: pick the business, then Continue to the setup step. */
export function TradePicker({ lang }: { lang: Lang }) {
  const router = useRouter();
  const onBack = () => router.push(`/onboarding/${lang}/voice`);
  const [sel, setSel] = useState<Trade | null>(null);
  const [more, setMore] = useState(false);
  const isMore = sel != null && MORE_TRADES.some((t) => t.id === sel.id);
  const finish = () => {
    if (sel) router.push(`/onboarding/${lang}/setup?trade=${sel.id}`);
  };

  const enter = useEnter<HTMLElement>();
  const on = "border-action bg-lav";
  const off = "border-line bg-bg";

  return (
    <main ref={enter} className={`${PAGE} pb-0!`} lang={lang}>
      <Top onBack={onBack} label={m(lang, "backBtn")} at={3} />

      <h1 className="mt-4 text-center text-[1.5rem] font-extrabold leading-tight tracking-tight text-ink">
        {m(lang, "whatDo")}
      </h1>
      <p className="mt-1.5 text-center text-base text-muted">
        {m(lang, "whatDoSub")}
      </p>

      <ul className="mt-4 grid grid-cols-2 gap-2.5">
        {TRADES.map((t) => {
          const { k, icon } = t;
          const picked = sel?.id === t.id;
          return (
            <li key={k}>
              <button
                type="button"
                aria-pressed={picked}
                className={`relative flex h-full min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2 text-center ${picked ? on : off}`}
                onClick={() => setSel(t)}
              >
                {picked && (
                  <Pop className="absolute -right-1.5 -top-1.5 flex size-7 items-center justify-center rounded-full bg-action text-white">
                    <IconCheck width={16} height={16} />
                  </Pop>
                )}
                <Image
                  src={`/art/trade/${icon}.webp`}
                  alt=""
                  width={76}
                  height={64}
                  className="h-10 w-auto"
                />
                <span className="text-[1.05rem] font-bold leading-tight text-ink">
                  {m(lang, k)}
                </span>
                {lang !== "en" && (
                  <span className="-mt-1 text-[13px] text-muted" lang="en">
                    {m("en", k)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        aria-expanded={more}
        className={`mt-3 flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 text-left ${isMore ? on : "border-transparent bg-lav"}`}
        onClick={() => setMore((v) => !v)}
      >
        <span
          className="grid size-6 shrink-0 grid-cols-2 gap-0.5"
          aria-hidden="true"
        >
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="rounded-[3px] border-2 border-action" />
          ))}
        </span>
        <span className="min-w-0 flex-1 text-[1.05rem] font-bold text-ink">
          {isMore && sel ? m(lang, sel.k) : m(lang, "tradeOther")}
        </span>
        <IconChevron
          width={22}
          height={22}
          className={`shrink-0 text-action transition-transform ${more ? "rotate-90" : ""}`}
        />
      </button>
      {more && (
        <ul className="mt-2 flex flex-col overflow-hidden rounded-2xl border border-line bg-bg">
          {MORE_TRADES.map((t) => {
            const { k } = t;
            const picked = sel?.id === t.id;
            return (
              <li key={k} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  aria-pressed={picked}
                  className={`flex min-h-13 w-full items-center justify-between px-4 py-3 text-left text-lg font-bold ${picked ? "bg-lav text-action" : "text-ink"}`}
                  onClick={() => {
                    setSel(t);
                    setMore(false);
                  }}
                >
                  {m(lang, k)}
                  {picked && <IconCheck width={20} height={20} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="min-h-4 flex-1" aria-hidden="true" />
      {/* Pinned: Continue stays in thumb reach while the list scrolls. */}
      <div className="sticky bottom-0 -mx-6 bg-page px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <button
          type="button"
          disabled={!sel}
          className="btn btn-solid btn-lg w-full text-xl disabled:opacity-40"
          onClick={finish}
        >
          {m(lang, "continueBtn")}
          {ARROW}
        </button>
      </div>
    </main>
  );
}

/**
 * /onboarding/[lang]/setup: the shop name (typed or said) and, optionally, the
 * owner's name. Always makes a new, empty business; "Try with sample data"
 * opens a seeded demo shop instead. Ends onboarding.
 */
export function SetupStep({ lang, trade }: { lang: Lang; trade: Trade }) {
  const router = useRouter();
  const t = strings(lang).labels;
  const [name, setName] = useState("");
  const [owner, setOwner] = useState("");
  const [busy, setBusy] = useState(false);
  const enter = useEnter<HTMLElement>();
  const onResult = useCallback((r: HoldResult) => {
    if (r.type === "text" && r.text.trim()) setName(r.text.trim());
  }, []);
  const hold = useHoldToTalk(lang, onResult);
  const { micRef, ringRef } = useMicMotion(
    hold.listening ? "listening" : "idle",
  );

  const finish = async (useTyped: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await ensureSeeded();
      const typed = useTyped ? name.trim() : "";
      const who = useTyped ? owner.trim() : "";
      // Every trade starts an empty shop; the demo shops are only behind "Try with sample data".
      const { id } = await createVendor({
        name: typed || m(lang, trade.k),
        trade: trade.trade,
      });
      if (who) await db.vendors.update(id, { owner: who });
      // Last: this ends onboarding (AppProvider then leaves /onboarding for Home).
      await setAppLanguage(lang);
    } finally {
      setBusy(false);
    }
  };

  // Opens a seeded demo shop: the one for this trade, else the first one.
  const trySample = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const demo = await demoVendorFor(trade.trade);
      if (demo) await setActiveVendor(demo.id);
      await setAppLanguage(lang);
    } finally {
      setBusy(false);
    }
  };

  const field =
    "min-h-16 w-full rounded-2xl border border-line bg-bg px-4 text-lg text-ink placeholder:text-muted focus:border-action";

  return (
    <main ref={enter} className={`${PAGE} pb-0!`} lang={lang}>
      <Top
        onBack={() => router.push(`/onboarding/${lang}/business`)}
        label={m(lang, "backBtn")}
        at={4}
      />

      <div className="mx-auto mt-2 flex h-24 w-full max-w-[14rem] items-end justify-center min-[400px]:h-28">
        <Image
          src={`/art/${trade.art}.webp`}
          alt=""
          width={251}
          height={173}
          priority
          className="max-h-full w-auto object-contain"
        />
      </div>

      <h1 className="mt-2 text-center text-[1.4rem] font-extrabold leading-tight tracking-tight text-ink">
        {m(lang, "setupTitle")}
      </h1>
      <p className="mt-1 text-center text-base text-muted">
        {m(lang, "setupSub")}
      </p>

      <div className="relative mt-3">
        <input
          className={`${field} pr-16 text-xl font-bold`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={m(lang, "shopEg")}
          aria-label={m(lang, "setupTitle")}
          autoComplete="organization"
        />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          <div className="mic-wrap">
            <button
              ref={micRef}
              type="button"
              className="mic size-11!"
              data-state={hold.listening ? "listening" : "idle"}
              aria-label={t.pressAndSpeak}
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
      </div>
      <p
        className="mt-1.5 min-h-6 text-center text-base font-bold text-[#c0307a]"
        aria-live="polite"
      >
        {hold.listening && (
          <span className="inline-flex items-center gap-2">
            <svg
              width="22"
              height="16"
              viewBox="0 0 22 16"
              fill="currentColor"
              aria-hidden="true"
            >
              {[
                [0, 5, 6],
                [5, 2, 12],
                [10, 0, 16],
                [15, 3, 10],
                [20, 6, 4],
              ].map(([x, y, h]) => (
                <rect key={x} x={x} y={y} width="2.5" height={h} rx="1.25" />
              ))}
            </svg>
            {hold.interim || t.listening}
          </span>
        )}
      </p>

      <label className="mt-1 flex flex-col gap-1.5 text-base font-bold text-ink">
        {m(lang, "ownerLabel")}
        <input
          className={`${field} min-h-14 font-normal`}
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          placeholder={m(lang, "ownerEg")}
          autoComplete="given-name"
        />
      </label>

      <p className="mt-3 flex items-center gap-3 rounded-2xl bg-lav px-4 py-2.5 text-[15px] font-bold text-ink">
        <IconMic width={26} height={26} className="shrink-0 text-action" />
        {m(lang, "setupTip")}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={trySample}
        className="mt-2 min-h-11 self-center text-[15px] font-bold text-action underline underline-offset-4"
      >
        {m(lang, "trySample")}
      </button>

      <div className="min-h-4 flex-1" aria-hidden="true" />
      {/* Pinned: the start button stays in thumb reach. */}
      <div className="sticky bottom-0 -mx-6 bg-page px-6 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3">
        <button
          type="button"
          disabled={busy}
          className="btn btn-solid btn-lg w-full text-xl disabled:opacity-60"
          onClick={() => finish(true)}
        >
          {m(lang, "startBtn")}
          {ARROW}
        </button>
        <button
          type="button"
          disabled={busy}
          className="mt-1 min-h-12 w-full text-base font-bold text-muted"
          onClick={() => finish(false)}
        >
          {m(lang, "laterBtn")}
        </button>
      </div>
    </main>
  );
}
