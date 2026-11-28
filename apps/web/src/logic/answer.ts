import type { ExtraValue, Filter } from "@/api/types";
import type { Customer, Entry } from "@/db/db";
import { customersOf, entriesOf } from "@/db/queries";
import type { Msg } from "@/i18n";
import { matchCustomers, norm } from "./match";

export interface ListRow {
  id: string;
  name: string;
  amount: number;
  date?: string;
  what?: string;
}

export interface Answer {
  msg: Msg;
  rows: ListRow[];
}

function sameValue(a: ExtraValue | undefined, b: ExtraValue, key: string) {
  if (a == null) return false;
  if (key === "vehicle_number")
    return (
      norm(String(a)).replace(/ /g, "") === norm(String(b)).replace(/ /g, "")
    );
  if (typeof b === "number") return Number(a) === b;
  return norm(String(a)) === norm(String(b));
}

function inRange(date: string, f: Filter) {
  return (
    (!f.date_from || date >= f.date_from) && (!f.date_to || date <= f.date_to)
  );
}

const describe = (e: Entry) => String(e.extra.work ?? e.item);

/** Runs a question filter on the active vendor's records and picks the answer sentence. */
export async function runFilter(vendorId: string, f: Filter): Promise<Answer> {
  const customers = await customersOf(vendorId);
  const byId = new Map(customers.map((c) => [c.id, c]));
  let scope: Customer[] = customers;
  if (f.customer) {
    const ids = new Set(
      matchCustomers(f.customer, customers).map((m) => m.customer.id),
    );
    scope = customers.filter((c) => ids.has(c.id));
  }
  const all = await entriesOf(vendorId);

  if (f.target === "balances") {
    let rows = scope.filter((c) =>
      f.unpaid_only ? c.balance > 0 : c.balance !== 0,
    );
    if (f.date_from || f.date_to) {
      const active = new Set(
        all
          .filter((e) => e.kind === "sale" && inRange(e.date, f))
          .map((e) => e.customerId),
      );
      rows = rows.filter((c) => active.has(c.id));
    }
    rows.sort((a, b) => b.balance - a.balance);
    if (f.limit != null) rows = rows.slice(0, f.limit);
    const list: ListRow[] = rows.map((c) => ({
      id: c.id,
      name: c.name,
      amount: c.balance,
    }));
    if (!list.length) return { msg: { k: "no_records" }, rows: [] };
    const sum = list.reduce((s, r) => s + r.amount, 0);
    const msg: Msg =
      f.answer === "total"
        ? { k: "total", amount: sum }
        : f.answer === "unpaid_list"
          ? {
              k: "unpaid_list",
              count: list.length,
              rows: list.map((r) => ({ name: r.name, amount: r.amount })),
            }
          : { k: "count", count: list.length };
    return { msg, rows: list };
  }

  const ids = new Set(scope.map((c) => c.id));
  let rows = all.filter(
    (e) =>
      ids.has(e.customerId) &&
      inRange(e.date, f) &&
      (!f.item || norm(e.item) === norm(f.item)) &&
      (!f.unpaid_only || (e.kind === "sale" && !e.paid)) &&
      Object.entries(f.extra).every(([k, v]) => sameValue(e.extra[k], v, k)),
  );
  rows.sort((a, b) =>
    f.sort === "amount_desc"
      ? b.amount - a.amount
      : b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );
  if (f.limit != null) rows = rows.slice(0, f.limit);
  if (!rows.length) return { msg: { k: "no_records" }, rows: [] };
  const list: ListRow[] = rows.map((e) => ({
    id: e.id,
    name: byId.get(e.customerId)?.name ?? "",
    amount: e.amount,
    date: e.date,
    what: describe(e),
  }));
  let msg: Msg;
  switch (f.answer) {
    case "latest": {
      const newest = [...rows].sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.createdAt.localeCompare(a.createdAt),
      )[0];
      msg = {
        k: "latest",
        date: newest.date,
        what: describe(newest),
        amount: newest.amount,
      };
      break;
    }
    case "history":
      msg = { k: "history", count: rows.length };
      break;
    case "total":
      msg = { k: "total", amount: rows.reduce((s, e) => s + e.amount, 0) };
      break;
    case "unpaid_list":
      msg = {
        k: "unpaid_list",
        count: list.length,
        rows: list.map((r) => ({ name: r.name, amount: r.amount })),
      };
      break;
    default:
      msg = { k: "count", count: rows.length };
  }
  return { msg, rows: list };
}
