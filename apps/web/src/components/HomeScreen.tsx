"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { todayIso } from "@/db/dates";
import { db } from "@/db/db";
import {
  latestEntries,
  pendingCredit,
  queueOf,
  todaysSales,
} from "@/db/queries";
import { say } from "@/i18n";
import { m } from "@/i18n/more";
import { useVoiceTurn } from "@/logic/useVoiceTurn";
import { useTypedBox } from "@/logic/useTypedBox";
import { initVoices, speak, speaking, speechLang } from "@/voice/speak";
import { useApp } from "./AppProvider";
import { EntryList, type RecentEntry } from "./EntryList";
import {
  IconAsk,
  IconChevron,
  IconClock,
  IconPay,
  IconPlusBox,
  IconUndo,
} from "./icons";
import { Wordmark } from "./IntroScreen";
import { TradeArt } from "./TradeArt";
import { LangToggle } from "./LangToggle";
import { useReveal } from "./useReveal";
import { MicDock } from "./MicDock";
import { PendingBadge } from "./PendingBadge";
import { ResultCard } from "./ResultCard";
import { AnswerList } from "./EntryList";
import { Empty, L, Money, Skeleton } from "./ui";
import { markBillsRequested } from "./billsFlag";
import { TypedBox, VoicePanel } from "./VoicePanel";

/** Home: today's numbers, the result of the last thing said, last entries, and the mic. */
export function HomeScreen() {
  const { lang, vendorId, t, en } = useApp();
  const [tip, setTip] = useState<"hintEntry" | "hintPayment" | null>(null);
  const router = useRouter();
  const typed = useTypedBox();
  const today = todayIso();
  const turn = useVoiceTurn(lang, "home");

  const vendor = useLiveQuery(() => db.vendors.get(vendorId), [vendorId]);
  const sales = useLiveQuery(
    () => todaysSales(vendorId, today),
    [vendorId, today],
  );
  const credit = useLiveQuery(() => pendingCredit(vendorId), [vendorId]);
  const recent = useLiveQuery(async (): Promise<RecentEntry[]> => {
    const rows = await latestEntries(vendorId, 5);
    const names = new Map(
      (await db.customers.bulkGet(rows.map((r) => r.customerId))).map((c) => [
        c?.id,
        c?.name,
      ]),
    );
    return rows.map((r) => ({ ...r, customer: names.get(r.customerId) ?? "" }));
  }, [vendorId]);
  const queue = useLiveQuery(() => queueOf(vendorId), [vendorId]);
  const entryId = turn.view.entryId;
  const card = useLiveQuery(async () => {
    if (!entryId) return null;
    const e = await db.entries.get(entryId);
    if (!e) return null;
    const c = await db.customers.get(e.customerId);
    return { ...e, customer: c?.name ?? "", balance: c?.balance ?? 0 };
  }, [entryId]);

  const result = useRef<HTMLDivElement>(null);
  useReveal(
    result,
    turn.view.reply + (card?.id ?? "") + (turn.view.rows?.length ?? ""),
  );

  // "Send bills": go to the bills page, which builds the rows from the records.
  const bills = turn.view.bills;
  useEffect(() => {
    if (!bills) return;
    markBillsRequested(vendorId);
    router.push("/bills");
  }, [bills, vendorId, router]);

  // Greeting on open; if the browser blocks speech before a tap, play on first touch.
  useEffect(() => {
    let done = false;
    const sl = speechLang(lang);
    const greet = () => {
      // Only when the first try was blocked: a greeting still playing is not repeated.
      if (done || speaking()) return;
      done = true;
      speak(say(sl, [{ k: "greeting" }]), sl);
    };
    const stopVoices = initVoices();
    speak(say(sl, [{ k: "greeting" }]), sl).then((ok) => {
      if (ok) done = true;
    });
    window.addEventListener("pointerdown", greet, { once: true });
    return () => {
      stopVoices();
      window.removeEventListener("pointerdown", greet);
    };
  }, [lang]);

  const sl = speechLang(lang);
  const hint = (k: "hintEntry" | "hintPayment") => {
    setTip(k);
    speak(m(sl, k), sl);
  };
  const actions = [
    {
      key: "newEntry",
      Icon: IconPlusBox,
      onClick: () => hint("hintEntry"),
    },
    {
      key: "paymentEntry",
      Icon: IconPay,
      onClick: () => hint("hintPayment"),
    },
    { key: "askQ", Icon: IconAsk, onClick: () => router.push("/ask") },
    { key: "undoAct", Icon: IconUndo, onClick: () => turn.submitText("undo") },
  ] as const;

  return (
    <main className="relative flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <Wordmark />
        <LangToggle />
      </header>

      {/* Greeting left, trade picture right: one left edge, nothing overlaps. */}
      <section className="flex items-end gap-2">
        <div className="min-w-0 flex-1 pb-1">
          {vendor && (
            <p className="truncate text-[15px] font-bold text-action">
              {vendor.name}
            </p>
          )}
          <h1 className="mt-0.5 text-[1.75rem] font-extrabold leading-tight">
            {vendor?.owner
              ? m(lang, "hello").replace(/!$/, `, ${vendor.owner}!`)
              : m(lang, "hello")}{" "}
            <span className="text-[#f5b833]">✦</span>
          </h1>
          <p className="mt-1 text-[15px] leading-snug text-muted">
            {m(lang, "homeSub")}
          </p>
        </div>
        <TradeArt
          trade={vendor?.trade}
          priority
          className="pointer-events-none w-[38%] max-w-[180px] shrink-0"
        />
      </section>

      {typed && (
        <TypedBox onSubmit={turn.submitText} labelled={turn.noService} />
      )}

      {turn.phase !== "asking" && (
        <section className="relative grid grid-cols-2 gap-3">
          <Link
            href="/sales"
            className="flex flex-col gap-2 rounded-3xl bg-lav p-4"
          >
            <span className="flex items-center gap-2">
              <IconBars
                width={22}
                height={22}
                className="shrink-0 text-action"
              />
              <span className="min-w-0 text-[14px] font-bold leading-tight">
                {t.todaysSales}
              </span>
            </span>
            <Money
              n={sales ?? 0}
              className="block text-[1.75rem] font-extrabold leading-none tabular-nums"
            />
          </Link>
          <Link
            href="/customers?filter=owes"
            className="flex flex-col gap-2 rounded-3xl bg-peach p-4"
          >
            <span className="flex items-center gap-2">
              <IconCoins width={22} height={22} className="shrink-0" />
              <span className="min-w-0 text-[14px] font-bold leading-tight">
                {t.pendingCredit}
              </span>
            </span>
            <Money
              n={credit ?? 0}
              className="block text-[1.75rem] font-extrabold leading-none tabular-nums text-owed"
            />
          </Link>
        </section>
      )}

      <MicDock
        variant="hero"
        hold={turn.hold}
        phase={turn.phase}
        interim={turn.interim}
        level={turn.level}
        noisy={turn.noisy}
      />

      {tip && turn.phase === "idle" && (
        <p className="rounded-3xl bg-lav px-4 py-3 text-center text-[16px] font-semibold text-[#2b2170]">
          {m(lang, tip)}
        </p>
      )}

      <div ref={result} className="flex flex-col gap-5">
        <VoicePanel turn={turn} />
        {card && <ResultCard data={card} />}
        {turn.view.rows && <AnswerList rows={turn.view.rows} />}
      </div>

      <section className="grid grid-cols-4 divide-x divide-[#d9d4f5] rounded-3xl bg-lav py-3">
        {actions.map(({ key, Icon, onClick }) => (
          <button
            key={key}
            type="button"
            onClick={onClick}
            className="flex min-h-[var(--tap)] flex-col items-center justify-center gap-1 px-1 text-center"
          >
            <Icon width={28} height={28} className="text-action" />
            <span className="text-[14px] font-bold leading-tight">
              {m(lang, key)}
            </span>
            {lang !== "en" && (
              <span className="text-[12.5px] leading-tight text-muted">
                {m("en", key)}
              </span>
            )}
          </button>
        ))}
      </section>

      <PendingBadge queue={queue ?? []} onRetry={turn.retryQueue} />

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-2 px-1">
          <h2 className="flex min-w-0 items-start gap-2">
            <IconClock className="mt-0.5 shrink-0 text-action" />
            <span>
              <span className="block text-[17px] font-extrabold leading-tight">
                {t.lastEntries}
              </span>
              {lang !== "en" && (
                <span className="block text-[14px] text-muted">
                  {en.lastEntries}
                </span>
              )}
            </span>
          </h2>
          <Link
            href="/sales"
            className="flex shrink-0 items-center gap-0.5 text-[13px] font-bold text-action"
          >
            {m(lang, "seeAll")}
            <IconChevron width={18} height={18} />
          </Link>
        </div>
        {!recent && <Skeleton rows={3} />}
        {recent && !recent.length && (
          <Empty>
            <span className="flex flex-col items-center gap-2">
              <Image src="/art/notebook.webp" alt="" width={96} height={96} />
              <L k="noEntries" className="items-center" />
            </span>
          </Empty>
        )}
        {!!recent?.length && <EntryList rows={recent} />}
      </section>
    </main>
  );
}

function IconBars(p: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" {...p}>
      <rect x="4" y="18" width="6" height="12" rx="3" fill="currentColor" />
      <rect x="14" y="10" width="6" height="20" rx="3" fill="currentColor" />
      <rect x="24" y="4" width="6" height="26" rx="3" fill="currentColor" />
    </svg>
  );
}

function IconCoins(p: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="40" height="36" viewBox="0 0 40 36" aria-hidden="true" {...p}>
      <ellipse cx="14" cy="26" rx="11" ry="5" fill="#f2a516" />
      <ellipse cx="14" cy="22" rx="11" ry="5" fill="#f8c13a" stroke="#e39a0b" />
      <ellipse cx="25" cy="16" rx="11" ry="5" fill="#f2a516" />
      <ellipse cx="25" cy="12" rx="11" ry="5" fill="#f8c13a" stroke="#e39a0b" />
      <ellipse cx="25" cy="8" rx="11" ry="5" fill="#fbd165" stroke="#e39a0b" />
    </svg>
  );
}
