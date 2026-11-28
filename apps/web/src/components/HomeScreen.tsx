"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { todayIso } from "@/db/dates";
import { db } from "@/db/db";
import {
  latestEntries,
  pendingCredit,
  queueOf,
  todaysSales,
} from "@/db/queries";
import { say } from "@/i18n";
import { useVoiceTurn } from "@/logic/useVoiceTurn";
import { useTypedBox } from "@/logic/useTypedBox";
import { initVoices, speak, speechLang } from "@/voice/speak";
import { useApp } from "./AppProvider";
import { EntryList, type RecentEntry } from "./EntryList";
import { IconChevron } from "./icons";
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
  const { lang, vendorId } = useApp();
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
      if (done) return;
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

  return (
    <main className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">SpeakBook</h1>
        {vendor && (
          <p className="truncate text-lg font-bold text-muted">{vendor.name}</p>
        )}
      </header>

      {typed && <TypedBox onSubmit={turn.submitText} />}

      <div ref={result} className="flex flex-col gap-5">
        <VoicePanel turn={turn} />

        {card && (
          <ResultCard
            data={card}
            onUndo={turn.undoCard}
            changed={turn.view.parsed?.intent === "correction"}
          />
        )}

        {turn.view.rows && <AnswerList rows={turn.view.rows} />}
      </div>

      {turn.phase !== "asking" && (
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-surface p-4">
            <p className="text-lg font-bold">
              <L k="todaysSales" />
            </p>
            <Money
              n={sales ?? 0}
              className="mt-1 block text-4xl font-extrabold"
            />
          </div>
          <Link
            href="/customers?filter=owes"
            className="flex items-center justify-between gap-1 rounded-2xl bg-owed-soft p-4"
          >
            <span>
              <span className="block text-lg font-bold">
                <L k="pendingCredit" />
              </span>
              <Money
                n={credit ?? 0}
                className="mt-1 block text-4xl font-extrabold text-owed"
              />
            </span>
            <IconChevron className="shrink-0 text-owed" />
          </Link>
        </section>
      )}

      <PendingBadge queue={queue ?? []} onRetry={turn.retryQueue} />

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold">
          <L k="lastEntries" />
        </h2>
        {!recent && <Skeleton rows={3} />}
        {recent && !recent.length && (
          <Empty>
            <L k="noEntries" className="items-center" />
          </Empty>
        )}
        {!!recent?.length && <EntryList rows={recent} />}
      </section>

      <div style={{ height: "var(--dock-h)" }} aria-hidden="true" />
      <MicDock hold={turn.hold} phase={turn.phase} />
    </main>
  );
}
