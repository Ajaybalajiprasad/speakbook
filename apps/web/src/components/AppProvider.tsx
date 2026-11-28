"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Lang } from "@/api/types";
import { db, type Settings } from "@/db/db";
import { ensureSeeded } from "@/db/seed";
import { strings } from "@/i18n";
import type { Labels } from "@/i18n/types";
import { BottomNav } from "./BottomNav";
import { LanguagePicker } from "./LanguagePicker";

interface AppCtx {
  lang: Lang;
  t: Labels;
  en: Labels;
  settings: Settings;
  vendorId: string;
}

const Ctx = createContext<AppCtx | null>(null);

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

const EN = strings("en").labels;

/** Seeds the demo data, asks for a language on first open, then shows the app with its nav. */
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    ensureSeeded().then(() => setReady(true));
  }, []);
  const settings = useLiveQuery(() => db.settings.get("app"), []);
  const lang = settings?.appLanguage ?? null;

  useEffect(() => {
    if (lang) document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(
    () =>
      settings && lang
        ? {
            lang,
            t: strings(lang).labels,
            en: EN,
            settings,
            vendorId: settings.activeVendorId,
          }
        : null,
    [settings, lang],
  );

  if (!ready || !settings)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="spinner" aria-hidden="true" />
        <p className="text-xl font-bold">{EN.settingUp}</p>
      </main>
    );
  if (!value) return <LanguagePicker />;
  return (
    <Ctx.Provider value={value}>
      <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(var(--nav-h)+24px)] pt-4">
        {children}
      </div>
      <BottomNav />
    </Ctx.Provider>
  );
}
