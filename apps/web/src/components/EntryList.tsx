"use client";

import type { ListRow } from "@/logic/answer";
import { useApp } from "./AppProvider";
import { Direction, Item, Money, qtyText, shortDate } from "./ui";

export interface RecentEntry {
  id: string;
  date: string;
  customer: string;
  item: string;
  quantity: number | null;
  unit: string | null;
  amount: number;
  kind: "sale" | "payment";
  paid: boolean;
}

/** Compact entry rows (Home "last entries"): Gave or Got arrow with its word, then who, what, how much. */
export function EntryList({ rows }: { rows: RecentEntry[] }) {
  const { t, lang } = useApp();
  return (
    <ul className="divide-y-2 divide-line rounded-2xl border-2 border-line">
      {rows.map((e) => (
        <li key={e.id} className="flex items-center gap-3 px-3 py-3">
          <Direction kind={e.kind} />
          <div className="min-w-0 flex-1">
            <p className="break-words text-xl font-bold">{e.customer}</p>
            <p className="break-words text-lg text-muted [overflow-wrap:anywhere]">
              {shortDate(e.date, lang)} ·{" "}
              {e.kind === "payment" ? (
                t.paidLabel
              ) : (
                <>
                  <Item name={e.item} /> {qtyText(e.quantity, e.unit)}
                </>
              )}
            </p>
          </div>
          <div className="text-right">
            <Money
              n={e.amount}
              className={`block text-2xl font-extrabold ${e.kind === "payment" ? "text-ok" : ""}`}
            />
            {e.kind === "sale" && (
              <span className="text-base font-bold text-muted">
                {e.paid ? t.cash : t.credit}
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Rows from a question or a "who has not paid" list. */
export function AnswerList({ rows }: { rows: ListRow[] }) {
  const { lang } = useApp();
  return (
    <ol className="divide-y-2 divide-line rounded-2xl border-2 border-line">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="break-words text-xl font-bold">{r.name}</p>
            {(r.date || r.what) && (
              <p className="break-words text-lg text-muted">
                {r.date ? shortDate(r.date, lang) : ""}
                {r.date && r.what ? " · " : ""}
                {r.what}
              </p>
            )}
          </div>
          <Money n={r.amount} className="text-2xl font-extrabold" />
        </li>
      ))}
    </ol>
  );
}
