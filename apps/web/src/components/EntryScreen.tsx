"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Image from "next/image";
import { useRef, useState } from "react";
import { db } from "@/db/db";
import { m, type MoreKey } from "@/i18n/more";
import { useTypedBox } from "@/logic/useTypedBox";
import { useVoiceTurn } from "@/logic/useVoiceTurn";
import { speak, speechLang } from "@/voice/speak";
import { useApp } from "./AppProvider";
import { Wordmark } from "./IntroScreen";
import { LangToggle } from "./LangToggle";
import { MicDock } from "./MicDock";
import { SavedCard } from "./SavedCard";
import { artFor } from "./TradeArt";
import { useReveal } from "./useReveal";
import { TypedBox, VoicePanel } from "./VoicePanel";

type Kind = "sale" | "payment" | "credit";

const KINDS = [
  { id: "sale", k: "kindSale", src: "sale", bg: "bg-lav" },
  { id: "payment", k: "kindPayment", src: "expense", bg: "bg-peach" },
  { id: "credit", k: "kindCredit", src: "credit", bg: "bg-ok-soft" },
] as const;

/**
 * /entry: one page to record by voice. The kind tiles only change the example
 * sentence (and speak it); the spoken sentence itself decides what is saved.
 */
export function EntryScreen() {
  const { lang, vendorId } = useApp();
  const turn = useVoiceTurn(lang, "home");
  const typed = useTypedBox();
  const [kind, setKind] = useState<Kind>("sale");

  const vendor = useLiveQuery(() => db.vendors.get(vendorId), [vendorId]);
  const entryId = turn.view.entryId;
  const card = useLiveQuery(async () => {
    if (!entryId) return null;
    const e = await db.entries.get(entryId);
    if (!e) return null;
    const c = await db.customers.get(e.customerId);
    return { ...e, customer: c?.name ?? "", balance: c?.balance ?? 0 };
  }, [entryId]);

  const result = useRef<HTMLDivElement>(null);
  useReveal(result, turn.view.reply + (card?.id ?? ""));

  const exampleKey = (k: Kind): MoreKey =>
    k === "sale" ? (`ex_${artFor(vendor?.trade)}` as MoreKey) : `ex_${k}`;
  const example = (l: typeof lang, k: Kind) =>
    m(l, "sayIt").replace("{ex}", m(l, exampleKey(k)));

  const pick = (k: Kind) => {
    setKind(k);
    const sl = speechLang(lang);
    speak(m(sl, exampleKey(k)), sl);
  };

  return (
    <main className="flex flex-col gap-3">
      <header className="flex items-center justify-between gap-3">
        <Wordmark />
        <LangToggle />
      </header>

      <section className="text-center">
        <h1 className="text-[1.75rem] font-extrabold leading-tight">
          {m(lang, "newEntry")}
        </h1>
        <p className="mt-1 text-[15px] leading-snug text-muted">
          {m(lang, "entrySub")}
        </p>
      </section>

      <Image
        src="/art/entry/character.webp"
        alt=""
        width={350}
        height={210}
        priority
        className="mx-auto h-28 w-auto select-none [@media(max-height:760px)]:hidden"
        draggable={false}
      />

      {typed && (
        <TypedBox onSubmit={turn.submitText} labelled={turn.noService} />
      )}

      <div className="-mt-2">
        <MicDock
          variant="hero"
          hold={turn.hold}
          phase={turn.phase}
          interim={turn.interim}
          level={turn.level}
          noisy={turn.noisy}
        />
      </div>

      {turn.phase === "idle" && !turn.hold.listening && (
        <p
          className="rounded-3xl bg-lav px-4 py-2.5 text-center text-[16px] font-semibold leading-snug text-[#2b2170]"
          aria-live="polite"
        >
          {example(lang, kind)}
        </p>
      )}

      <div ref={result} className="flex flex-col gap-4">
        <VoicePanel turn={turn} />
        {card && (
          <SavedCard
            key={card.id + turn.view.heard}
            turn={turn}
            data={card}
            trade={vendor?.trade}
            actions={turn.phase === "saved"}
          />
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {KINDS.map(({ id, k, src, bg }) => (
          <button
            key={id}
            type="button"
            aria-pressed={kind === id}
            onClick={() => pick(id)}
            className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-3xl border-2 px-1 py-2.5 text-center ${bg} ${kind === id ? "border-action" : "border-transparent"}`}
          >
            <Image
              src={`/art/entry/${src}.webp`}
              alt=""
              width={60}
              height={54}
              className="h-8 w-auto"
            />
            <span className="text-[15px] font-bold leading-tight">
              {m(lang, k)}
            </span>
            {lang !== "en" && (
              <span className="text-[12.5px] leading-tight text-muted">
                {m("en", k)}
              </span>
            )}
          </button>
        ))}
      </div>
    </main>
  );
}
