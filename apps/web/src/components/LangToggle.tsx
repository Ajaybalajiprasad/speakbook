"use client";

import { setAppLanguage } from "@/db/settings";
import { LANG_NAMES } from "@/i18n";
import { useApp } from "./AppProvider";
import { IconGlobe } from "./icons";

const KEY = "sb.altLang";

/** One tap between English and the vendor's own language (the last non-English one used, Tamil by default). */
export function LangToggle() {
  const { lang, t } = useApp();
  let target: typeof lang = "en";
  if (lang === "en") {
    target = "ta";
    try {
      const alt = localStorage.getItem(KEY);
      if (alt && alt in LANG_NAMES && alt !== "en") target = alt as typeof lang;
    } catch {
      /* storage blocked: Tamil */
    }
  }
  return (
    <button
      type="button"
      className="btn btn-outline min-h-12 shrink-0 px-3 text-base"
      aria-label={`${t.language}: ${LANG_NAMES[target]}`}
      onClick={() => {
        if (lang !== "en") {
          try {
            localStorage.setItem(KEY, lang);
          } catch {
            /* storage blocked */
          }
        }
        setAppLanguage(target);
      }}
    >
      <IconGlobe className="shrink-0" width={22} height={22} />
      {LANG_NAMES[target]}
    </button>
  );
}
