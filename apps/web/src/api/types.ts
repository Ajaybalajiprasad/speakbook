// Mirrors docs/api/endpoints/phase-1-api.md (snake_case as on the wire).

export type Lang = "ta" | "te" | "kn" | "ml" | "bn" | "mr" | "gu" | "en";
export type Screen = "home" | "ask";

export interface Context {
  today: string;
  trade: string;
  customers: string[];
  items: Record<string, number>;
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
  | "unclear";

export type ExtraValue = number | string;

export interface Filter {
  target: "balances" | "entries";
  customer: string | null;
  item: string | null;
  extra: Record<string, ExtraValue>;
  date_from: string | null;
  date_to: string | null;
  unpaid_only: boolean;
  sort: "amount_desc" | "date_desc" | null;
  limit: number | null;
  answer: "unpaid_list" | "latest" | "history" | "total" | "count";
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
  confidence: number;
}

/** One recognizer hypothesis for the same utterance. */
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
  /** 1-5, best first; the server parses the most complete one. */
  alternatives?: Alternative[];
}

export interface UnderstandData {
  source: "ai" | "rules";
  /** The text that was parsed: `text`, or the chosen alternative. */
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
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR";
