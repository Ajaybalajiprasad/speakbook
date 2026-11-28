import type { Lang } from "@/api/types";
import { bn } from "./bn";
import { en } from "./en";
import { gu } from "./gu";
import { kn } from "./kn";
import { ml } from "./ml";
import { MORE } from "./more";
import { mr } from "./mr";
import { ta } from "./ta";
import { te } from "./te";
import type { Msg, Strings } from "./types";

export const LANGS: Lang[] = ["ta", "te", "kn", "ml", "bn", "mr", "gu", "en"];

/** A route or stored value that names one of the app languages. */
export const isLang = (v: string): v is Lang => (LANGS as string[]).includes(v);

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

const STRINGS: Record<Lang, Strings> = { ta, te, kn, ml, bn, mr, gu, en };

export function hasTemplates(lang: Lang) {
  return lang in STRINGS;
}

export function strings(lang: Lang): Strings {
  return STRINGS[lang];
}

export function say(lang: Lang, msgs: Msg[]) {
  const s = strings(lang);
  return msgs
    .map((x) =>
      // One sentence shape for every language: "Sold, 900. Got, 650. Pending, 1550."
      x.k === "summary"
        ? [
            [MORE.soldWord[lang], x.sold],
            [MORE.got[lang], x.got],
            [MORE.pendingWord[lang], x.pending],
          ]
            .map(([w, n]) => `${w}, ${n}.`)
            .join(" ")
        : s.render(x),
    )
    .join(" ");
}

export type { AnswerRow, Msg, OptionLabel } from "./types";
