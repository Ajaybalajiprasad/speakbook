import { ApiError } from "@/api/client";
import type {
  Alternative,
  Awaiting,
  Context,
  ExtraValue,
  Filter,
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
import { m, type MoreKey } from "@/i18n/more";
import { type Answer, type ListRow, runFilter } from "./answer";
import { type Bill, buildBills, setBillsOnly } from "./bills";
import { calc, prettyExpression } from "./calc";
import { businessOf, cleanExtra, findItem } from "./business";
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
  checkedFields?: string[];
  confirmed?: boolean;
  needsConfirmation?: boolean;
  unresolved?: string[];
  /** Customer + amount only, and the vendor said paid or credit. */
  moneyOnly?: boolean;
  /** The item is spoken words not in the business's items (`unknown_terms`). */
  newItem?: boolean;
}

export interface ChoiceOption {
  id: string;
  label: OptionLabel;
  text: string;
}

/**
 * The one open question, if any. Every kind resolves by voice, text or a tap
 * (`choose(index)`); an unusable answer asks once more (`retried`), then cancels.
 * Tap indexes: choice = option; unusual = 0 value, 1 alt (alt null: 0 yes, 1 no);
 * paid_or_credit = 0 paid, 1 credit; new_customer = 0 yes, 1 no.
 */
export type Pending = (
  | { kind: "customer"; draft: Draft }
  | {
      kind: "choice";
      draft: Draft;
      options: ChoiceOption[];
      correction?: ParsedResult;
      filter?: Filter;
    }
  | { kind: "item"; draft: Draft }
  | {
      kind: "confirm";
      draft: Draft;
      change?: {
        entryId: string;
        patch: Partial<Entry>;
        reprice: boolean;
        mode: "field" | "correction";
      };
    }
  | { kind: "clarify"; draft: Draft }
  | { kind: "new_customer"; draft: Draft; name: string }
  | { kind: "amount"; draft: Draft }
  | { kind: "quantity"; draft: Draft }
  | {
      kind: "unusual";
      draft: Draft;
      field: string;
      value: number;
      alt: number | null;
      unit: string | null;
      change?: {
        entryId: string;
        patch: Partial<Entry>;
        reprice: boolean;
        mode: "field" | "correction";
      };
    }
  | { kind: "paid_or_credit"; draft: Draft; customer: string }
  | { kind: "field"; entryId: string; fields: string[] }
) & { retried?: boolean; vendorId?: string; queueId?: string };

export interface Outcome {
  /** Internal: this turn answered the existing question rather than starting another entry. */
  answeredPending?: boolean;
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
  /** Saved under an item the business does not have yet ("rose flowers"). */
  newItem?: string;
}

export function awaitingFor(p: Pending | null): Awaiting {
  switch (p?.kind) {
    case "field":
      return { kind: "field", field: p.fields[0] };
    case "choice":
      return { kind: "choice", options: p.options.map((o) => o.text) };
    case "paid_or_credit":
      return { kind: "choice", options: ["Paid", "Credit"] };
    case "new_customer":
    case "confirm":
      return { kind: "yes_no" };
    case "unusual":
      return p.alt == null ? { kind: "yes_no" } : { kind: "number" };
    case "amount":
    case "quantity":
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

async function loadCtx(lang: Lang, vendorId?: string): Promise<Ctx> {
  const settings = await getSettings();
  const vendor =
    settings && (await db.vendors.get(vendorId ?? settings.activeVendorId));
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
export async function requestContext(vendorId?: string): Promise<Context> {
  const c = await loadCtx("en", vendorId);
  return contextOf(c);
}

function contextOf(c: Ctx): Context {
  return {
    today: c.today,
    customers: contextNames(c.customers),
    business: businessOf(c.vendor),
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

/**
 * The item as stored: a known name or alias becomes the item's name; an item
 * the business does not have (the server returns it as heard and lists it in
 * `unknown_terms`) is kept as spoken and flagged new.
 */
function itemFrom(p: ParsedResult, vendor: Vendor) {
  const known = findItem(vendor, p.item);
  if (known) return { item: known.name, newItem: false };
  const spoken = p.item?.trim().toLowerCase() || null;
  return { item: spoken, newItem: !!spoken };
}

function unresolvedTerms(p: ParsedResult) {
  return p.unknown_terms.filter(
    (term) => norm(term) !== norm(p.item ?? "") && !(term in p.extra),
  );
}

function draftFrom(p: ParsedResult, ctx: Ctx): Draft {
  const payment = p.intent === "payment";
  const today = ctx.today;
  const { item, newItem } = payment
    ? { item: null, newItem: false }
    : itemFrom(p, ctx.vendor);
  return {
    kind: payment ? "payment" : "sale",
    customerId: null,
    customerHeard: p.customer?.trim() || null,
    item,
    newItem,
    quantity: p.quantity,
    unit: p.unit,
    amount: p.amount,
    paid: payment || p.paid,
    date: p.date ?? today,
    dueDate: p.due_date,
    notes: p.notes,
    extra: cleanExtra(p.extra, findItem(ctx.vendor, item)),
    checked: false,
    needsConfirmation: p.confidence < 0.7,
    unresolved: unresolvedTerms(p),
  };
}

/**
 * One voice turn: a transcript (sent to /understand) or an already parsed
 * result (offline queue, tap on a choice), plus the open question if any.
 */
export async function runTurn(input: {
  /** Queued audio belongs to its recorded business even if the active one changes. */
  vendorId?: string;
  text?: string;
  /** Recognizer alternatives (best first); sent when there are 2 or more. */
  alternatives?: Alternative[];
  parsed?: ParsedResult;
  source?: "ai" | "rules";
  lang: Lang;
  screen: Screen;
  pending: Pending | null;
}): Promise<Outcome> {
  const ctx = await loadCtx(input.lang, input.vendorId);
  const pending =
    input.pending?.vendorId && input.pending.vendorId !== ctx.vendor.id
      ? null
      : input.pending;
  let parsed = input.parsed;
  let source = input.source;
  let text = input.text?.trim() ?? "";
  if (!parsed) {
    if (!text) return didntCatch(pending);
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
        awaiting: awaitingFor(pending),
        context: contextOf(ctx),
        alternatives: alts.length > 1 ? alts : undefined,
      });
      parsed = r.result;
      source = r.source;
      text = r.used_text || text;
    } catch (e) {
      const down =
        e instanceof ApiError &&
        (e.code === "NETWORK_ERROR" || e.status >= 500);
      return didntCatch(pending, down);
    }
  }
  const out = await handle(parsed, text, pending, ctx);
  if (out.pending) out.pending.vendorId = ctx.vendor.id;
  if (pending?.queueId && out.answeredPending) {
    if (out.pending && !out.entryId) out.pending.queueId = pending.queueId;
    else if (out.ok !== false) await db.queue.delete(pending.queueId);
  }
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
    if (r) return { ...r, answeredPending: true };
  }
  switch (p.intent) {
    case "entry":
    case "payment":
      return proceed(draftFrom(p, ctx), ctx);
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
      if (p.filter.customer) {
        const matches = matchCustomers(p.filter.customer, ctx.customers);
        if (matches.length > 1) {
          const options = matches
            .slice(0, 5)
            .map((m) => ({
              id: m.customer.id,
              label: optionLabel(m),
              text: optionText(m),
            }))
            .sort((a, b) =>
              a.text.localeCompare(b.text, undefined, { numeric: true }),
            );
          return ask(
            { k: "ask_similar", options: options.map((o) => o.label) },
            {
              kind: "choice",
              draft: draftFrom(p, ctx),
              options,
              filter: p.filter,
            },
          );
        }
      }
      return answered(await runFilter(ctx.vendor.id, p.filter), ctx.lang);
    }
    case "calc": {
      // "120 plus 60 plus 90", "5 litre milk evvalavu": worked out here, nothing saved.
      const v = p.expression ? calc(p.expression) : null;
      if (v == null || !p.expression) return didntCatch(null);
      return {
        msgs: [{ k: "total", amount: v }],
        ok: null,
        pending: null,
        rows: [{ id: "calc", name: prettyExpression(p.expression), amount: v }],
      };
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

// Answer words for open questions (en + ta, romanised and script). A word of 4+
// letters also matches with a suffix ("illai", "கடனா").
const YES = [
  "yes",
  "yeah",
  "ok",
  "okay",
  "correct",
  "right",
  "aamaa",
  "aama",
  "amaa",
  "aamam",
  "sari",
  "seri",
  "ஆமா",
  "ஆமாம்",
  "சரி",
];
const NO = [
  "no",
  "nope",
  "illa",
  "ille",
  "venam",
  "vendam",
  "இல்லை",
  "இல்ல",
  "வேண்டாம்",
];
const PAID = [
  "paid",
  "cash",
  "kuduthaanga",
  "kuduthanga",
  "koduthaanga",
  "koduthanga",
  "kuduthaan",
  "kuduthar",
  "vandhuchu",
  "vanthuchu",
  "vandhudhu",
  "vanthathu",
  "கொடுத்தாங்க",
  "கொடுத்தார்",
  "கொடுத்தான்",
  "வந்துச்சு",
  "வந்தது",
  "காசு",
  "ரொக்கம்",
];
const CREDIT = ["credit", "kadan", "baaki", "baki", "bakki", "கடன்", "பாக்கி"];
const FIRST = [
  "first",
  "1st",
  "mudhal",
  "modhal",
  "mudhalavadhu",
  "முதல்",
  "முதலாவது",
  "முதலது",
];
const SECOND = [
  "second",
  "2nd",
  "rendavadhu",
  "randavadhu",
  "irandavadhu",
  "ரெண்டாவது",
  "இரண்டாவது",
];

function hasWord(text: string, words: string[]) {
  const toks = text
    .toLowerCase()
    .split(/[\s,.!?;:"'()]+/)
    .filter(Boolean);
  return toks.some((t) =>
    words.some((w) => t === w || (w.length >= 4 && t.startsWith(w))),
  );
}

/** 0 or 1 from a tap, "first"/"second", or null. */
function pickIndex(p: ParsedResult, text: string): number | null {
  if (p.intent === "choice" && p.choice_index != null) return p.choice_index;
  if (hasWord(text, FIRST)) return 0;
  if (hasWord(text, SECOND)) return 1;
  return null;
}

const saidYes = (p: ParsedResult, text: string) =>
  p.intent === "yes" || hasWord(text, YES);
const saidNo = (p: ParsedResult, text: string) =>
  p.intent === "no" || (p.intent !== "correction" && hasWord(text, NO));

/** A number from the parse, else the first digits in the text. */
function numberIn(p: ParsedResult, text: string): number | null {
  const n = p.amount ?? p.quantity;
  if (n != null || p.customer) return n;
  const m = text.match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** The question for an open pending, to ask it again. */
function questionOf(p: Pending): Msg {
  switch (p.kind) {
    case "customer":
      return { k: "ask_customer" };
    case "item":
      return { k: "ask_item" };
    case "confirm":
      return { k: "confirm_entry", details: describeDraft(p.draft) };
    case "clarify":
      return {
        k: "clarify_values",
        terms: (p.draft.unresolved ?? []).join(", "),
      };
    case "choice":
      return { k: "ask_similar", options: p.options.map((o) => o.label) };
    case "new_customer":
      return { k: "ask_new_customer", name: p.name };
    case "amount":
    case "quantity":
      return { k: "ask_amount" };
    case "unusual":
      return { k: "ask_unusual", value: p.value, alt: p.alt, unit: p.unit };
    case "paid_or_credit":
      return {
        k: "ask_paid_or_credit",
        customer: p.customer,
        amount: p.draft.amount ?? 0,
      };
    case "field":
      return { k: "missing_field", field: p.fields[0] };
  }
}

/** Unusable answer: ask once more, then cancel so the vendor is never stuck. */
function again(pending: Pending): Outcome {
  if (pending.retried)
    return {
      // A field question follows a saved entry: it stays saved, only the question goes.
      msgs: [
        pending.kind === "field" ? { k: "didnt_catch" } : { k: "not_saved" },
      ],
      ok: false,
      pending: null,
    };
  return {
    msgs: [{ k: "didnt_catch" }, questionOf(pending)],
    ok: false,
    pending: { ...pending, retried: true },
  };
}

/** Answers the open question; null means "not an answer, treat as a new turn". */
async function answerPending(
  p: ParsedResult,
  text: string,
  pending: Pending,
  ctx: Ctx,
): Promise<Outcome | null> {
  if (["undo", "question", "bills", "calc"].includes(p.intent)) return null;
  if (
    p.intent === "correction" &&
    (p.customer ||
      !["field", "amount", "quantity", "unusual", "clarify", "item"].includes(
        pending.kind,
      ))
  )
    return null;
  const isNew =
    (p.intent === "entry" || p.intent === "payment") && !!p.customer;
  const number = p.amount ?? p.quantity;

  switch (pending.kind) {
    case "field": {
      if (p.intent === "correction" && (p.item || p.unit || p.amount != null))
        return null;
      if (saidNo(p, text))
        return { msgs: [{ k: "not_saved" }], ok: null, pending: null };
      if (isNew) return null;
      const e = await db.entries.get(pending.entryId);
      const extra = cleanExtra(p.extra, findItem(ctx.vendor, e?.item));
      if (!Object.keys(extra).length) {
        // Bare numbers fill the missing preset fields in order: "14" -> shoulder.
        const nums = p.customer
          ? []
          : (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
        const n = numberIn(p, text);
        if (!nums.length && n != null) nums.push(n);
        nums.slice(0, pending.fields.length).forEach((v, i) => {
          extra[pending.fields[i]] = v;
        });
      }
      if (!Object.keys(extra).length) return again(pending);
      if (unresolvedTerms(p).length) return again(pending);
      if (p.confidence < 0.7)
        return ask(
          { k: "confirm_entry", details: describeDraft(draftFrom(p, ctx)) },
          {
            kind: "confirm",
            draft: draftFrom(p, ctx),
            change: {
              entryId: pending.entryId,
              patch: { extra },
              reprice: false,
              mode: "field",
            },
          },
        );
      return validateChange(pending.entryId, { extra }, ctx, false, "field");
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
      if (!picked) {
        const i = pickIndex(p, text);
        if (i != null) picked = pending.options[i];
      }
      if (!picked) return again(pending);
      if (pending.correction)
        return correctLast(pending.correction, ctx, picked.id);
      if (pending.filter) {
        return answered(
          await runFilter(ctx.vendor.id, pending.filter, picked.id),
          ctx.lang,
        );
      }
      return proceed({ ...pending.draft, customerId: picked.id }, ctx);
    }
    case "new_customer": {
      const i = pickIndex(p, text);
      if (i === 0 || (i == null && saidYes(p, text))) {
        const c = await createCustomer(ctx.vendor.id, pending.name, ctx.lang);
        ctx.customers.push(c);
        return proceed({ ...pending.draft, customerId: c.id }, ctx);
      }
      if (i === 1 || saidNo(p, text))
        return { msgs: [{ k: "not_saved" }], ok: null, pending: null };
      if (isNew) return null;
      return again(pending);
    }
    case "customer": {
      // A whole new sentence (customer and a number) is a new turn.
      if (isNew && number != null) return null;
      const name = p.customer ?? (p.intent === "unclear" ? text : null);
      if (!name) return again(pending);
      return proceed({ ...pending.draft, customerHeard: name }, ctx);
    }
    case "item": {
      if (isNew) return null;
      if (!p.item) return again(pending);
      const item = itemFrom(p, ctx.vendor);
      return proceed(
        {
          ...pending.draft,
          ...item,
          quantity: p.quantity ?? pending.draft.quantity,
          amount: p.amount ?? pending.draft.amount,
          unit: p.unit ?? pending.draft.unit,
          dueDate: p.due_date ?? pending.draft.dueDate,
          notes: p.notes ?? pending.draft.notes,
          extra: {
            ...pending.draft.extra,
            ...cleanExtra(p.extra, findItem(ctx.vendor, item.item)),
          },
          unresolved: unresolvedTerms(p),
          needsConfirmation:
            pending.draft.needsConfirmation || p.confidence < 0.7,
          confirmed: !!pending.draft.confirmed && p.confidence >= 0.7,
        },
        ctx,
      );
    }
    case "confirm": {
      const i = pickIndex(p, text);
      if (saidYes(p, text) || i === 0) {
        if (pending.change)
          return validateChange(
            pending.change.entryId,
            pending.change.patch,
            ctx,
            pending.change.reprice,
            pending.change.mode,
          );
        return proceed({ ...pending.draft, confirmed: true }, ctx);
      }
      if (saidNo(p, text) || i === 1)
        return { msgs: [{ k: "not_saved" }], ok: null, pending: null };
      if (isNew) return null;
      return again(pending);
    }
    case "clarify": {
      if (isNew) return null;
      if (unresolvedTerms(p).length) return again(pending);
      if (
        p.amount == null &&
        !Object.keys(p.extra).length &&
        !(p.quantity != null && p.unit)
      )
        return again(pending);
      return proceed(
        {
          ...pending.draft,
          amount: p.amount ?? pending.draft.amount,
          quantity: p.quantity ?? pending.draft.quantity,
          unit: p.unit ?? pending.draft.unit,
          extra: {
            ...pending.draft.extra,
            ...cleanExtra(p.extra, findItem(ctx.vendor, pending.draft.item)),
          },
          unresolved: [],
          needsConfirmation:
            pending.draft.needsConfirmation || p.confidence < 0.7,
          confirmed: p.confidence >= 0.7,
        },
        ctx,
      );
    }
    case "quantity": {
      if (isNew) return null;
      if (unresolvedTerms(p).length) return again(pending);
      const n = p.quantity ?? p.amount ?? numberIn(p, text);
      if (n == null) return again(pending);
      return proceed(
        {
          ...pending.draft,
          quantity: n,
          unit: p.unit ?? pending.draft.unit,
          amount: p.amount ?? pending.draft.amount,
          extra: {
            ...pending.draft.extra,
            ...cleanExtra(p.extra, findItem(ctx.vendor, pending.draft.item)),
          },
          needsConfirmation:
            pending.draft.needsConfirmation || p.confidence < 0.7,
          confirmed: !!pending.draft.confirmed && p.confidence >= 0.7,
        },
        ctx,
      );
    }
    case "amount": {
      if (isNew) return null;
      if (unresolvedTerms(p).length || (p.unit && p.amount == null))
        return again(pending);
      const n = number ?? numberIn(p, text);
      if (n == null) return again(pending);
      return proceed(
        {
          ...pending.draft,
          amount: Math.round(n),
          quantity:
            p.amount != null
              ? (p.quantity ?? pending.draft.quantity)
              : pending.draft.quantity,
          extra: {
            ...pending.draft.extra,
            ...cleanExtra(p.extra, findItem(ctx.vendor, pending.draft.item)),
          },
          needsConfirmation:
            pending.draft.needsConfirmation || p.confidence < 0.7,
          confirmed: !!pending.draft.confirmed && p.confidence >= 0.7,
        },
        ctx,
      );
    }
    case "unusual": {
      const set = (v: number) => {
        const d = {
          ...pending.draft,
          extra: { ...pending.draft.extra },
          checkedFields: [
            ...(pending.draft.checkedFields ?? []),
            pending.field,
          ],
        };
        if (pending.change) {
          const patch = { ...pending.change.patch };
          if (pending.field === "quantity") patch.quantity = v;
          else if (pending.field === "amount") patch.amount = Math.round(v);
          else patch.extra = { ...patch.extra, [pending.field]: v };
          return validateChange(
            pending.change.entryId,
            patch,
            ctx,
            pending.change.reprice,
            pending.change.mode,
            d.checkedFields,
          );
        }
        if (pending.field === "quantity") d.quantity = v;
        else if (pending.field === "amount") d.amount = Math.round(v);
        else d.extra[pending.field] = v;
        return proceed(d, ctx);
      };
      const i = pickIndex(p, text);
      if (pending.alt != null && (i === 0 || i === 1))
        return set(i === 0 ? pending.value : pending.alt);
      if (pending.alt == null && i === 0) return set(pending.value);
      if (pending.alt == null && i === 1)
        return { msgs: [{ k: "not_saved" }], ok: null, pending: null };
      if (isNew && !sameCustomer(p.customer, pending.draft, ctx)) return null;
      // A number for the same customer can answer the open value question.
      if (unresolvedTerms(p).length || (p.amount != null && p.quantity != null))
        return again(pending);
      if (
        pending.field === "quantity" &&
        p.unit &&
        p.unit !== pending.draft.unit
      )
        return again(pending);
      const n =
        pending.field === "quantity"
          ? (p.quantity ?? p.amount)
          : numberIn(p, text);
      if (n != null) return set(n);
      if (saidYes(p, text)) return set(pending.value);
      if (saidNo(p, text)) {
        // "No" to "20 or 2?" names neither: ask again.
        if (pending.alt != null) return again(pending);
        return { msgs: [{ k: "not_saved" }], ok: null, pending: null };
      }
      if (isNew) return null;
      return again(pending);
    }
    case "paid_or_credit": {
      if (isNew && !sameCustomer(p.customer, pending.draft, ctx)) return null;
      const i = pickIndex(p, text);
      const paid = i === 0 || p.intent === "payment" || hasWord(text, PAID);
      const credit = i === 1 || hasWord(text, CREDIT);
      const amount = p.amount ?? pending.draft.amount;
      if (paid !== credit)
        return proceed(
          {
            ...pending.draft,
            kind: paid ? "payment" : "sale",
            paid,
            amount,
            moneyOnly: true,
          },
          ctx,
        );
      if (isNew && !paid && !credit) return null;
      return again(pending);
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

function sameCustomer(name: string | null, draft: Draft, ctx: Ctx) {
  if (!name) return true;
  const matches = matchCustomers(name, ctx.customers);
  return matches.length === 1 && matches[0].customer.id === draft.customerId;
}

function describeDraft(d: Draft): string {
  return [
    d.customerHeard,
    d.item,
    d.notes,
    d.quantity != null ? `${d.quantity} ${d.unit ?? ""}` : null,
    d.amount != null ? `${d.amount} rupees` : null,
    ...Object.entries(d.extra).map(
      ([k, v]) => `${k.replaceAll("_", " ")} ${v}`,
    ),
  ]
    .filter(Boolean)
    .join(", ");
}

/** Check only the changed values against matching history before updating a record. */
async function validateChange(
  entryId: string,
  patch: Partial<Entry>,
  ctx: Ctx,
  reprice: boolean,
  mode: "field" | "correction",
  checkedFields: string[] = [],
): Promise<Outcome> {
  const target = await db.entries.get(entryId);
  if (!target || target.vendorId !== ctx.vendor.id) return didntCatch(null);
  const next = {
    ...target,
    ...patch,
    extra: { ...target.extra, ...patch.extra },
  };
  const history = (
    await entriesOfCustomer(ctx.vendor.id, target.customerId)
  ).filter((e) => e.id !== entryId);
  const u = findUnusual(
    ctx.vendor,
    history,
    {
      item: next.item,
      quantity: patch.quantity ?? null,
      unit: next.unit,
      amount: next.quantity == null ? (patch.amount ?? null) : null,
      extra: patch.extra ?? {},
    },
    checkedFields,
  );
  if (u) {
    const draft: Draft = {
      kind: target.kind,
      customerId: target.customerId,
      customerHeard: null,
      item: next.item,
      quantity: next.quantity,
      unit: next.unit,
      amount: next.amount,
      paid: next.paid,
      date: next.date,
      dueDate: next.dueDate,
      notes: next.notes,
      extra: next.extra,
      checked: false,
      checkedFields,
    };
    const unit = u.field === "quantity" ? next.unit : null;
    return ask(
      { k: "ask_unusual", value: u.value, alt: u.alt, unit },
      {
        kind: "unusual",
        draft,
        field: u.field,
        value: u.value,
        alt: u.alt,
        unit,
        change: { entryId, patch, reprice, mode },
      },
    );
  }
  return mode === "field"
    ? mergeFields(entryId, patch.extra ?? {}, ctx)
    : applyChange(target, patch, ctx, reprice);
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

  // Customer + a bare amount: money, but which way? Ask once.
  if (
    draft.kind === "sale" &&
    !draft.moneyOnly &&
    draft.amount != null &&
    draft.quantity == null &&
    !draft.item
  )
    return ask(
      {
        k: "ask_paid_or_credit",
        customer: customer.name,
        amount: draft.amount,
      },
      {
        kind: "paid_or_credit",
        draft: { ...draft, customerId },
        customer: customer.name,
      },
    );

  // Unknown fragments must be resolved; low-confidence parses need confirmation.
  if (draft.unresolved?.length)
    return ask(
      { k: "clarify_values", terms: draft.unresolved.join(", ") },
      { kind: "clarify", draft },
    );
  if (draft.needsConfirmation && !draft.confirmed)
    return ask(
      { k: "confirm_entry", details: describeDraft(draft) },
      { kind: "confirm", draft },
    );

  if (draft.kind === "sale" && draft.moneyOnly && draft.amount != null)
    return saveMoneyOnly(draft, customer, ctx);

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

  // No item spoken: the business's default item, or its only one.
  const itemName =
    draft.item ??
    vendor.default_item ??
    (vendor.items.length === 1 ? vendor.items[0].name : "");
  if (!itemName) return ask({ k: "ask_item" }, { kind: "item", draft });
  const known = findItem(vendor, itemName);
  const price = known?.price ?? null;
  const unit = draft.unit ?? known?.unit ?? null;
  if (draft.amount == null && (price == null || (known && unit !== known.unit)))
    return ask({ k: "ask_amount" }, { kind: "amount", draft });
  if (
    draft.quantity == null &&
    draft.amount == null &&
    unit &&
    !Object.keys(draft.extra).length
  )
    return ask({ k: "ask_amount" }, { kind: "quantity", draft });
  const quantity = draft.quantity ?? (draft.amount != null && unit ? null : 1);

  if (!draft.checked) {
    const history = await entriesOfCustomer(vendor.id, customerId);
    const u = findUnusual(
      vendor,
      history,
      {
        item: itemName,
        quantity,
        unit,
        amount: null,
        extra: draft.extra,
      },
      draft.checkedFields,
    );
    if (u) {
      const uUnit = u.field === "quantity" ? unit : null;
      return ask(
        { k: "ask_unusual", value: u.value, alt: u.alt, unit: uUnit },
        {
          kind: "unusual",
          draft,
          field: u.field,
          value: u.value,
          alt: u.alt,
          unit: uUnit,
        },
      );
    }
  }

  const amount = draft.amount ?? Math.round((quantity ?? 1) * (price ?? 0));
  const { entry, balance } = await saveEntry({
    vendorId: vendor.id,
    customerId,
    kind: "sale",
    item: itemName,
    quantity,
    unit,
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
  const newItem = draft.newItem && !known && itemName ? itemName : undefined;
  if (newItem) msgs.push({ k: "new_item", item: newItem });
  const missing = missingFields(vendor, entry);
  if (missing.length) msgs.push({ k: "missing_field", field: missing[0] });
  return {
    msgs,
    ok: true,
    pending: missing.length
      ? { kind: "field", entryId: entry.id, fields: missing }
      : null,
    entryId: entry.id,
    newItem,
  };
}

/** A credit sale of money only (item "", no quantity), after "paid or credit?". */
async function saveMoneyOnly(
  draft: Draft,
  customer: Customer,
  ctx: Ctx,
): Promise<Outcome> {
  const amount = Math.round(draft.amount ?? 0);
  if (!draft.checked) {
    const history = await entriesOfCustomer(ctx.vendor.id, customer.id);
    const u = findUnusual(
      ctx.vendor,
      history,
      {
        item: "",
        quantity: null,
        amount,
        extra: {},
      },
      draft.checkedFields,
    );
    if (u)
      return ask(
        { k: "ask_unusual", value: u.value, alt: u.alt, unit: null },
        {
          kind: "unusual",
          draft,
          field: u.field,
          value: u.value,
          alt: u.alt,
          unit: null,
        },
      );
  }
  const { entry, balance } = await saveEntry({
    vendorId: ctx.vendor.id,
    customerId: customer.id,
    kind: "sale",
    item: "",
    quantity: null,
    unit: null,
    amount,
    paid: draft.paid,
    date: draft.date,
    dueDate: draft.dueDate,
    notes: draft.notes,
    extra: draft.extra,
  });
  return {
    msgs: [
      {
        k: "saved_money",
        customer: customer.name,
        amount,
        paid: draft.paid,
        balance,
      },
    ],
    ok: true,
    pending: null,
    entryId: entry.id,
  };
}

/**
 * The save reply follows the item's data: an item with preset fields is an
 * order ("Selvi's blouse saved"), an item with a unit a quantity ("Door 12,
 * 2 L"), anything else the amount and balance.
 */
function savedMsg(
  vendor: Vendor,
  customer: string,
  e: Entry,
  balance: number,
  today: string,
): Msg {
  if (findItem(vendor, e.item)?.fields.length)
    return { k: "saved_order", customer, item: e.item, due: e.dueDate, today };
  if (e.unit && e.quantity != null)
    return { k: "saved_qty", customer, qty: e.quantity ?? 1, unit: e.unit };
  return {
    k: "saved_money",
    customer,
    amount: e.amount,
    paid: e.paid,
    balance,
  };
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
  spoken: Record<string, ExtraValue>,
  ctx: Ctx,
): Promise<Outcome> {
  const e = await db.entries.get(entryId);
  if (!e) return didntCatch(null);
  const extra = cleanExtra(spoken, findItem(ctx.vendor, e.item));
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
async function correctLast(
  p: ParsedResult,
  ctx: Ctx,
  customerId?: string,
): Promise<Outcome> {
  if (unresolvedTerms(p).length) return didntCatch(null);
  let target: Entry | undefined;
  const named = p.customer ? matchCustomers(p.customer, ctx.customers) : [];
  if (customerId) target = await latestOfCustomer(ctx, customerId);
  else if (p.customer) {
    if (!named.length)
      return { msgs: [{ k: "no_records" }], ok: null, pending: null };
    if (named.length > 1) {
      const options = named
        .slice(0, 5)
        .map((m) => ({
          id: m.customer.id,
          label: optionLabel(m),
          text: optionText(m),
        }))
        .sort((a, b) =>
          a.text.localeCompare(b.text, undefined, { numeric: true }),
        );
      return ask(
        { k: "ask_similar", options: options.map((o) => o.label) },
        { kind: "choice", draft: draftFrom(p, ctx), options, correction: p },
      );
    }
    target = await latestOfCustomer(ctx, named[0].customer.id);
  } else target = await lastEntry(ctx.vendor.id);
  if (!target) return { msgs: [{ k: "no_records" }], ok: null, pending: null };
  const ch: Partial<Entry> = {};
  if (target.kind === "payment") {
    if (p.item || p.unit || Object.keys(p.extra).length)
      return didntCatch(null);
    const n = p.amount ?? p.quantity;
    if (n != null) ch.amount = Math.round(n);
  } else {
    if (p.item)
      ch.item = findItem(ctx.vendor, p.item)?.name ?? p.item.toLowerCase();
    if (p.quantity != null) ch.quantity = p.quantity;
    if (p.unit) ch.unit = p.unit;
    if (p.amount != null) ch.amount = p.amount;
    if (p.paid) ch.paid = true;
    if (p.due_date) ch.dueDate = p.due_date;
    const extra = cleanExtra(
      p.extra,
      findItem(ctx.vendor, ch.item ?? target.item),
    );
    if (Object.keys(extra).length) ch.extra = extra;
  }
  if (p.notes) ch.notes = p.notes;
  if (!Object.keys(ch).length) return didntCatch(null);
  if (p.confidence < 0.7) {
    const draft = draftFrom(p, ctx);
    draft.customerHeard =
      ctx.customers.find((c) => c.id === target.customerId)?.name ?? null;
    return ask(
      { k: "confirm_entry", details: describeDraft(draft) },
      {
        kind: "confirm",
        draft,
        change: {
          entryId: target.id,
          patch: ch,
          reprice: p.amount == null,
          mode: "correction",
        },
      },
    );
  }
  return validateChange(target.id, ch, ctx, p.amount == null, "correction");
}

/** Updates one entry, re-prices it when asked, recomputes the balance, replies "Changed. …". */
async function applyChange(
  target: Entry,
  ch: Partial<Entry>,
  ctx: Ctx,
  reprice: boolean,
): Promise<Outcome> {
  if (reprice && target.kind === "sale" && (ch.quantity != null || ch.item)) {
    const price = findItem(ctx.vendor, ch.item ?? target.item)?.price;
    if (price != null)
      ch.amount = Math.round((ch.quantity ?? target.quantity ?? 1) * price);
  }
  if (ch.extra) ch.extra = { ...target.extra, ...ch.extra };
  const next = { ...target, ...ch };
  await db.transaction("rw", db.entries, db.customers, async () => {
    await db.entries.update(target.id, ch);
    await recomputeBalance(target.customerId);
  });
  const name = (await db.customers.get(next.customerId))?.name ?? "";
  const msg: Msg =
    next.kind === "sale" && next.unit && next.quantity != null
      ? {
          k: "changed_qty",
          customer: name,
          qty: next.quantity ?? 1,
          unit: next.unit,
        }
      : { k: "changed_money", customer: name, amount: next.amount };
  return { msgs: [msg], ok: true, pending: null, entryId: target.id };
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

/** An answer as a turn; summary rows carry label keys, shown in the app language. */
function answered(a: Answer, lang: Lang): Outcome {
  const rows =
    a.msg.k === "summary"
      ? a.rows.map((r) => ({ ...r, name: m(lang, r.name as MoreKey) }))
      : a.rows;
  return { msgs: [a.msg], ok: null, pending: null, rows };
}
