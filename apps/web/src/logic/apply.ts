import { ApiError } from "@/api/client";
import type {
  Alternative,
  Awaiting,
  Context,
  ExtraValue,
  Lang,
  ParsedResult,
  Screen,
} from "@/api/types";
import { understand } from "@/api/understand";
import { todayIso } from "@/db/dates";
import {
  balanceDelta,
  type Customer,
  db,
  type Entry,
  type Settings,
  type Vendor,
} from "@/db/db";
import {
  customersOf,
  entriesOfCustomer,
  getSettings,
  lastEntry,
  recomputeBalance,
} from "@/db/queries";
import type { Msg, OptionLabel } from "@/i18n";
import { type ListRow, runFilter } from "./answer";
import { type Bill, buildBills, setBillsOnly } from "./bills";
import { findUnusual, missingFields } from "./checks";
import {
  contextNames,
  matchCustomers,
  norm,
  optionLabel,
  optionText,
} from "./match";

/** An entry being built across one clarifying question. */
export interface Draft {
  kind: "sale" | "payment";
  customerId: string | null;
  customerHeard: string | null;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  amount: number | null;
  paid: boolean;
  date: string;
  dueDate: string | null;
  notes: string | null;
  extra: Record<string, ExtraValue>;
  checked: boolean;
}

export interface ChoiceOption {
  id: string;
  label: OptionLabel;
  text: string;
}

/** The one open question, if any. */
export type Pending =
  | { kind: "customer"; draft: Draft }
  | { kind: "choice"; draft: Draft; options: ChoiceOption[] }
  | { kind: "new_customer"; draft: Draft; name: string }
  | { kind: "amount"; draft: Draft }
  | {
      kind: "unusual";
      draft: Draft;
      field: string;
      value: number;
      alt: number | null;
    }
  | { kind: "field"; entryId: string; fields: string[] };

export interface Outcome {
  msgs: Msg[];
  /** true: saved (one vibration); false: error (two); null: neither. */
  ok: boolean | null;
  pending: Pending | null;
  entryId?: string;
  rows?: ListRow[];
  bills?: Bill[];
  parsed?: ParsedResult;
  source?: "ai" | "rules";
  serverDown?: boolean;
  /** The transcript that was parsed (the chosen alternative), when one was sent. */
  heard?: string;
}

export function awaitingFor(p: Pending | null): Awaiting {
  switch (p?.kind) {
    case "field":
      return { kind: "field", field: p.fields[0] };
    case "choice":
      return { kind: "choice", options: p.options.map((o) => o.text) };
    case "new_customer":
      return { kind: "yes_no" };
    case "amount":
    case "unusual":
      return { kind: "number" };
    default:
      return null;
  }
}

interface Ctx {
  settings: Settings;
  vendor: Vendor;
  customers: Customer[];
  today: string;
  lang: Lang;
}

async function loadCtx(lang: Lang): Promise<Ctx> {
  const settings = await getSettings();
  const vendor = settings && (await db.vendors.get(settings.activeVendorId));
  if (!settings || !vendor) throw new Error("Store not seeded");
  return {
    settings,
    vendor,
    customers: await customersOf(vendor.id),
    today: todayIso(),
    lang,
  };
}

/** The `context` sent with /understand and /transcribe. */
export async function requestContext(): Promise<Context> {
  const c = await loadCtx("en");
  return {
    today: c.today,
    trade: c.vendor.trade,
    customers: contextNames(c.customers),
    items: c.vendor.prices,
  };
}

const didntCatch = (pending: Pending | null, serverDown = false): Outcome => ({
  msgs: [{ k: "didnt_catch" }],
  ok: false,
  pending,
  serverDown,
});

const ask = (msg: Msg, pending: Pending): Outcome => ({
  msgs: [msg],
  ok: null,
  pending,
});

function normExtra(extra: Record<string, ExtraValue> | null | undefined) {
  const out: Record<string, ExtraValue> = {};
  for (const [k, v] of Object.entries(extra ?? {})) {
    if (v == null || v === "") continue;
    out[k] =
      k === "vehicle_number" ? String(v).toUpperCase().replace(/\s+/g, "") : v;
  }
  return out;
}

function draftFrom(p: ParsedResult, today: string): Draft {
  const payment = p.intent === "payment";
  return {
    kind: payment ? "payment" : "sale",
    customerId: null,
    customerHeard: p.customer?.trim() || null,
    item: p.item?.toLowerCase().trim() || null,
    quantity: p.quantity,
    unit: p.unit,
    amount: p.amount,
    paid: payment || p.paid,
    date: p.date ?? today,
    dueDate: p.due_date,
    notes: p.notes,
    extra: normExtra(p.extra),
    checked: false,
  };
}

/**
 * One voice turn: a transcript (sent to /understand) or an already parsed
 * result (offline queue, tap on a choice), plus the open question if any.
 */
export async function runTurn(input: {
  text?: string;
  /** Recognizer alternatives (best first); sent when there are 2 or more. */
  alternatives?: Alternative[];
  parsed?: ParsedResult;
  source?: "ai" | "rules";
  lang: Lang;
  screen: Screen;
  pending: Pending | null;
}): Promise<Outcome> {
  const ctx = await loadCtx(input.lang);
  let parsed = input.parsed;
  let source = input.source;
  let text = input.text?.trim() ?? "";
  if (!parsed) {
    if (!text) return didntCatch(input.pending);
    const alts = (input.alternatives ?? [])
      .map((a) => ({
        text: a.text.trim().slice(0, 500),
        confidence: a.confidence,
      }))
      .filter((a) => a.text)
      .slice(0, 5);
    try {
      const r = await understand({
        text: text.slice(0, 500),
        language: input.lang,
        screen: input.screen,
        awaiting: awaitingFor(input.pending),
        context: {
          today: ctx.today,
          trade: ctx.vendor.trade,
          customers: contextNames(ctx.customers),
          items: ctx.vendor.prices,
        },
        alternatives: alts.length > 1 ? alts : undefined,
      });
      parsed = r.result;
      source = r.source;
      text = r.used_text || text;
    } catch (e) {
      const down =
        e instanceof ApiError &&
        (e.code === "NETWORK_ERROR" || e.status >= 500);
      return didntCatch(input.pending, down);
    }
  }
  const out = await handle(parsed, text, input.pending, ctx);
  return { ...out, parsed, source, heard: text };
}

async function handle(
  p: ParsedResult,
  text: string,
  pending: Pending | null,
  ctx: Ctx,
): Promise<Outcome> {
  if (pending) {
    const r = await answerPending(p, text, pending, ctx);
    if (r) return r;
  }
  switch (p.intent) {
    case "entry":
    case "payment":
      return proceed(draftFrom(p, ctx.today), ctx);
    case "correction":
      return correctLast(p, ctx);
    case "undo": {
      const last = await lastEntry(ctx.vendor.id);
      if (!last)
        return { msgs: [{ k: "nothing_to_undo" }], ok: null, pending: null };
      return undoEntry(last.id);
    }
    case "question": {
      if (!p.filter) return didntCatch(null);
      const a = await runFilter(ctx.vendor.id, p.filter);
      return { msgs: [a.msg], ok: null, pending: null, rows: a.rows };
    }
    case "bills": {
      let only: string | null = null;
      let onlyName: string | undefined;
      if (p.customer) {
        const m = matchCustomers(p.customer, ctx.customers);
        // Not found or ambiguous: say so rather than bill everyone.
        if (m.length !== 1)
          return { msgs: [{ k: "no_records" }], ok: null, pending: null };
        only = m[0].customer.id;
        onlyName = m[0].customer.name;
      }
      const bills = await buildBills(
        ctx.vendor.id,
        ctx.today,
        ctx.settings.billLanguage,
        only,
      );
      if (!bills.length)
        return { msgs: [{ k: "no_records" }], ok: null, pending: null };
      setBillsOnly(only);
      return {
        msgs: [{ k: "bills_ready", count: bills.length, customer: onlyName }],
        ok: true,
        pending: null,
        bills,
      };
    }
    default:
      return didntCatch(null);
  }
}

/** Answers the open question; null means "not an answer, treat as a new turn". */
async function answerPending(
  p: ParsedResult,
  text: string,
  pending: Pending,
  ctx: Ctx,
): Promise<Outcome | null> {
  if (["correction", "undo", "question", "bills"].includes(p.intent))
    return null;
  const isNew =
    (p.intent === "entry" || p.intent === "payment") && !!p.customer;
  const number = p.amount ?? p.quantity;

  switch (pending.kind) {
    case "field": {
      if (p.intent === "no")
        return { msgs: [{ k: "not_saved" }], ok: null, pending: null };
      if (isNew) return null;
      const extra = normExtra(p.extra);
      if (extra[pending.fields[0]] == null && number != null)
        extra[pending.fields[0]] = number;
      if (!Object.keys(extra).length) return didntCatch(pending);
      return mergeFields(pending.entryId, extra, ctx);
    }
    case "choice": {
      let picked: ChoiceOption | undefined;
      if (p.intent === "choice" && p.choice_index != null)
        picked = pending.options[p.choice_index];
      else if (p.customer) {
        const names = pending.options.filter((o) =>
          [o.label.name, o.label.place, o.text].some(
            (n) => n && norm(n) === norm(p.customer ?? ""),
          ),
        );
        const places = names.filter(
          (o) =>
            o.label.place && norm(o.label.place) === norm(p.customer ?? ""),
        );
        picked =
          places.length === 1
            ? places[0]
            : names.length === 1
              ? names[0]
              : undefined;
        if (!picked && isNew) return null;
      }
      if (!picked) return didntCatch(pending);
      return proceed({ ...pending.draft, customerId: picked.id }, ctx);
    }
    case "new_customer": {
      if (p.intent === "yes") {
        const c = await createCustomer(ctx.vendor.id, pending.name, ctx.lang);
        ctx.customers.push(c);
        return proceed({ ...pending.draft, customerId: c.id }, ctx);
      }
      if (p.intent === "no")
        return { msgs: [{ k: "not_saved" }], ok: null, pending: null };
      if (isNew) return null;
      return didntCatch(pending);
    }
    case "customer": {
      const name = p.customer ?? (p.intent === "unclear" ? text : null);
      if (!name) return didntCatch(pending);
      return proceed({ ...pending.draft, customerHeard: name }, ctx);
    }
    case "amount": {
      if (isNew) return null;
      if (number == null) return didntCatch(pending);
      return proceed({ ...pending.draft, amount: Math.round(number) }, ctx);
    }
    case "unusual": {
      if (p.intent === "yes")
        return proceed({ ...pending.draft, checked: true }, ctx);
      if (p.intent === "no")
        return { msgs: [{ k: "not_saved" }], ok: null, pending: null };
      if (isNew) return null;
      if (number == null) return didntCatch(pending);
      const d = {
        ...pending.draft,
        extra: { ...pending.draft.extra },
        checked: true,
      };
      if (pending.field === "quantity") d.quantity = number;
      else d.extra[pending.field] = number;
      return proceed(d, ctx);
    }
  }
}

async function createCustomer(vendorId: string, name: string, lang: Lang) {
  const c: Customer = {
    id: crypto.randomUUID(),
    vendorId,
    name: name.trim(),
    aliases: [],
    language: lang,
    balance: 0,
  };
  await db.customers.add(c);
  return c;
}

/** Resolves the customer, fills amounts, runs checks, saves. */
async function proceed(draft: Draft, ctx: Ctx): Promise<Outcome> {
  const { vendor } = ctx;
  if (!draft.customerId) {
    if (!draft.customerHeard)
      return ask({ k: "ask_customer" }, { kind: "customer", draft });
    const matches = matchCustomers(draft.customerHeard, ctx.customers);
    if (!matches.length)
      return ask(
        { k: "ask_new_customer", name: draft.customerHeard },
        { kind: "new_customer", draft, name: draft.customerHeard },
      );
    if (matches.length > 1) {
      const options = matches
        .slice(0, 5)
        .map((m) => ({
          id: m.customer.id,
          label: optionLabel(m),
          text: optionText(m),
        }))
        // Stable order for speech and taps: "Door 5" before "Door 18".
        .sort((a, b) =>
          a.text.localeCompare(b.text, undefined, { numeric: true }),
        );
      return ask(
        { k: "ask_similar", options: options.map((o) => o.label) },
        { kind: "choice", draft, options },
      );
    }
    draft = { ...draft, customerId: matches[0].customer.id };
  }
  const customerId = draft.customerId as string;
  const customer =
    ctx.customers.find((c) => c.id === customerId) ??
    (await db.customers.get(customerId));
  if (!customer) return didntCatch(null);

  if (draft.kind === "payment") {
    const amount = draft.amount ?? draft.quantity;
    if (amount == null)
      return ask({ k: "ask_amount" }, { kind: "amount", draft });
    const e = await saveEntry({
      vendorId: vendor.id,
      customerId,
      kind: "payment",
      item: "payment",
      quantity: null,
      unit: null,
      amount: Math.round(amount),
      paid: true,
      date: draft.date,
      dueDate: null,
      notes: draft.notes,
      extra: draft.extra,
    });
    return {
      msgs: [
        {
          k: "paid",
          customer: customer.name,
          amount: e.entry.amount,
          balance: e.balance,
        },
      ],
      ok: true,
      pending: null,
      entryId: e.entry.id,
    };
  }

  const keys = Object.keys(vendor.prices);
  let item = draft.item;
  if (!item && (keys.length === 1 || draft.amount != null))
    item = keys[0] ?? "item";
  const price = item ? vendor.prices[item] : undefined;
  if (draft.amount == null && price == null)
    return ask({ k: "ask_amount" }, { kind: "amount", draft });
  const itemName = item ?? keys[0] ?? "item";
  const quantity = draft.quantity ?? 1;

  const repeat = await recentSameEntry(
    ctx,
    customerId,
    itemName,
    draft,
    quantity,
  );
  if (repeat) return applyChange(repeat, { quantity }, ctx, true);

  if (!draft.checked) {
    const history = await entriesOfCustomer(vendor.id, customerId);
    const u = findUnusual(vendor, history, {
      item: itemName,
      quantity,
      extra: draft.extra,
    });
    if (u)
      return ask(
        { k: "ask_unusual", value: u.value, alt: u.alt },
        { kind: "unusual", draft, field: u.field, value: u.value, alt: u.alt },
      );
  }

  const amount = draft.amount ?? Math.round(quantity * (price ?? 0));
  const { entry, balance } = await saveEntry({
    vendorId: vendor.id,
    customerId,
    kind: "sale",
    item: itemName,
    quantity,
    unit: draft.unit ?? vendor.units[itemName] ?? null,
    amount,
    paid: draft.paid,
    date: draft.date,
    dueDate: draft.dueDate,
    notes: draft.notes,
    extra: draft.extra,
  });

  const msgs: Msg[] = [
    savedMsg(vendor, customer.name, entry, balance, ctx.today),
  ];
  const missing = missingFields(vendor, entry);
  if (missing.length) msgs.push({ k: "missing_field", field: missing[0] });
  return {
    msgs,
    ok: true,
    pending: missing.length
      ? { kind: "field", entryId: entry.id, fields: missing }
      : null,
    entryId: entry.id,
  };
}

function savedMsg(
  vendor: Vendor,
  customer: string,
  e: Entry,
  balance: number,
  today: string,
): Msg {
  switch (vendor.replyStyle) {
    case "quantity":
      return { k: "saved_qty", customer, qty: e.quantity ?? 1, unit: e.unit };
    case "order":
      return {
        k: "saved_order",
        customer,
        item: e.item,
        due: e.dueDate,
        today,
      };
    default:
      return {
        k: "saved_money",
        customer,
        amount: e.amount,
        paid: e.paid,
        balance,
      };
  }
}

/** Adds an entry and updates the balance in one transaction. */
async function saveEntry(data: Omit<Entry, "id" | "createdAt">) {
  const entry: Entry = {
    ...data,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  let balance = 0;
  await db.transaction("rw", db.entries, db.customers, async () => {
    await db.entries.add(entry);
    const c = await db.customers.get(entry.customerId);
    balance = (c?.balance ?? 0) + balanceDelta(entry);
    await db.customers.update(entry.customerId, { balance });
  });
  return { entry, balance };
}

/** Merges a field answer ("Shoulder 14") into the open entry. */
async function mergeFields(
  entryId: string,
  extra: Record<string, ExtraValue>,
  ctx: Ctx,
): Promise<Outcome> {
  const e = await db.entries.get(entryId);
  if (!e) return didntCatch(null);
  const merged = { ...e, extra: { ...e.extra, ...extra } };
  await db.entries.update(entryId, { extra: merged.extra });
  const msgs: Msg[] = Object.entries(extra).map(([field, value]) => ({
    k: "field_added",
    field,
    value,
  }));
  const missing = missingFields(ctx.vendor, merged);
  if (missing.length) msgs.push({ k: "missing_field", field: missing[0] });
  return {
    msgs,
    ok: true,
    pending: missing.length
      ? { kind: "field", entryId, fields: missing }
      : null,
    entryId,
  };
}

/** Newest entry of one customer: today's newest first, else the latest by date. */
async function latestOfCustomer(ctx: Ctx, customerId: string) {
  const rows = await entriesOfCustomer(ctx.vendor.id, customerId);
  const newest = (xs: Entry[]) =>
    [...xs].sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    )[0];
  return newest(rows.filter((e) => e.date === ctx.today)) ?? newest(rows);
}

/**
 * "No, three litres": changes only the spoken fields. A named customer picks
 * that customer's latest entry (today first); otherwise the vendor's last entry.
 */
async function correctLast(p: ParsedResult, ctx: Ctx): Promise<Outcome> {
  let target: Entry | undefined;
  const named = p.customer ? matchCustomers(p.customer, ctx.customers) : [];
  if (named.length === 1)
    target = await latestOfCustomer(ctx, named[0].customer.id);
  else target = await lastEntry(ctx.vendor.id);
  if (!target) return { msgs: [{ k: "no_records" }], ok: null, pending: null };
  const ch: Partial<Entry> = {};
  if (target.kind === "payment") {
    const n = p.amount ?? p.quantity;
    if (n != null) ch.amount = Math.round(n);
  } else {
    if (p.item) ch.item = p.item.toLowerCase();
    if (p.quantity != null) ch.quantity = p.quantity;
    if (p.unit) ch.unit = p.unit;
    if (p.amount != null) ch.amount = p.amount;
    if (p.paid) ch.paid = true;
    if (p.due_date) ch.dueDate = p.due_date;
    const extra = normExtra(p.extra);
    if (Object.keys(extra).length) ch.extra = { ...target.extra, ...extra };
  }
  if (p.notes) ch.notes = p.notes;
  if (!Object.keys(ch).length) return didntCatch(null);
  return applyChange(target, ch, ctx, p.amount == null);
}

/** Updates one entry, re-prices it when asked, recomputes the balance, replies "Changed. …". */
async function applyChange(
  target: Entry,
  ch: Partial<Entry>,
  ctx: Ctx,
  reprice: boolean,
): Promise<Outcome> {
  if (reprice && target.kind === "sale" && (ch.quantity != null || ch.item)) {
    const price = ctx.vendor.prices[ch.item ?? target.item];
    if (price != null)
      ch.amount = Math.round((ch.quantity ?? target.quantity ?? 1) * price);
  }
  const next = { ...target, ...ch };
  await db.transaction("rw", db.entries, db.customers, async () => {
    await db.entries.update(target.id, ch);
    await recomputeBalance(target.customerId);
  });
  const name = (await db.customers.get(next.customerId))?.name ?? "";
  const msg: Msg =
    ctx.vendor.replyStyle === "quantity" && next.kind === "sale"
      ? {
          k: "changed_qty",
          customer: name,
          qty: next.quantity ?? 1,
          unit: next.unit,
        }
      : { k: "changed_money", customer: name, amount: next.amount };
  return { msgs: [msg], ok: true, pending: null, entryId: target.id };
}

const SAME_ENTRY_MS = 2 * 60_000;

function sameExtra(
  a: Record<string, ExtraValue>,
  b: Record<string, ExtraValue>,
) {
  return Object.entries(b).every(([k, v]) => String(a[k]) === String(v));
}

/**
 * A sale for the same customer, item and date saved under 2 minutes ago that
 * differs only in quantity: the vendor is restating it, not adding a second one.
 */
async function recentSameEntry(
  ctx: Ctx,
  customerId: string,
  item: string,
  draft: Draft,
  quantity: number,
) {
  const now = Date.now();
  const rows = await entriesOfCustomer(ctx.vendor.id, customerId);
  return rows
    .filter(
      (e) =>
        e.kind === "sale" &&
        e.item === item &&
        e.date === draft.date &&
        now - Date.parse(e.createdAt) < SAME_ENTRY_MS &&
        e.quantity !== quantity &&
        e.paid === draft.paid &&
        sameExtra(e.extra, draft.extra) &&
        draft.amount == null,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

/** Deletes one entry (voice "Undo" on the last one, or ✗ on the card). */
export async function undoEntry(entryId: string): Promise<Outcome> {
  const e = await db.entries.get(entryId);
  if (!e) return { msgs: [{ k: "nothing_to_undo" }], ok: null, pending: null };
  await db.transaction("rw", db.entries, db.customers, async () => {
    await db.entries.delete(entryId);
    await recomputeBalance(e.customerId);
  });
  const name = (await db.customers.get(e.customerId))?.name ?? "";
  return { msgs: [{ k: "removed", customer: name }], ok: true, pending: null };
}
