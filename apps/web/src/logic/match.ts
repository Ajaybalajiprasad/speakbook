import type { Customer } from "@/db/db";
import type { OptionLabel } from "@/i18n";

export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/[.,!?'"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistanceAtMost1(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export interface Match {
  customer: Customer;
  /** The name or alias that matched (what the vendor said). */
  matched: string;
}

/**
 * Case-insensitive match on name and aliases. Exact matches win; otherwise
 * prefix or edit distance <= 1 (names of 3+ characters).
 */
export function matchCustomers(heard: string, customers: Customer[]): Match[] {
  const h = norm(heard);
  if (!h) return [];
  const exact: Match[] = [];
  const fuzzy: Match[] = [];
  for (const c of customers) {
    let best: { kind: "exact" | "fuzzy"; name: string } | null = null;
    for (const name of [c.name, ...c.aliases]) {
      const n = norm(name);
      if (n === h) {
        best = { kind: "exact", name };
        break;
      }
      if (
        !best &&
        h.length >= 3 &&
        (n.startsWith(h) || h.startsWith(n) || editDistanceAtMost1(n, h))
      )
        best = { kind: "fuzzy", name };
    }
    if (best?.kind === "exact") exact.push({ customer: c, matched: best.name });
    else if (best) fuzzy.push({ customer: c, matched: best.name });
  }
  return exact.length ? exact : fuzzy;
}

/** "Selvi" + "Door 5": the matched name plus the other identifier. */
export function optionLabel(m: Match): OptionLabel {
  const others = [m.customer.name, ...m.customer.aliases].filter(
    (n) => norm(n) !== norm(m.matched),
  );
  return { name: m.matched, place: others[0] ?? null };
}

/** English option text for `awaiting.options`, e.g. "Selvi (Door 5)". */
export function optionText(m: Match) {
  const o = optionLabel(m);
  return o.place ? `${o.name} (${o.place})` : o.name;
}

/** Names and aliases for `context.customers` (max 200). */
export function contextNames(customers: Customer[]) {
  return [...new Set(customers.flatMap((c) => [c.name, ...c.aliases]))].slice(
    0,
    200,
  );
}
