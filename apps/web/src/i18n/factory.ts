import type { ExtraValue } from "@/api/types";
import { daysBetween, weekday } from "@/db/dates";
import type { Labels, Msg, OptionLabel, Strings } from "./types";

/** Everything one language must supply; the sentence shapes are shared. */
export interface Pack {
  days: string[];
  months: string[];
  /** Unit symbol (L, kg, cup, pc) to the spoken word; "" drops the unit. */
  units: Record<string, string>;
  labels: Labels;
  /** Joins similar-name options: "A or B". */
  or: string;
  rs: string;
  cashWord: string;
  paidWord: string;
  totalDue: string;
  t: {
    didntCatch: string;
    savedQty: (c: string, q: string) => string;
    savedOrder: (c: string, item: string, due: string | null) => string;
    savedCash: (c: string, a: number) => string;
    savedCredit: (c: string, a: number, balance: number) => string;
    missingField: (f: string) => string;
    fieldAdded: (f: string, v: ExtraValue) => string;
    paidZero: (c: string, a: number) => string;
    paidAdvance: (c: string, a: number, adv: number) => string;
    paidBalance: (c: string, a: number, b: number) => string;
    askCustomer: string;
    askItem: string;
    confirmEntry: (details: string) => string;
    clarifyValues: (terms: string) => string;
    askAmount: string;
    askPaidOrCredit: (c: string, a: number) => string;
    askUnusual: (v: number, alt: number | null) => string;
    newCustomer: (n: string) => string;
    notSaved: string;
    changedQty: (c: string, q: string) => string;
    changedMoney: (c: string, a: number) => string;
    removed: (c: string) => string;
    nothingToUndo: string;
    noRecords: string;
    people: (n: number) => string;
    /** "Top 3:" lead-in when more than 5 people are listed. */
    top: string;
    nameAmount: (name: string, a: number, first: boolean) => string;
    latest: (date: string, what: string, a: number) => string;
    history: (n: number) => string;
    total: (a: number) => string;
    count: (n: number) => string;
    billsReady: (n: number, customer?: string) => string;
    greeting: string;
    newItem: (item: string) => string;
  };
  bill: (v: string, c: string) => string;
}

/** Builds the template set for one language from its word pack. */
export function makeStrings(p: Pack): Strings {
  const monthDay = (iso: string) =>
    `${p.months[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
  const when = (iso: string, today: string) => {
    const d = daysBetween(today, iso);
    return d > 0 && d <= 7 ? p.days[weekday(iso)] : monthDay(iso);
  };
  const qty = (n: number, unit: string | null) => {
    const u = unit ? (p.units[unit] ?? unit) : "";
    return u ? `${n} ${u}` : String(n);
  };
  const option = (o: OptionLabel) =>
    o.place ? `${o.name} ${o.place}` : o.name;
  const field = (f: string) => p.labels.fields[f] ?? f.replaceAll("_", " ");
  const { t } = p;

  function render(m: Msg): string {
    switch (m.k) {
      case "didnt_catch":
        return t.didntCatch;
      case "saved_qty":
        return t.savedQty(m.customer, qty(m.qty, m.unit));
      case "saved_order":
        return t.savedOrder(
          m.customer,
          m.item,
          m.due ? when(m.due, m.today) : null,
        );
      case "saved_money":
        return m.paid
          ? t.savedCash(m.customer, m.amount)
          : t.savedCredit(m.customer, m.amount, m.balance);
      case "missing_field":
        return t.missingField(field(m.field));
      case "field_added":
        return t.fieldAdded(field(m.field), m.value);
      case "paid":
        if (m.balance === 0) return t.paidZero(m.customer, m.amount);
        if (m.balance < 0)
          return t.paidAdvance(m.customer, m.amount, -m.balance);
        return t.paidBalance(m.customer, m.amount, m.balance);
      case "ask_customer":
        return t.askCustomer;
      case "ask_item":
        return t.askItem;
      case "confirm_entry":
        return t.confirmEntry(m.details);
      case "clarify_values":
        return t.clarifyValues(m.terms);
      case "ask_amount":
        return t.askAmount;
      case "ask_unusual":
        return t.askUnusual(m.value, m.alt);
      case "ask_paid_or_credit":
        return t.askPaidOrCredit(m.customer, m.amount);
      case "ask_similar":
        return `${m.options.map(option).join(` ${p.or} `)}?`;
      case "ask_new_customer":
        return t.newCustomer(m.name);
      case "not_saved":
        return t.notSaved;
      case "changed_qty":
        return t.changedQty(m.customer, qty(m.qty, m.unit));
      case "changed_money":
        return t.changedMoney(m.customer, m.amount);
      case "removed":
        return t.removed(m.customer);
      case "nothing_to_undo":
        return t.nothingToUndo;
      case "no_records":
        return t.noRecords;
      case "summary":
        return ""; // same shape in every language: built in say()
      case "unpaid_list":
        return [
          t.people(m.count),
          ...(m.rows.length > 5 ? [t.top] : []),
          ...(m.rows.length > 5 ? m.rows.slice(0, 3) : m.rows).map((r, i) =>
            t.nameAmount(r.name, r.amount, i === 0),
          ),
        ].join(" ");
      case "latest":
        return t.latest(monthDay(m.date), m.what, m.amount);
      case "history":
        return t.history(m.count);
      case "total":
        return t.total(m.amount);
      case "count":
        return t.count(m.count);
      case "bills_ready":
        return t.billsReady(m.count, m.customer);
      case "greeting":
        return t.greeting;
      case "new_item":
        return t.newItem(m.item);
    }
  }

  return {
    render,
    labels: p.labels,
    bill: ({ vendor, customer, lines, total }) =>
      [
        p.bill(vendor, customer),
        ...lines.map((l) =>
          l.kind === "payment"
            ? `${monthDay(l.date)}: ${p.paidWord} ${p.rs}${l.amount}`
            : `${monthDay(l.date)}: ${l.item || p.labels.amount}${l.quantity != null ? ` ${qty(l.quantity, l.unit)}` : ""} - ${p.rs}${l.amount}${l.paid ? ` (${p.cashWord})` : ""}`,
        ),
        `${p.totalDue}: ${p.rs}${total}`,
      ].join("\n"),
  };
}
