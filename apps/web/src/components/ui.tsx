"use client";

import { itemName } from "@/i18n/extra";
import { type MoreKey, m } from "@/i18n/more";
import type { Labels } from "@/i18n/types";
import { useApp } from "./AppProvider";
import { IconCheck, IconGave, IconGot } from "./icons";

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

/** Like L, for the labels added in i18n/more.ts. */
export function LM({
  k,
  className = "",
  small = false,
  inverse = false,
}: {
  k: MoreKey;
  className?: string;
  small?: boolean;
  inverse?: boolean;
}) {
  const { lang } = useApp();
  return (
    <span className={`flex flex-col leading-tight ${className}`}>
      <span>{m(lang, k)}</span>
      {lang !== "en" && (
        <span
          className={`font-normal ${inverse ? "text-white" : "text-muted"} ${small ? "text-[13px]" : "text-[15px]"}`}
        >
          {m("en", k)}
        </span>
      )}
    </span>
  );
}

/** An item in the app language, with the English word small after it. */
export function Item({ name }: { name: string }) {
  const { lang, t } = useApp();
  if (!name.trim()) return <>{t.amount}</>;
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

/**
 * A balance with its meaning in words and an arrow, so colour is never the only
 * signal: owes you (arrow up, red), all clear (tick, green), you owe (arrow down, green).
 */
export function BalanceTag({
  n,
  align = "end",
  size = "text-3xl",
  row = false,
}: {
  n: number;
  align?: "start" | "end";
  size?: string;
  /** Words on the left, figure on the right, on one line (phone list rows). */
  row?: boolean;
}) {
  const { lang } = useApp();
  const owes = n > 0;
  const clear = n === 0;
  const word = clear
    ? m(lang, "allClear")
    : m(lang, owes ? "owesYou" : "youOwe");
  const wordEn = clear
    ? m("en", "allClear")
    : m("en", owes ? "owesYou" : "youOwe");
  const tone = owes ? "text-owed" : "text-ok";
  const words = (
    <span className="flex flex-col items-start text-left leading-tight">
      <span className={`flex items-center gap-1 text-lg font-bold ${tone}`}>
        {clear ? (
          <IconCheck width={22} height={22} />
        ) : owes ? (
          <IconGave width={20} height={20} />
        ) : (
          <IconGot width={20} height={20} />
        )}
        {word}
      </span>
      {lang !== "en" && (
        <span className="text-[13px] font-normal text-muted">{wordEn}</span>
      )}
    </span>
  );
  if (row)
    return (
      <span className="flex items-center justify-between gap-3">
        {words}
        {!clear && <BalanceFigure n={n} className={size} />}
      </span>
    );
  return (
    <span
      className={`flex flex-col ${align === "end" ? "items-end" : "items-start"} leading-tight`}
    >
      {!clear && <BalanceFigure n={n} className={size} />}
      {words}
    </span>
  );
}

/** Gave / Got with an arrow and a word (never colour alone). */
export function Direction({ kind }: { kind: "sale" | "payment" }) {
  const { lang } = useApp();
  const gave = kind === "sale";
  const Ico = gave ? IconGave : IconGot;
  return (
    <span
      className={`flex w-[5.25rem] shrink-0 flex-col items-center gap-0.5 rounded-xl py-1 ${gave ? "bg-surface text-ink" : "bg-ok-soft text-ok"}`}
    >
      <Ico width={26} height={26} />
      <span className="text-[14px] font-bold leading-tight">
        {m(lang, gave ? "gave" : "got")}
      </span>
      {lang !== "en" && (
        <span className="text-[11px] font-normal leading-none">
          {m("en", gave ? "gave" : "got")}
        </span>
      )}
    </span>
  );
}
