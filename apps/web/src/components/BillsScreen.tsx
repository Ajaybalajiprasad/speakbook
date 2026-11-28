"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { todayIso } from "@/db/dates";
import { LANG_NAMES } from "@/i18n";
import { buildBills } from "@/logic/bills";
import { useApp } from "./AppProvider";
import { m } from "@/i18n/more";
import { Avatar } from "./EntryList";
import { IconCheck, IconDown, IconSend, IconUp } from "./icons";
import { PageHeader } from "./PageHeader";
import { BalanceFigure, Empty, L, Money, Skeleton } from "./ui";
import { db } from "@/db/db";
import { locale } from "@/voice/locale";

const SENT_KEY = "sb.bills.sent";

/** Bills sent in this browser session (so "Sent" survives leaving the page). */
function readSent(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(SENT_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** This month's bill per customer; each WhatsApp button opens wa.me with the text filled in. */
export function BillsScreen() {
  const { settings, vendorId, t, lang } = useApp();
  const month = (l: string) =>
    new Date().toLocaleDateString(l, {
      month: "long",
      timeZone: "Asia/Kolkata",
    });
  const vendor = useLiveQuery(() => db.vendors.get(vendorId), [vendorId]);
  const [open, setOpen] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>(readSent);
  const markSent = (id: string) =>
    setSent((cur) => {
      const next = cur.includes(id) ? cur : [...cur, id];
      try {
        sessionStorage.setItem(SENT_KEY, JSON.stringify(next));
      } catch {
        /* storage blocked: kept until the page is left */
      }
      return next;
    });
  const bills = useLiveQuery(
    () => buildBills(vendorId, todayIso(), settings.billLanguage),
    [vendorId, settings.billLanguage],
  );
  const due = bills?.reduce((sum, b) => sum + Math.max(b.total, 0), 0) ?? 0;

  return (
    <main className="flex flex-col gap-4">
      <PageHeader
        back={{ href: "/customers", label: t.navCustomers }}
        title={t.bills}
        sub={[vendor?.name, month(locale(lang))].filter(Boolean).join(" · ")}
      />

      {!bills && <Skeleton rows={4} />}
      {bills && !bills.length && (
        <Empty>
          <L k="noBills" className="items-center" />
        </Empty>
      )}
      {bills && bills.length > 0 && (
        <>
          <section className="flex items-center justify-between gap-3 rounded-3xl bg-owed-soft px-5 py-4">
            <span className="text-[15px] font-bold text-owed">
              {m(lang, "owesYou")} · {bills.filter((b) => b.total > 0).length}
            </span>
            <Money
              n={due}
              className="text-[1.6rem] font-extrabold leading-none tabular-nums text-owed"
            />
          </section>
          <ul className="card divide-y divide-line overflow-hidden">
            {bills.map((b) => {
              const done = sent.includes(b.customerId);
              const expanded = open === b.customerId;
              return (
                <li
                  key={b.customerId}
                  className="flex flex-col gap-2 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={b.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-bold leading-snug">
                        {b.name}
                      </p>
                      <p className="text-[14px] leading-snug text-muted">
                        {LANG_NAMES[b.language]}
                      </p>
                    </div>
                    {b.total === 0 ? (
                      <span className="flex items-center gap-1 text-[14px] font-bold text-ok">
                        <IconCheck width={16} height={16} />
                        {t.paidLabel}
                      </span>
                    ) : (
                      <BalanceFigure n={b.total} className="text-[17px]" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="flex min-h-11 items-center gap-1 whitespace-nowrap pr-2 text-[14px] font-bold text-action"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : b.customerId)}
                    >
                      {expanded ? (
                        <IconUp width={18} height={18} />
                      ) : (
                        <IconDown width={18} height={18} />
                      )}
                      {m(lang, expanded ? "hideLines" : "showLines")}
                    </button>
                    <a
                      href={b.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => markSent(b.customerId)}
                      className={`ml-auto flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[14px] font-bold ${done ? "bg-ok-soft text-ok" : "bg-ok text-white"}`}
                    >
                      {done ? (
                        <>
                          <IconCheck width={16} height={16} />
                          {m(lang, "sent")}
                        </>
                      ) : (
                        <>
                          <IconSend width={16} height={16} />
                          {b.total === 0 ? t.sendReceipt : t.sendBill}
                        </>
                      )}
                    </a>
                  </div>
                  {expanded && (
                    <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-surface p-4 font-[inherit] text-[15px] leading-relaxed [overflow-wrap:anywhere]">
                      {b.text}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}
