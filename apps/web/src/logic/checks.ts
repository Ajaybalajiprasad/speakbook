import type { Entry, Vendor } from "@/db/db";
import { findItem } from "./business";

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface Unusual {
  field: string;
  value: number;
  /** A plausible mishearing inside the usual range, or null (ask "840 L, right?"). */
  alt: number | null;
}

/** Usual range: 0.5x-3x of the median of 3+ past values, else vendor bounds. */
function usualRange(
  past: number[],
  bounds: [number, number] | undefined,
): [number, number] | null {
  if (past.length >= 3) {
    const med = median(past);
    return [0.5 * med, 3 * med];
  }
  return bounds ?? null;
}

/**
 * The value as it might have been misheard: x10, /10, or the last digit
 * dropped (840 -> 84). Only one that lands in the usual range; the one nearest
 * the range's middle wins. Never the median itself.
 */
export function plausibleAlt(
  value: number,
  [lo, hi]: [number, number],
): number | null {
  const round = (x: number) => Math.round(x * 100) / 100;
  const cands = [value * 10, value / 10, Math.floor(value / 10)]
    .map(round)
    .filter((c) => c > 0 && c !== value && c >= lo && c <= hi);
  if (!cands.length) return null;
  const mid = (lo + hi) / 2;
  return cands.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
}

/**
 * Flags a value outside the customer's usual range, comparing like with like:
 * quantity with past quantities of the same item, a money-only amount with past
 * money-only amounts (not daily sales), a preset field with past values of that field.
 */
export function findUnusual(
  vendor: Vendor,
  history: Entry[],
  draft: {
    item: string;
    quantity: number | null;
    unit?: string | null;
    amount: number | null;
    extra: Record<string, unknown>;
  },
  checkedFields: readonly string[] = [],
): Unusual | null {
  const sales = history.filter((e) => e.kind === "sale");
  const fields: [string, number, number[]][] = [];
  if (draft.quantity != null)
    fields.push([
      "quantity",
      draft.quantity,
      sales
        .filter(
          (e) =>
            e.item === draft.item &&
            e.quantity != null &&
            (draft.unit === undefined || e.unit === draft.unit),
        )
        .map((e) => e.quantity as number),
    ]);
  else if (draft.amount != null)
    fields.push([
      "amount",
      draft.amount,
      sales
        .filter((e) => e.item === draft.item && e.quantity == null)
        .map((e) => e.amount),
    ]);
  for (const [k, v] of Object.entries(draft.extra)) {
    if (typeof v !== "number") continue;
    fields.push([
      k,
      v,
      sales
        .filter((e) => e.item === draft.item)
        .map((e) => e.extra[k])
        .filter((x): x is number => typeof x === "number"),
    ]);
  }
  for (const [field, value, past] of fields) {
    if (checkedFields.includes(field)) continue;
    const range = usualRange(past, vendor.bounds[field]);
    if (!range || (value >= range[0] && value <= range[1])) continue;
    return { field, value, alt: plausibleAlt(value, range) };
  }
  return null;
}

/** Missing required fields, asked in positional preset order. */
export function missingFields(vendor: Vendor, entry: Entry): string[] {
  const item = findItem(vendor, entry.item);
  const required = item?.required_fields ?? item?.fields ?? [];
  return (item?.fields ?? []).filter(
    (f) =>
      required.includes(f) && (entry.extra[f] == null || entry.extra[f] === ""),
  );
}
