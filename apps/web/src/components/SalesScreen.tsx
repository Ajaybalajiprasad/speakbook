"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { todayIso } from "@/db/dates";
import { db } from "@/db/db";
import { latestEntries } from "@/db/queries";
import { m } from "@/i18n/more";
import { useApp } from "./AppProvider";
import { EntryList, type RecentEntry } from "./EntryList";
import { PageHeader } from "./PageHeader";
import { Empty, LM, Money, shortDate, Skeleton } from "./ui";

/** Entries: today's totals, then every entry newest first, one card per day. */
export function SalesScreen() {
  const { t, lang, vendorId } = useApp();
  const today = todayIso();
  const data = useLiveQuery(async () => {
    // shortcut: last 200 entries only; add paging when a shop has more history.
    const rows = await latestEntries(vendorId, 200);
    const names = new Map(
      (await db.customers.bulkGet(rows.map((r) => r.customerId))).map((c) => [
        c?.id,
        c?.name ?? "",
      ]),
    );
    const days = new Map<string, RecentEntry[]>();
    for (const r of [...rows].sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    )) {
      const list = days.get(r.date) ?? [];
      list.push({ ...r, customer: names.get(r.customerId) ?? "" });
      days.set(r.date, list);
    }
    return [...days.entries()];
  }, [vendorId]);

  const todays = data?.find(([d]) => d === today)?.[1] ?? [];
  const sold = todays
    .filter((e) => e.kind === "sale")
    .reduce((s, e) => s + e.amount, 0);
  const got = todays
    .filter((e) => e.kind === "payment" || e.paid)
    .reduce((s, e) => s + e.amount, 0);

  return (
    <main className="flex flex-col gap-4">
      <PageHeader
        title={m(lang, "navEntries")}
        action={
          <Link
            href="/entry"
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-action px-4 text-[15px] font-bold text-white"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            {m(lang, "newEntry")}
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2 rounded-3xl bg-lav p-4">
          <span className="text-[14px] font-bold leading-tight">
            {t.todaysSales}
          </span>
          <Money
            n={sold}
            className="text-[1.6rem] font-extrabold leading-none tabular-nums"
          />
        </div>
        <div className="flex flex-col gap-2 rounded-3xl bg-ok-soft p-4">
          <span className="text-[14px] font-bold leading-tight">
            {m(lang, "got")}
          </span>
          <Money
            n={got}
            className="text-[1.6rem] font-extrabold leading-none tabular-nums text-ok"
          />
        </div>
      </section>

      {!data && <Skeleton rows={4} />}
      {data && !data.length && (
        <Empty>
          <LM k="noSalesToday" className="items-center" />
        </Empty>
      )}
      {data?.map(([day, rows]) => {
        const total = rows
          .filter((e) => e.kind === "sale")
          .reduce((sum, e) => sum + e.amount, 0);
        return (
          <section key={day} className="flex flex-col gap-2">
            <h2 className="flex items-baseline justify-between px-1 text-[15px] font-extrabold">
              {shortDate(day, lang)}
              {total > 0 && (
                <Money
                  n={total}
                  className="text-[14px] font-bold text-muted tabular-nums"
                />
              )}
            </h2>
            <EntryList rows={rows} showDate={false} />
          </section>
        );
      })}
    </main>
  );
}
