"use client";

import { setAppLanguage } from "@/db/settings";
import { LANG_NAMES, LANGS } from "@/i18n";

const ENGLISH_NAMES = {
  ta: "Tamil",
  te: "Telugu",
  kn: "Kannada",
  ml: "Malayalam",
  bn: "Bengali",
  mr: "Marathi",
  gu: "Gujarati",
  en: "English",
} as const;

/** First open: pick the app language once. Each button names itself in its own script. */
export function LanguagePicker() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-bold">SpeakBook</h1>
        <p className="mt-2 text-xl">Choose your language</p>
      </div>
      <ul className="grid grid-cols-2 gap-3">
        {LANGS.map((l) => (
          <li key={l}>
            <button
              type="button"
              className="btn btn-outline w-full flex-col"
              onClick={() => setAppLanguage(l)}
            >
              <span className="text-2xl font-bold">{LANG_NAMES[l]}</span>
              {l !== "en" && (
                <span className="text-sm text-muted">{ENGLISH_NAMES[l]}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
