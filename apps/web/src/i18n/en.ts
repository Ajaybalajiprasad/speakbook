import { daysBetween, weekday } from "@/db/dates";
import type { Msg, OptionLabel, Strings } from "./types";

const WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const UNITS: Record<string, [string, string]> = {
  L: ["litre", "litres"],
  kg: ["kilo", "kilos"],
  cup: ["cup", "cups"],
  pc: ["piece", "pieces"],
};

/** Small whole numbers as words (as in the brief's replies), others as digits. */
function num(n: number) {
  return Number.isInteger(n) && n >= 0 && n <= 10 ? WORDS[n] : String(n);
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function field(f: string) {
  return cap(f.replaceAll("_", " "));
}

function qty(n: number, unit: string | null) {
  const u = unit ? UNITS[unit] : undefined;
  if (!u) return unit ? `${num(n)} ${unit}` : num(n);
  return `${num(n)} ${n === 1 ? u[0] : u[1]}`;
}

export function monthDay(iso: string) {
  return `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
}

/** A weekday name within the next week, else "December 12". */
function when(iso: string, today: string) {
  const d = daysBetween(today, iso);
  return d > 0 && d <= 7 ? DAYS[weekday(iso)] : monthDay(iso);
}

function option(o: OptionLabel) {
  return o.place ? `${o.name} at ${o.place}` : o.name;
}

function list(parts: string[]) {
  if (parts.length < 2) return parts.join("");
  return `${parts.slice(0, -1).join(", ")}, or ${parts[parts.length - 1]}`;
}

function people(n: number) {
  return `${cap(num(n))} ${n === 1 ? "person" : "people"}`;
}

function render(m: Msg): string {
  switch (m.k) {
    case "didnt_catch":
      return "Didn't catch that, say it again.";
    case "saved_qty":
      return `${m.customer}, ${qty(m.qty, m.unit)}, saved.`;
    case "saved_order":
      return m.due
        ? `${m.customer}'s ${m.item} saved, delivery ${when(m.due, m.today)}.`
        : `${m.customer}'s ${m.item} saved.`;
    case "saved_money":
      return m.paid
        ? `${m.customer}, ${m.amount} rupees cash, saved.`
        : `${m.customer}, ${m.amount} rupees credit. Total due ${m.balance}.`;
    case "missing_field":
      return `${field(m.field)} is missing, tell me?`;
    case "field_added":
      return `${field(m.field)} ${m.value} added.`;
    case "paid":
      if (m.balance === 0)
        return `${m.customer} paid ${m.amount} rupees. Balance zero.`;
      if (m.balance < 0)
        return `${m.customer} paid ${m.amount} rupees. Advance ${-m.balance}.`;
      return `${m.customer} paid ${m.amount} rupees. Balance ${m.balance}.`;
    case "ask_customer":
      return "Which customer?";
    case "ask_item":
      return "Which item?";
    case "confirm_entry":
      return `I heard ${m.details}, save?`;
    case "clarify_values":
      return `What do these values refer to: ${m.terms}?`;
    case "ask_amount":
      return "How much?";
    case "ask_unusual":
      return m.alt == null
        ? `${qty(m.value, m.unit ?? null)}, right?`
        : `Did you say ${m.value} or ${m.alt}?`;
    case "ask_paid_or_credit":
      return `${m.customer} ₹${m.amount}: paid, or credit?`;
    case "ask_similar":
      return `${cap(list(m.options.map(option)))}?`;
    case "ask_new_customer":
      return `New customer ${m.name}, save?`;
    case "not_saved":
      return "Okay, not saved.";
    case "changed_qty":
      return `Changed. ${m.customer}, ${qty(m.qty, m.unit)}.`;
    case "changed_money":
      return `Changed. ${m.customer}, ${m.amount} rupees.`;
    case "removed":
      return `Removed ${m.customer} entry.`;
    case "nothing_to_undo":
      return "Nothing to undo.";
    case "no_records":
      return "No records found for that.";
    case "summary":
      return ""; // same shape in every language: built in say()
    case "unpaid_list": {
      const all = m.rows.length <= 5;
      const [first, ...rest] = all ? m.rows : m.rows.slice(0, 3);
      const parts = [`${people(m.count)}.`];
      if (!all) parts.push("Top 3:");
      if (first) parts.push(`${first.name}, ${first.amount} rupees.`);
      for (const r of rest) parts.push(`${r.name}, ${r.amount}.`);
      return parts.join(" ");
    }
    case "latest":
      return `${monthDay(m.date)}. ${cap(m.what)}, ${m.amount} rupees.`;
    case "history":
      return `${cap(num(m.count))} ${m.count === 1 ? "entry" : "entries"}.`;
    case "total":
      return `Total ${m.amount} rupees.`;
    case "count":
      return `${cap(num(m.count))} ${m.count === 1 ? "record" : "records"}.`;
    case "bills_ready":
      return m.customer
        ? `Bill ready for ${m.customer}. Opening WhatsApp.`
        : m.count === 1
          ? "Bill ready for one customer. Opening WhatsApp."
          : `Bills ready for ${m.count} customers. Opening WhatsApp.`;
    case "greeting":
      return "Hello! Press and speak.";
    case "new_item":
      return `New item: ${m.item}.`;
  }
}

export const en: Strings = {
  render,
  labels: {
    languageName: "English",
    chooseLanguage: "Choose your language",
    settingUp: "Setting up demo data",
    pressAndSpeak: "Press and speak",
    listening: "Listening…",
    parsing: "Understanding…",
    todaysSales: "Today's sales",
    pendingCredit: "Pending credit",
    lastEntries: "Last entries",
    noEntries: "No entries yet",
    pending: "pending",
    sayAgain: "say it again",
    dismiss: "Dismiss",
    serverDown: "Server not reachable",
    micDenied:
      "Microphone blocked. Allow it from the lock icon in the address bar.",
    noSpeech: "This browser has no speech recognition. Use Chrome.",
    vendor: "Vendor",
    language: "Language",
    typeHere: "Type what you would say",
    send: "Send",
    customer: "Customer",
    item: "Item",
    quantity: "Quantity",
    amount: "Amount",
    date: "Date",
    bills: "Bills",
    openWhatsApp: "WhatsApp",
    ai: "AI",
    credit: "credit",
    balance: "Balance",
    navHome: "Home",
    navCustomers: "Customers",
    navAsk: "Ask",
    navSettings: "Settings",
    answerNow: "Press and answer",
    saved: "Saved",
    undo: "Undo",
    history: "History",
    total: "Total",
    all: "All",
    owes: "Owes",
    noCustomers: "No customers",
    notFound: "Customer not found",
    back: "Back",
    noBills: "No bills yet",
    noBillsHint: "Say “Send bills” on Home",
    askHint: "Press and ask a question",
    example1: "Who hasn't paid this month?",
    example2: "Last entry for Door 12?",
    appLanguage: "App language",
    billLanguage: "Bill language",
    activeVendor: "Demo vendor",
    aiOn: "On",
    aiOff: "Off, basic mode",
    aiUnknown: "Unknown",
    retry: "Try again",
    cash: "cash",
    paidLabel: "Paid",
    advance: "Advance",
    tapToChoose: "Tap one",
    loading: "Loading…",
    seeAllCustomers: "See all customers",
    sendBill: "Send bill",
    sendReceipt: "Send receipt",
    fields: {
      quantity: "Quantity",
      chest: "Chest",
      waist: "Waist",
      shoulder: "Shoulder",
      hip: "Hip",
      length: "Length",
      vehicle_number: "Vehicle",
      work: "Work",
    },
  },
  bill: ({ vendor, customer, lines, total }) =>
    [
      `${vendor} - bill for ${customer}`,
      ...lines.map((l) =>
        l.kind === "payment"
          ? `${monthDay(l.date)}: paid ₹${l.amount}`
          : `${monthDay(l.date)}: ${l.item || "Amount"}${l.quantity != null ? ` ${l.quantity}${l.unit ? ` ${l.unit}` : ""}` : ""} - ₹${l.amount}${l.paid ? " (cash)" : ""}`,
      ),
      `Total due: ₹${total}`,
    ].join("\n"),
};
