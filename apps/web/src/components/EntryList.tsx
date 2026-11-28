"use client";

import type { ListRow } from "@/logic/answer";
import { useApp } from "./AppProvider";
import { m } from "@/i18n/more";
import Link from "next/link";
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
  kind?: "sale" | "payment";
}) {
  const [bg, fg] =
    TINTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
  // "Door 5" shows D5; "Ravi Kumar" shows RK.
  const num = name.match(/\d+/)?.[0];
  const initials = num
    ? `${[...name.trim()][0]?.toUpperCase() ?? ""}${num}`.slice(0, 3)
    : name
        .split(/\s+/)
        .map((w) => [...w][0] ?? "")
        .join("")
        .slice(0, 2)
        .toUpperCase();
  const Ico = kind === "sale" ? IconGave : IconGot;
  return (
    <span
      className="relative flex size-11 shrink-0 items-center justify-center rounded-xl text-base font-extrabold"
      style={{ background: bg, color: fg }}
      aria-hidden="true"
    >
      {initials}
      {kind && (
        <span
          className={`absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-white ${kind === "sale" ? "bg-ink text-white" : "bg-ok text-white"}`}
        >
          <Ico width={12} height={12} />
        </span>
      )}
    </span>
  );
}

export interface RecentEntry {
  id: string;
  customerId?: string;
  date: string;
  customer: string;
  item: string;
  quantity: number | null;
  unit: string | null;
  amount: number;
  kind: "sale" | "payment";
  paid: boolean;
}

/** Entry rows (Home "last entries"): avatar, who, what and when on one line, amount and its state. */
export function EntryList({
  rows,
  showDate = true,
}: {
  rows: RecentEntry[];
  /** Off when the list sits under a day heading. */
  showDate?: boolean;
}) {
  const { t, lang } = useApp();
  return (
    <ul className="card divide-y divide-line overflow-hidden">
      {rows.map((e) => {
        const sale = e.kind === "sale";
        const body = (
          <>
            <Avatar name={e.customer} kind={e.kind} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-bold leading-snug">
                {e.customer}
              </p>
              <p className="truncate text-[14px] leading-snug text-muted">
                {sale && (
                  <>
                    <Item name={e.item} /> {qtyText(e.quantity, e.unit)}
                  </>
                )}
                {sale && showDate && " · "}
                {(showDate || !sale) &&
                  (showDate ? shortDate(e.date, lang) : t.paidLabel)}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <Money
                n={e.amount}
                className={`block text-[17px] font-extrabold leading-none tabular-nums ${sale ? "" : "text-ok"}`}
              />
              <span
                className={`rounded-full px-2 py-0.5 text-[12px] font-bold leading-tight ${!sale || e.paid ? "bg-ok-soft text-ok" : "bg-owed-soft text-owed"}`}
              >
                {sale ? (e.paid ? t.cash : t.credit) : m(lang, "got")}
              </span>
            </div>
          </>
        );
        const row = "flex items-center gap-3 px-4 py-3";
        return (
          <li key={e.id}>
            {e.customerId ? (
              <Link href={`/customers/${e.customerId}`} className={row}>
                {body}
              </Link>
            ) : (
              <div className={row}>{body}</div>
            )}
          </li>
        );
      })}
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
            <p className="break-words text-[16px] font-bold leading-snug">
              {r.name}
            </p>
            {(r.date || r.what) && (
              <p className="break-words text-[14px] leading-snug text-muted">
                {r.date ? shortDate(r.date, lang) : ""}
                {r.date && r.what ? " · " : ""}
                {r.what}
              </p>
            )}
          </div>
          <Money
            n={r.amount}
            className="shrink-0 text-[17px] font-extrabold tabular-nums"
          />
        </li>
      ))}
    </ol>
  );
}
