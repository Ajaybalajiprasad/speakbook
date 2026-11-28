"use client";

import { useApp } from "./AppProvider";
import { IconCheck, IconUndo } from "./icons";
import { BalanceFigure, L, Money, qtyText, shortDate } from "./ui";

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

/** The saved entry: customer, item, quantity, date, with ✓ keep and ✗ undo. */
export function ResultCard({
  data,
  onOk,
  onUndo,
}: {
  data: CardData;
  onOk: () => void;
  onUndo: () => void;
}) {
  const { t } = useApp();
  const qty = qtyText(data.quantity, data.unit);
  const isPayment = data.kind === "payment";
  return (
    <section className="card border-ink p-4" aria-label={t.saved}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words text-3xl font-extrabold">
          {data.customer}
        </h2>
        <Money n={data.amount} className="text-3xl font-extrabold" />
      </div>
      <p className="mt-1 text-xl">
        {isPayment ? t.paidLabel : data.item}
        {qty && !isPayment ? ` · ${qty}` : ""}
        {data.kind === "sale" && (
          <span className="font-bold">
            {" · "}
            {data.paid ? t.cash : t.credit}
          </span>
        )}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button type="button" className="btn btn-ok" onClick={onOk}>
          <IconCheck />
          <L k="saved" className="items-start" small />
        </button>
        <button type="button" className="btn btn-outline" onClick={onUndo}>
          <IconUndo />
          <L k="undo" className="items-start" small />
        </button>
      </div>
      <p className="mt-3 text-lg text-muted">
        {shortDate(data.date)}
        {data.dueDate ? ` → ${shortDate(data.dueDate)}` : ""}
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
      <p className="mt-3 flex items-baseline gap-2 text-xl">
        <L k="balance" />
        <BalanceFigure n={data.balance} className="text-3xl" />
      </p>
    </section>
  );
}
