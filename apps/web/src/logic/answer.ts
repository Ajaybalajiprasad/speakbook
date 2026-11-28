import type { ExtraValue, Filter } from "@/api/types";
import type { Customer, Entry } from "@/db/db";
import { customersOf, entriesOf } from "@/db/queries";
import type { Msg } from "@/i18n";
import { isCode } from "./business";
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

/** Numbers by value; text ignoring case, punctuation and spaces ("TN 22" = "tn22"). */
function sameValue(a: ExtraValue | undefined, b: ExtraValue) {
  if (a == null) return false;
  if (typeof b === "number") return Number(a) === b;
  const flat = (v: ExtraValue) => norm(String(v)).replace(/ /g, "");
  return flat(a) === flat(b);
}

function inRange(date: string, f: Filter) {
  return (
    (!f.date_from || date >= f.date_from) && (!f.date_to || date <= f.date_to)
  );
}

/** The item plus any free-text field values ("service, oil change and brake shoe"). */
const describe = (e: Entry) =>
  [
    e.item,
    e.notes,
    ...Object.values(e.extra).filter(
      (v): v is string => typeof v === "string" && !isCode(v),
    ),
  ]
    .filter(Boolean)
    .join(", ");

/** Runs a question filter on the active vendor's records and picks the answer sentence. */
export async function runFilter(
  vendorId: string,
  f: Filter,
  customerId?: string,
): Promise<Answer> {
  const customers = await customersOf(vendorId);
  const byId = new Map(customers.map((c) => [c.id, c]));
  let scope: Customer[] = customers;
  if (customerId) scope = customers.filter((c) => c.id === customerId);
  else if (f.customer) {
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
    // "How much does Kumar owe?" with nothing owed is ₹0, not "no records".
    if (!list.length)
      return f.answer === "total" && scope.length
        ? { msg: { k: "total", amount: 0 }, rows: [] }
        : { msg: { k: "no_records" }, rows: [] };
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
      (!f.kind || e.kind === f.kind) &&
      inRange(e.date, f) &&
      (!f.item || norm(e.item) === norm(f.item)) &&
      (!f.unpaid_only || (e.kind === "sale" && !e.paid)) &&
      Object.entries(f.extra).every(([k, v]) => sameValue(e.extra[k], v)),
  );
  rows.sort((a, b) =>
    f.sort === "amount_desc"
      ? b.amount - a.amount
      : b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );
  if (f.limit != null) rows = rows.slice(0, f.limit);
  if (f.answer === "summary") {
    // "Paid and unpaid together": sold and got in the period, what is owed now.
    const sum = (list: Entry[]) => list.reduce((s, e) => s + e.amount, 0);
    const sold = sum(rows.filter((e) => e.kind === "sale"));
    const got = sum(rows.filter((e) => e.kind === "payment" || e.paid));
    const pending = scope.reduce((s, c) => s + Math.max(c.balance, 0), 0);
    return {
      msg: { k: "summary", sold, got, pending },
      rows: [
        { id: "sold", name: "soldWord", amount: sold },
        { id: "got", name: "got", amount: got },
        { id: "pending", name: "pendingWord", amount: pending },
      ],
    };
  }
  // "How much did I sell today?" with no sales is ₹0.
  if (!rows.length)
    return f.answer === "total" && scope.length
      ? { msg: { k: "total", amount: 0 }, rows: [] }
      : { msg: { k: "no_records" }, rows: [] };
  if (f.answer === "people") {
    // "Who paid?": one row per customer, their matching amounts summed, largest first.
    const sums = new Map<string, number>();
    for (const e of rows)
      sums.set(e.customerId, (sums.get(e.customerId) ?? 0) + e.amount);
    const people: ListRow[] = [...sums]
      .map(([id, amount]) => ({ id, name: byId.get(id)?.name ?? "", amount }))
      .sort((a, b) => b.amount - a.amount);
    return {
      msg: {
        k: "unpaid_list",
        count: people.length,
        rows: people.map((r) => ({ name: r.name, amount: r.amount })),
      },
      rows: people,
    };
  }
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
