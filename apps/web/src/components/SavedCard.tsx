"use client";

import Image from "next/image";
import { useState } from "react";
import { m } from "@/i18n/more";
import type { useVoiceTurn } from "@/logic/useVoiceTurn";
import { useApp } from "./AppProvider";
import { IconCheck, IconMic } from "./icons";
import { artFor } from "./TradeArt";
import { BalanceFigure, Item, L, Money, qtyText, shortDate } from "./ui";

type Turn = ReturnType<typeof useVoiceTurn>;

export interface CardData {
  id: string;
  customer: string;
  item: string;
  quantity: number | null;
  unit: string | null;
  amount: number;
  kind: "sale" | "payment";
  paid: boolean;
  date: string;
  dueDate: string | null;
  extra: Record<string, number | string>;
  balance: number;
}

const WAVE = [
  [0, 7, 6],
  [5, 4, 12],
  [10, 0, 20],
  [15, 4, 12],
  [20, 7, 6],
];

/**
 * The entry just saved (owner's Screen 07): what was heard, what was saved,
 * then ✓ OK, Edit (say the fix) or Remove (undo). Saved first, as the brief says.
 * `actions={false}` while a follow-up question is open: rows only, the question is on VoicePanel.
 */
export function SavedCard({
  turn,
  data,
  trade,
  actions = true,
}: {
  turn: Turn;
  data: CardData;
  trade: string | undefined;
  actions?: boolean;
}) {
  const { t, lang } = useApp();
  const [editing, setEditing] = useState(false);
  const sale = data.kind === "sale";
  const kindKey = sale ? "kindSale" : "kindPayment";
  const icon = !sale ? "credit" : artFor(trade) === "tailor" ? "shirt" : "sale";
  const qty = qtyText(data.quantity, data.unit);
  const extra = Object.entries(data.extra);
  const tile = "flex size-12 shrink-0 items-center justify-center rounded-2xl";

  return (
    <section className="flex flex-col gap-3" aria-label={t.saved}>
      {actions && turn.view.heard && (
        <div className="flex items-center gap-3 rounded-3xl bg-lav px-4 py-3">
          <svg
            width="26"
            height="20"
            viewBox="0 0 24 20"
            fill="var(--voice)"
            aria-hidden="true"
            className="shrink-0"
          >
            {WAVE.map(([x, y, h]) => (
              <rect key={x} x={x} y={y} width="3" height={h} rx="1.5" />
            ))}
          </svg>
          <p className="min-w-0 break-words text-[17px] font-semibold leading-snug text-[#2b2170]">
            “{turn.view.heard}”
          </p>
        </div>
      )}

      {actions && (
        <p
          className="flex items-start gap-2 px-1 text-[16px] font-bold leading-snug text-ok"
          aria-live="polite"
        >
          <IconCheck width={20} height={20} className="mt-0.5 shrink-0" />
          {turn.view.reply}
        </p>
      )}

      <ul className="card divide-y divide-line overflow-hidden">
        <li className="flex items-center gap-3 px-4 py-3">
          <span className={`${tile} ${sale ? "bg-ok-soft" : "bg-lav"}`}>
            <Image
              src={`/art/entry/${icon}.webp`}
              alt=""
              width={73}
              height={55}
              className="h-7 w-auto"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-bold leading-snug">
              {m(lang, kindKey)}
              {lang !== "en" && (
                <span className="font-normal text-muted">
                  {" "}
                  ({m("en", kindKey)})
                </span>
              )}
            </span>
            <span className="block truncate text-[14px] leading-snug text-muted">
              {data.customer}
              {sale && (
                <>
                  {" · "}
                  <Item name={data.item} />
                </>
              )}
              {" · "}
              {shortDate(data.date, lang)}
              {data.dueDate ? ` → ${shortDate(data.dueDate, lang)}` : ""}
            </span>
          </span>
          {sale && qty && (
            <span className="shrink-0 text-[18px] font-extrabold tabular-nums">
              {qty}
            </span>
          )}
        </li>
        <li className="flex items-center gap-3 px-4 py-3">
          <span className={`${tile} bg-peach`}>
            <Image
              src="/art/entry/coin.webp"
              alt=""
              width={63}
              height={58}
              className="h-7 w-auto"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-bold leading-snug">
              {m(lang, "amountWord")}
            </span>
            {sale && (
              <span
                className={`block text-[14px] font-bold leading-snug ${data.paid ? "text-ok" : "text-owed"}`}
              >
                {data.paid ? t.cash : t.credit}
              </span>
            )}
          </span>
          <Money
            n={data.amount}
            className="shrink-0 text-[22px] font-extrabold tabular-nums"
          />
        </li>
        {extra.length > 0 && (
          <li className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-3 text-[15px]">
            {extra.map(([k, v]) => (
              <span key={k}>
                <span className="text-muted">
                  {t.fields[k] ?? k.replaceAll("_", " ")}
                </span>{" "}
                <span className="font-bold">{v}</span>
              </span>
            ))}
          </li>
        )}
        <li className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-[15px] font-bold text-muted">
            <L k="balance" />
          </span>
          <BalanceFigure n={data.balance} className="text-[22px]" />
        </li>
      </ul>

      {actions && (
        <>
          {editing && (
            <p className="flex items-start gap-2 rounded-2xl bg-lav px-4 py-2.5 text-[15px] font-semibold leading-snug text-[#2b2170]">
              <IconMic width={20} height={20} className="mt-0.5 shrink-0" />
              {m(lang, "editHint")}
            </p>
          )}

          <button
            type="button"
            className="btn btn-solid btn-lg w-full"
            onClick={turn.dismiss}
          >
            <IconCheck className="shrink-0" />
            {m(lang, "ok")}
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              className="btn btn-outline min-h-12 text-action"
              aria-pressed={editing}
              onClick={() => setEditing(true)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
              </svg>
              {m(lang, "editBtn")}
            </button>
            <button
              type="button"
              className="btn btn-outline min-h-12 text-owed"
              onClick={turn.undoCard}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
              {m(lang, "removeEntry")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
