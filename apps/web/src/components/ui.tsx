"use client";

import { itemName } from "@/i18n/extra";
import type { Labels } from "@/i18n/types";
import { useApp } from "./AppProvider";

export type LabelKey = Exclude<keyof Labels, "fields">;

/** A label in the app language with its English below (one line when the app is English). */
export function L({
  k,
  className = "",
  small = false,
  inverse = false,
}: {
  k: LabelKey;
  className?: string;
  small?: boolean;
  /** On a dark or filled background: English line in white. */
  inverse?: boolean;
}) {
  const { t, en, lang } = useApp();
  return (
    <span className={`flex flex-col leading-tight ${className}`}>
      <span>{t[k]}</span>
      {lang !== "en" && (
        <span
          className={`font-normal ${inverse ? "text-white" : "text-muted"} ${small ? "text-[13px]" : "text-[15px]"}`}
        >
          {en[k]}
        </span>
      )}
    </span>
  );
}

/** An item in the app language, with the English word small after it. */
export function Item({ name }: { name: string }) {
  const { lang } = useApp();
  const native = itemName(lang, name);
  return (
    <>
      {native}
      {native !== name && (
        <span className="ml-1 text-[0.8em] font-normal text-muted">{name}</span>
      )}
    </>
  );
}

export function PageTitle({ k }: { k: LabelKey }) {
  return (
    <h1 className="mb-4 text-3xl font-extrabold">
      <L k={k} />
    </h1>
  );
}

const fmt = new Intl.NumberFormat("en-IN");
export const rupees = (n: number) => `₹${fmt.format(n)}`;

export function Money({
  n,
  className = "",
}: {
  n: number;
  className?: string;
}) {
  return <span className={`tabular-nums ${className}`}>{rupees(n)}</span>;
}

/** Balance in ₹: green at 0 (and for an advance), red when money is owed. */
export function BalanceFigure({
  n,
  className = "",
}: {
  n: number;
  className?: string;
}) {
  const tone = n > 0 ? "text-owed" : "text-ok";
  return (
    <span className={`font-extrabold tabular-nums ${tone} ${className}`}>
      {rupees(Math.abs(n))}
    </span>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul aria-busy="true" className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
        <li key={i} className="skeleton h-20 rounded-2xl" />
      ))}
    </ul>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-xl">
      {children}
    </div>
  );
}

/** "2026-11-28" -> "28 Nov". */
export function shortDate(iso: string, lang = "en") {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString(`${lang}-IN`, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function qtyText(q: number | null, unit: string | null) {
  if (q == null) return "";
  return unit && unit !== "pc" ? `${q} ${unit}` : String(q);
}
