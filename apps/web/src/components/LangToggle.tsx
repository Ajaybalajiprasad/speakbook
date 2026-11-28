"use client";

import type { Lang } from "@/api/types";
import { setAppLanguage } from "@/db/settings";
import { LANG_NAMES } from "@/i18n";
import { useApp } from "./AppProvider";
import { IconCaret } from "./icons";

/** Language pill: the current language with a caret; opens the phone's own picker. */
export function LangToggle() {
  const { lang, t } = useApp();
  return (
    <label className="relative flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-bg py-1.5 pr-3 pl-2 shadow-[var(--shadow)]">
      <span
        className="flex size-7 items-center justify-center rounded-lg text-[11px] font-extrabold text-white"
        style={{ background: "var(--voice)" }}
        aria-hidden="true"
      >
        Aअ
      </span>
      <span className="text-[16px] font-bold">{LANG_NAMES[lang]}</span>
      <IconCaret width={18} height={18} className="text-muted" />
      <select
        aria-label={t.language}
        className="absolute inset-0 cursor-pointer opacity-0"
        value={lang}
        onChange={(e) => setAppLanguage(e.target.value as Lang)}
      >
        {(Object.keys(LANG_NAMES) as Lang[]).map((l) => (
          <option key={l} value={l}>
            {LANG_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
