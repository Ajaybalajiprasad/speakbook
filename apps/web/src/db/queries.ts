import Dexie from "dexie";
import { balanceDelta, type Customer, db, type Entry } from "./db";

export async function getSettings() {
  return db.settings.get("app");
}

export async function getActiveVendor() {
  const s = await getSettings();
  return s ? db.vendors.get(s.activeVendorId) : undefined;
}

export function customersOf(vendorId: string): Promise<Customer[]> {
  return db.customers.where("vendorId").equals(vendorId).toArray();
}

export function entriesOf(vendorId: string): Promise<Entry[]> {
  return db.entries.where("vendorId").equals(vendorId).toArray();
}

export function entriesOfCustomer(vendorId: string, customerId: string) {
  return db.entries
    .where("[vendorId+customerId]")
    .equals([vendorId, customerId])
    .toArray();
}

/** Newest entries by createdAt (the "last entry" for correction and undo). */
export function latestEntries(vendorId: string, limit: number) {
  return db.entries
    .where("[vendorId+createdAt]")
    .between([vendorId, Dexie.minKey], [vendorId, Dexie.maxKey])
    .reverse()
    .limit(limit)
    .toArray();
}

export async function lastEntry(vendorId: string): Promise<Entry | undefined> {
  return (await latestEntries(vendorId, 1))[0];
}

/** Sum of sale amounts dated today, credit and cash. */
export async function todaysSales(vendorId: string, today: string) {
  const rows = await db.entries
    .where("[vendorId+date]")
    .equals([vendorId, today])
    .toArray();
  return rows
    .filter((e) => e.kind === "sale")
    .reduce((s, e) => s + e.amount, 0);
}

/** Sum of positive balances. */
export async function pendingCredit(vendorId: string) {
  const cs = await customersOf(vendorId);
  return cs.reduce((s, c) => s + Math.max(0, c.balance), 0);
}

/** Recomputes a customer's balance from entries. Call inside a rw transaction. */
export async function recomputeBalance(customerId: string) {
  const c = await db.customers.get(customerId);
  if (!c) return 0;
  const rows = await entriesOfCustomer(c.vendorId, customerId);
  const balance = rows.reduce((s, e) => s + balanceDelta(e), 0);
  await db.customers.update(customerId, { balance });
  return balance;
}

/**
 * Customer columns: the 4 preset fields (any item's `fields`) most used across
 * the vendor's sales, plus "quantity" when sales carry a unit. Ties keep preset order.
 */
export async function topFields(vendorId: string): Promise<string[]> {
  const vendor = await db.vendors.get(vendorId);
  const preset = [...new Set(vendor?.items.flatMap((i) => i.fields) ?? [])];
  const counts = new Map<string, number>();
  for (const e of await entriesOf(vendorId)) {
    if (e.kind !== "sale") continue;
    if (e.unit && e.quantity != null)
      counts.set("quantity", (counts.get("quantity") ?? 0) + 1);
    for (const [k, v] of Object.entries(e.extra))
      if (v != null && v !== "") counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const rank = (k: string) =>
    k === "quantity"
      ? -1
      : preset.includes(k)
        ? preset.indexOf(k)
        : preset.length;
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || rank(a[0]) - rank(b[0]))
    .slice(0, 4)
    .map(([k]) => k);
}

export function queueOf(vendorId: string) {
  return db.queue
    .where("[vendorId+createdAt]")
    .between([vendorId, Dexie.minKey], [vendorId, Dexie.maxKey])
    .toArray();
}

/**
 * For each customer, the latest value of each of the given fields (an `extra`
 * key, or "quantity" shown with its unit). Missing values are left out.
 */
export async function latestFieldValues(vendorId: string, fields: string[]) {
  const rows = (await entriesOf(vendorId))
    .filter((e) => e.kind === "sale")
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    );
  const out = new Map<string, Record<string, string>>();
  for (const e of rows) {
    const mine = out.get(e.customerId) ?? {};
    for (const f of fields) {
      if (f === "quantity") {
        if (e.quantity != null && e.unit) mine[f] = `${e.quantity} ${e.unit}`;
      } else if (e.extra[f] != null) mine[f] = String(e.extra[f]);
    }
    out.set(e.customerId, mine);
  }
  return out;
}
