import type { Entry, Vendor } from "@/db/db";

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface Unusual {
  field: string;
  value: number;
  alt: number | null;
}

/**
 * Flags a value far from the customer's usual (outside 0.5x-3x of the median
 * of at least 3 past values), else outside the vendor's trade bounds.
 */
export function findUnusual(
  vendor: Vendor,
  history: Entry[],
  draft: { item: string; quantity: number; extra: Record<string, unknown> },
): Unusual | null {
  const sales = history.filter((e) => e.kind === "sale");
  const fields: [string, number, number[]][] = [
    [
      "quantity",
      draft.quantity,
      sales
        .filter((e) => e.item === draft.item && e.quantity != null)
        .map((e) => e.quantity as number),
    ],
  ];
  for (const [k, v] of Object.entries(draft.extra)) {
    if (typeof v !== "number") continue;
    fields.push([
      k,
      v,
      sales
        .map((e) => e.extra[k])
        .filter((x): x is number => typeof x === "number"),
    ]);
  }
  for (const [field, value, past] of fields) {
    if (past.length >= 3) {
      const med = median(past);
      if (value < 0.5 * med || value > 3 * med)
        return { field, value, alt: Math.round(med * 10) / 10 };
      continue;
    }
    const b = vendor.bounds[field];
    if (b && (value < b[0] || value > b[1]))
      return { field, value, alt: past.length ? past[past.length - 1] : null };
  }
  return null;
}

/** Required fields for the item that the entry does not have yet. */
export function missingFields(vendor: Vendor, entry: Entry): string[] {
  return (vendor.requiredFields[entry.item] ?? []).filter(
    (f) => entry.extra[f] == null || entry.extra[f] === "",
  );
}
