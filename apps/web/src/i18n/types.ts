import type { ExtraValue } from "@/api/types";

/** A choice option: the name the vendor said plus the alias that tells them apart. */
export interface OptionLabel {
  name: string;
  place: string | null;
}

export interface AnswerRow {
  name: string;
  amount: number;
}

/** Every spoken/shown sentence the logic can produce; rendered per language. */
export type Msg =
  | { k: "didnt_catch" }
  | { k: "saved_qty"; customer: string; qty: number; unit: string | null }
  | {
      k: "saved_order";
      customer: string;
      item: string;
      due: string | null;
      today: string;
    }
  | {
      k: "saved_money";
      customer: string;
      amount: number;
      paid: boolean;
      balance: number;
    }
  | { k: "missing_field"; field: string }
  | { k: "field_added"; field: string; value: ExtraValue }
  | { k: "paid"; customer: string; amount: number; balance: number }
  | { k: "ask_customer" }
  | { k: "ask_item" }
  | { k: "confirm_entry"; details: string }
  | { k: "clarify_values"; terms: string }
  | { k: "ask_amount" }
  | {
      k: "ask_unusual";
      value: number;
      alt: number | null;
      /** Unit of `value` (quantity only), for "840 litres, right?". */
      unit?: string | null;
    }
  /** Customer + bare amount: "Kumar ₹840: paid, or credit?" */
  | { k: "ask_paid_or_credit"; customer: string; amount: number }
  | { k: "ask_similar"; options: OptionLabel[] }
  | { k: "ask_new_customer"; name: string }
  | { k: "not_saved" }
  | { k: "changed_qty"; customer: string; qty: number; unit: string | null }
  | { k: "changed_money"; customer: string; amount: number }
  | { k: "removed"; customer: string }
  | { k: "nothing_to_undo" }
  | { k: "no_records" }
  | { k: "unpaid_list"; count: number; rows: AnswerRow[] }
  | { k: "summary"; sold: number; got: number; pending: number }
  | { k: "latest"; date: string; what: string; amount: number }
  | { k: "history"; count: number }
  | { k: "total"; amount: number }
  | { k: "count"; count: number }
  | { k: "bills_ready"; count: number; customer?: string }
  | { k: "greeting" }
  | { k: "new_item"; item: string };

export interface BillLine {
  date: string;
  item: string;
  quantity: number | null;
  unit: string | null;
  amount: number;
  kind: "sale" | "payment";
  paid: boolean;
}

export interface Labels {
  languageName: string;
  chooseLanguage: string;
  settingUp: string;
  pressAndSpeak: string;
  listening: string;
  parsing: string;
  todaysSales: string;
  pendingCredit: string;
  lastEntries: string;
  noEntries: string;
  pending: string;
  sayAgain: string;
  dismiss: string;
  serverDown: string;
  micDenied: string;
  noSpeech: string;
  vendor: string;
  language: string;
  typeHere: string;
  send: string;
  customer: string;
  item: string;
  quantity: string;
  amount: string;
  date: string;
  bills: string;
  openWhatsApp: string;
  ai: string;
  credit: string;
  balance: string;
  navHome: string;
  navCustomers: string;
  navAsk: string;
  navSettings: string;
  answerNow: string;
  saved: string;
  undo: string;
  history: string;
  total: string;
  all: string;
  owes: string;
  noCustomers: string;
  notFound: string;
  back: string;
  noBills: string;
  noBillsHint: string;
  askHint: string;
  example1: string;
  example2: string;
  appLanguage: string;
  billLanguage: string;
  activeVendor: string;
  aiOn: string;
  aiOff: string;
  aiUnknown: string;
  retry: string;
  cash: string;
  paidLabel: string;
  advance: string;
  tapToChoose: string;
  loading: string;
  seeAllCustomers: string;
  sendBill: string;
  sendReceipt: string;
  /** Names of the `extra` columns; unknown keys fall back to the key itself. */
  fields: Record<string, string>;
}

export interface Strings {
  render: (m: Msg) => string;
  labels: Labels;
  bill: (b: {
    vendor: string;
    customer: string;
    lines: BillLine[];
    total: number;
  }) => string;
}
