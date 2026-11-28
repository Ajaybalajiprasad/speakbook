import { daysBetween, weekday } from "@/db/dates";
import { en } from "./en";
import type { Msg, OptionLabel, Strings } from "./types";

const DAYS = ["ஞாயிறு", "திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி"];
const MONTHS = [
  "ஜனவரி",
  "பிப்ரவரி",
  "மார்ச்",
  "ஏப்ரல்",
  "மே",
  "ஜூன்",
  "ஜூலை",
  "ஆகஸ்ட்",
  "செப்டம்பர்",
  "அக்டோபர்",
  "நவம்பர்",
  "டிசம்பர்",
];
const UNITS: Record<string, string> = {
  L: "லிட்டர்",
  kg: "கிலோ",
  cup: "கப்",
  pc: "",
};
const FIELDS: Record<string, string> = {
  chest: "மார்பு",
  waist: "இடுப்பு",
  shoulder: "தோள்",
  hip: "இடுப்புச் சுற்று",
  length: "நீளம்",
  vehicle_number: "வண்டி எண்",
  work: "வேலை",
};

const field = (f: string) => FIELDS[f] ?? f.replaceAll("_", " ");
const qty = (n: number, unit: string | null) =>
  `${n}${unit ? ` ${UNITS[unit] ?? unit}` : ""}`;
const monthDay = (iso: string) =>
  `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
const when = (iso: string, today: string) => {
  const d = daysBetween(today, iso);
  return d > 0 && d <= 7 ? DAYS[weekday(iso)] : monthDay(iso);
};
const option = (o: OptionLabel) => (o.place ? `${o.place} ${o.name}` : o.name);

function render(m: Msg): string {
  switch (m.k) {
    case "didnt_catch":
      return "சரியாகக் கேட்கவில்லை, மீண்டும் சொல்லுங்கள்.";
    case "saved_qty":
      return `${m.customer}, ${qty(m.qty, m.unit)}, சேமிக்கப்பட்டது.`;
    case "saved_order":
      return m.due
        ? `${m.customer} ${m.item} சேமிக்கப்பட்டது, டெலிவரி ${when(m.due, m.today)}.`
        : `${m.customer} ${m.item} சேமிக்கப்பட்டது.`;
    case "saved_money":
      return m.paid
        ? `${m.customer}, ${m.amount} ரூபாய் ரொக்கம், சேமிக்கப்பட்டது.`
        : `${m.customer}, ${m.amount} ரூபாய் கடன். மொத்த பாக்கி ${m.balance}.`;
    case "missing_field":
      return `${field(m.field)} அளவு இல்லை, சொல்லுங்கள்?`;
    case "field_added":
      return `${field(m.field)} ${m.value} சேர்க்கப்பட்டது.`;
    case "paid":
      if (m.balance === 0)
        return `${m.customer} ${m.amount} ரூபாய் கட்டினார். பாக்கி பூஜ்யம்.`;
      if (m.balance < 0)
        return `${m.customer} ${m.amount} ரூபாய் கட்டினார். முன்பணம் ${-m.balance}.`;
      return `${m.customer} ${m.amount} ரூபாய் கட்டினார். பாக்கி ${m.balance}.`;
    case "ask_customer":
      return "எந்த வாடிக்கையாளர்?";
    case "ask_item":
      return "எந்தப் பொருள்?";
    case "confirm_entry":
      return `${m.details}, சேமிக்கவா?`;
    case "clarify_values":
      return `இந்த எண்கள் எதைக் குறிக்கின்றன: ${m.terms}?`;
    case "ask_amount":
      return "எவ்வளவு?";
    case "ask_unusual":
      return m.alt == null
        ? `${qty(m.value, m.unit ?? null)}, சரியா?`
        : `${m.value} சொன்னீர்களா, ${m.alt} சொன்னீர்களா?`;
    case "ask_paid_or_credit":
      return `${m.customer} ₹${m.amount}: கொடுத்தாங்களா, கடனா?`;
    case "ask_similar":
      return `${m.options.map(option).join(", அல்லது ")}?`;
    case "ask_new_customer":
      return `புதிய வாடிக்கையாளர் ${m.name}, சேமிக்கவா?`;
    case "not_saved":
      return "சரி, சேமிக்கவில்லை.";
    case "changed_qty":
      return `மாற்றப்பட்டது. ${m.customer}, ${qty(m.qty, m.unit)}.`;
    case "changed_money":
      return `மாற்றப்பட்டது. ${m.customer}, ${m.amount} ரூபாய்.`;
    case "removed":
      return `${m.customer} பதிவு நீக்கப்பட்டது.`;
    case "nothing_to_undo":
      return "நீக்க எதுவும் இல்லை.";
    case "no_records":
      return "அதற்கு பதிவுகள் எதுவும் இல்லை.";
    case "summary":
      return ""; // same shape in every language: built in say()
    case "unpaid_list": {
      const all = m.rows.length <= 5;
      const [first, ...rest] = all ? m.rows : m.rows.slice(0, 3);
      const parts = [`${m.count} பேர்.`];
      if (!all) parts.push("முதல் 3:");
      if (first) parts.push(`${first.name}, ${first.amount} ரூபாய்.`);
      for (const r of rest) parts.push(`${r.name}, ${r.amount}.`);
      return parts.join(" ");
    }
    case "latest":
      return `${monthDay(m.date)}. ${m.what}, ${m.amount} ரூபாய்.`;
    case "history":
      return `${m.count} பதிவுகள்.`;
    case "total":
      return `மொத்தம் ${m.amount} ரூபாய்.`;
    case "count":
      return `${m.count} பதிவுகள்.`;
    case "bills_ready":
      return m.customer
        ? `${m.customer} பில் தயார். WhatsApp திறக்கிறது.`
        : m.count === 1
          ? "ஒரு வாடிக்கையாளருக்கு பில் தயார். WhatsApp திறக்கிறது."
          : `${m.count} வாடிக்கையாளர்களுக்கு பில் தயார். WhatsApp திறக்கிறது.`;
    case "greeting":
      return "வணக்கம்! அழுத்திப் பேசுங்கள்.";
    case "new_item":
      return `புதிய பொருள்: ${m.item}, உங்கள் பட்டியலில் சேமிக்கப்பட்டது.`;
  }
}

export const ta: Strings = {
  render,
  labels: {
    ...en.labels,
    languageName: "தமிழ்",
    chooseLanguage: "உங்கள் மொழியைத் தேர்ந்தெடுங்கள்",
    settingUp: "டெமோ தரவு தயாராகிறது",
    pressAndSpeak: "அழுத்திப் பேசுங்கள்",
    listening: "கேட்கிறேன்…",
    parsing: "புரிந்துகொள்கிறேன்…",
    todaysSales: "இன்றைய விற்பனை",
    pendingCredit: "நிலுவைக் கடன்",
    lastEntries: "சமீபத்திய பதிவுகள்",
    noEntries: "இன்னும் பதிவுகள் இல்லை",
    pending: "காத்திருக்கிறது",
    sayAgain: "மீண்டும் சொல்லுங்கள்",
    dismiss: "மூடு",
    serverDown: "சர்வர் கிடைக்கவில்லை",
    micDenied:
      "மைக் தடுக்கப்பட்டுள்ளது. முகவரிப் பட்டியில் பூட்டு அடையாளத்தில் அனுமதியுங்கள்.",
    noSpeech: "இந்த உலாவியில் குரல் அறிதல் இல்லை. Chrome பயன்படுத்துங்கள்.",
    vendor: "வியாபாரி",
    language: "மொழி",
    typeHere: "சொல்வதை இங்கே தட்டச்சு செய்யுங்கள்",
    send: "அனுப்பு",
    customer: "வாடிக்கையாளர்",
    item: "பொருள்",
    quantity: "அளவு",
    amount: "தொகை",
    date: "தேதி",
    bills: "பில்கள்",
    openWhatsApp: "WhatsApp",
    ai: "AI",
    credit: "கடன்",
    balance: "பாக்கி",
    navHome: "முகப்பு",
    navCustomers: "கணக்கு",
    navAsk: "கேள்",
    navSettings: "அமைப்பு",
    answerNow: "அழுத்திப் பதில் சொல்லுங்கள்",
    saved: "சேமிக்கப்பட்டது",
    undo: "நீக்கு",
    history: "வரலாறு",
    total: "மொத்தம்",
    all: "அனைவரும்",
    owes: "பாக்கி உள்ளவர்",
    noCustomers: "வாடிக்கையாளர்கள் இல்லை",
    notFound: "வாடிக்கையாளர் கிடைக்கவில்லை",
    back: "பின்செல்",
    noBills: "இன்னும் பில்கள் இல்லை",
    noBillsHint: "முகப்பில் “பில் அனுப்பு” என்று சொல்லுங்கள்",
    askHint: "அழுத்திக் கேள்வி கேளுங்கள்",
    example1: "இந்த மாதம் யார் கட்டவில்லை?",
    example2: "Door 12 கடைசி பதிவு?",
    appLanguage: "ஆப் மொழி",
    billLanguage: "பில் மொழி",
    activeVendor: "டெமோ வியாபாரி",
    aiOn: "இயக்கத்தில்",
    aiOff: "நிறுத்தம், அடிப்படை முறை",
    aiUnknown: "தெரியவில்லை",
    retry: "மீண்டும் முயற்சி",
    cash: "ரொக்கம்",
    paidLabel: "கட்டியது",
    advance: "முன்பணம்",
    tapToChoose: "ஒன்றைத் தொடுங்கள்",
    loading: "ஏற்றுகிறது…",
    seeAllCustomers: "அனைத்து வாடிக்கையாளர்களையும் பார்",
    sendBill: "பில் அனுப்பு",
    sendReceipt: "ரசீது அனுப்பு",
    fields: {
      quantity: "அளவு",
      chest: "மார்பு",
      waist: "இடுப்பு",
      shoulder: "தோள்",
      hip: "இடுப்புச் சுற்று",
      length: "நீளம்",
      vehicle_number: "வண்டி எண்",
      work: "வேலை",
    },
  },
  bill: ({ vendor, customer, lines, total }) =>
    [
      `${vendor} - ${customer} பில்`,
      ...lines.map((l) =>
        l.kind === "payment"
          ? `${monthDay(l.date)}: கட்டியது ₹${l.amount}`
          : `${monthDay(l.date)}: ${l.item || "தொகை"}${l.quantity != null ? ` ${qty(l.quantity, l.unit)}` : ""} - ₹${l.amount}${l.paid ? " (ரொக்கம்)" : ""}`,
      ),
      `மொத்த பாக்கி: ₹${total}`,
    ].join("\n"),
};
