export type Lang = "ta" | "te" | "kn" | "ml" | "bn" | "mr" | "gu" | "en";
export type Screen = "home" | "ask";

export interface BusinessItem {
  name: string;
  aliases: string[];
  price: number | null;
  unit: string | null;
  fields: string[];

  required_fields?: string[] | null;

  field_aliases: Record<string, string>;
}

export interface Business {
  name: string;

  trade: string;

  default_item: string | null;
  items: BusinessItem[];
}

export interface Context {
  today: string;
  customers: string[];
  business: Business;
}

export type Awaiting =
  | { kind: "field"; field: string }
  | { kind: "yes_no" }
  | { kind: "choice"; options: string[] }
  | { kind: "number" }
  | null;

export type Intent =
  | "entry"
  | "payment"
  | "question"
  | "correction"
  | "undo"
  | "bills"
  | "yes"
  | "no"
  | "choice"
  | "calc"
  | "unclear";

export type ExtraValue = number | string;

export interface Filter {
  kind?: "sale" | "payment" | null;
  target: "balances" | "entries";
  customer: string | null;
  item: string | null;
  extra: Record<string, ExtraValue>;
  date_from: string | null;
  date_to: string | null;
  unpaid_only: boolean;
  sort: "amount_desc" | "date_desc" | null;
  limit: number | null;
  answer:
    | "unpaid_list"
    | "people"
    | "summary"
    | "latest"
    | "history"
    | "total"
    | "count";
}

export interface ParsedResult {
  intent: Intent;
  customer: string | null;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  amount: number | null;
  paid: boolean;
  date: string | null;
  due_date: string | null;
  notes: string | null;
  extra: Record<string, ExtraValue>;
  choice_index: number | null;
  filter: Filter | null;

  expression?: string | null;
  confidence: number;

  unknown_terms: string[];
}

export interface Alternative {
  text: string;
  confidence: number;
}

export interface UnderstandRequest {
  text: string;
  language: Lang;
  screen?: Screen;
  awaiting?: Awaiting;
  context: Context;

  alternatives?: Alternative[];
}

export interface UnderstandData {
  source: "ai" | "rules";

  used_text: string;
  result: ParsedResult;
}

export type TranscribeMeta = Omit<UnderstandRequest, "text" | "alternatives">;

export interface TranscribeData {
  transcript: string;
  source: "ai";
  result: ParsedResult;
}

export interface HealthData {
  status: "ok";
  ai: boolean;
  model: string | null;
}

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "PAYLOAD_TOO_LARGE"
  | "AI_NOT_CONFIGURED"
  | "EXTERNAL_SERVICE_ERROR"
  | "VOICE_NOT_AVAILABLE"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR";
