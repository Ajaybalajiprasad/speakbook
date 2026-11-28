"use client";

import type { ListRow } from "@/logic/answer";
import { useApp } from "./AppProvider";
import { m } from "@/i18n/more";
import { IconGave, IconGot } from "./icons";
import { Item, Money, qtyText, shortDate } from "./ui";

const TINTS = [
  ["#e0e7ff", "#3730a3"],
  ["#fae8ff", "#86198f"],
  ["#dcfce7", "#166534"],
  ["#ffedd5", "#9a3412"],
  ["#cffafe", "#155e75"],
  ["#fce7f3", "#9d174d"],
];

/** Initials on a soft tint picked from the name, with a Gave / Got arrow badge. */
export function Avatar({
  name,
  kind,
}: {
  name: string;
  kind: "sale" | "payment";
}) {
  const [bg, fg] =
    TINTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
  // "Door 12" shows 12; "Ravi Kumar" shows RK.
  const num = name.match(/\d+/)?.[0];
  const initials =
    num ??
    name
      .split(/\s+/)
      .map((w) => [...w][0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase();
  const Ico = kind === "sale" ? IconGave : IconGot;
  return (
    <span
      className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold"
      style={{ background: bg, color: fg }}
      aria-hidden="true"
    >
      {initials}
      <span
        className={`absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-white ${kind === "sale" ? "bg-ink text-white" : "bg-ok text-white"}`}
      >
        <Ico width={12} height={12} />
      </span>
    </span>
  );
}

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
    <ul className="card divide-y divide-line overflow-hidden">
      {rows.map((e) => (
        <li key={e.id} className="flex items-center gap-3 px-4 py-3">
          <Avatar name={e.customer} kind={e.kind} />
          <div className="min-w-0 flex-1">
            <p className="break-words text-lg font-bold leading-tight">
              {e.customer}
            </p>
            <p className="break-words text-base text-muted [overflow-wrap:anywhere]">
              {m(lang, e.kind === "sale" ? "gave" : "got")} ·{" "}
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
          <div className="flex flex-col items-end gap-1">
            <Money
              n={e.amount}
              className={`block text-xl font-extrabold tabular-nums ${e.kind === "payment" ? "text-ok" : ""}`}
            />
            {e.kind === "sale" && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${e.paid ? "bg-ok-soft text-ok" : "bg-owed-soft text-owed"}`}
              >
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
    <ol className="card divide-y divide-line overflow-hidden">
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
