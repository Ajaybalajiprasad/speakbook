import type { Lang } from "@/api/types";
import { en } from "./en";
import { ta } from "./ta";
import type { Msg, Strings } from "./types";

export const LANGS: Lang[] = ["ta", "te", "kn", "ml", "bn", "mr", "gu", "en"];

/** Native names for the language picker. */
export const LANG_NAMES: Record<Lang, string> = {
  ta: "தமிழ்",
  te: "తెలుగు",
  kn: "ಕನ್ನಡ",
  ml: "മലയാളം",
  bn: "বাংলা",
  mr: "मराठी",
  gu: "ગુજરાતી",
  en: "English",
};

// W1 ships Tamil and English templates; the other six fall back to English
// until W2 adds them.
const STRINGS: Partial<Record<Lang, Strings>> = { en, ta };

export function hasTemplates(lang: Lang) {
  return lang in STRINGS;
}

export function strings(lang: Lang): Strings {
  return STRINGS[lang] ?? en;
}

export function say(lang: Lang, msgs: Msg[]) {
  const s = strings(lang);
  return msgs.map((m) => s.render(m)).join(" ");
}

export type { AnswerRow, Msg, OptionLabel } from "./types";
