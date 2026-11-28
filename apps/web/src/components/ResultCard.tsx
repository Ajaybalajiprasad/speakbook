"use client";

import { useApp } from "./AppProvider";
import {
  BalanceFigure,
  Direction,
  Item,
  L,
  Money,
  qtyText,
  shortDate,
} from "./ui";

export interface CardData {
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

/** The saved entry: customer, item, quantity, date, balance. ✓ and Undo live on the reply card above. */
export function ResultCard({ data }: { data: CardData }) {
  const { t, lang } = useApp();
  const qty = qtyText(data.quantity, data.unit);
  const isPayment = data.kind === "payment";
  return (
    <section className="card p-5" aria-label={t.saved}>
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="break-words text-2xl font-extrabold leading-tight">
            {data.customer}
          </h2>
          <Direction kind={data.kind} />
        </div>
        <Money
          n={data.amount}
          className="text-3xl font-extrabold tabular-nums"
        />
      </div>
      <p className="mt-3 text-lg">
        {isPayment ? t.paidLabel : <Item name={data.item} />}
        {qty && !isPayment ? ` · ${qty}` : ""}
        {data.kind === "sale" && (
          <span className="font-bold">
            {" · "}
            {data.paid ? t.cash : t.credit}
          </span>
        )}
      </p>
      <p className="mt-1 text-base text-muted">
        {shortDate(data.date, lang)}
        {data.dueDate ? ` → ${shortDate(data.dueDate, lang)}` : ""}
      </p>
      {Object.keys(data.extra).length > 0 && (
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xl">
          {Object.entries(data.extra).map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="text-muted">
                {t.fields[k] ?? k.replaceAll("_", " ")}
              </dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-4 flex items-baseline gap-2 border-t border-line pt-3 text-lg">
        <L k="balance" />
        <BalanceFigure n={data.balance} className="text-3xl" />
      </p>
    </section>
  );
}
