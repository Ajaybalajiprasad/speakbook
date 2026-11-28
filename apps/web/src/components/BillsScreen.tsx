"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { todayIso } from "@/db/dates";
import { LANG_NAMES } from "@/i18n";
import { buildBills } from "@/logic/bills";
import { useApp } from "./AppProvider";
import { billsRequestedFor } from "./billsFlag";
import { IconCheck, IconDown, IconUp } from "./icons";
import { BalanceFigure, Empty, L, LM, PageTitle, Skeleton } from "./ui";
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

/** One row per bill after "Send bills"; each WhatsApp button opens wa.me with the text filled in. */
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
  const [requested, setRequested] = useState<boolean | null>(null);
  useEffect(() => {
    setRequested(billsRequestedFor() === vendorId);
  }, [vendorId]);

  const bills = useLiveQuery(
    () =>
      requested
        ? buildBills(vendorId, todayIso(), settings.billLanguage)
        : Promise.resolve([]),
    [requested, vendorId, settings.billLanguage],
  );

  return (
    <main>
      <PageTitle k="bills" />
      <p className="-mt-3 mb-4 text-xl font-bold text-muted">
        {vendor?.name && <span className="block">{vendor.name}</span>}
        {month(locale(lang))}
        {lang !== "en" && (
          <span className="ml-2 font-normal">{month("en-IN")}</span>
        )}
      </p>
      {(requested === null || (requested && !bills)) && <Skeleton rows={4} />}
      {requested === false && (
        <Empty>
          <L k="noBills" className="items-center" />
          <span className="mt-2 block text-lg text-muted">{t.noBillsHint}</span>
        </Empty>
      )}
      {bills && bills.length > 0 && (
        <ul className="flex flex-col gap-3">
          {bills.map((b) => {
            const done = sent.includes(b.customerId);
            const expanded = open === b.customerId;
            return (
              <li key={b.customerId} className="card p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="break-words text-2xl font-extrabold">
                      {b.name}
                    </p>
                    <p className="text-lg text-muted">
                      {LANG_NAMES[b.language]}
                    </p>
                  </div>
                  <span className="text-right">
                    <BalanceFigure n={b.total} className="text-3xl" />
                    {b.total === 0 && (
                      <span className="block text-lg font-bold text-ok">
                        ✓ {t.paidLabel}
                      </span>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-outline mt-3 w-full"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : b.customerId)}
                >
                  {expanded ? <IconUp /> : <IconDown />}
                  <LM
                    k={expanded ? "hideLines" : "showLines"}
                    className="items-start"
                    small
                  />
                </button>
                {expanded && (
                  <pre className="mt-3 whitespace-pre-wrap break-words max-h-72 overflow-y-auto rounded-2xl bg-surface p-4 font-[inherit] text-base leading-relaxed [overflow-wrap:anywhere]">
                    {b.text}
                  </pre>
                )}
                <a
                  href={b.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => markSent(b.customerId)}
                  className={`btn mt-3 w-full ${done ? "btn-sent" : b.total === 0 ? "btn-outline" : "btn-ok"}`}
                >
                  {done && <IconCheck className="shrink-0" aria-hidden />}
                  {done ? (
                    <LM k="sent" className="items-start" small />
                  ) : (
                    <L
                      k={b.total === 0 ? "sendReceipt" : "sendBill"}
                      className="items-center"
                      small
                      inverse={b.total !== 0}
                    />
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
