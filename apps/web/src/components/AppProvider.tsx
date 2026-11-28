"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Lang } from "@/api/types";
import { db, type Settings } from "@/db/db";
import { ensureSeeded } from "@/db/seed";
import { strings } from "@/i18n";
import type { Labels } from "@/i18n/types";
import { BottomNav } from "./BottomNav";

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

/**
 * Seeds the demo data, sends a first open to /onboarding (until a language is
 * saved), then shows the app with its nav.
 */
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const onboarding = path.startsWith("/onboarding");
  useEffect(() => {
    ensureSeeded().then(() => setReady(true));
  }, []);
  const settings = useLiveQuery(() => db.settings.get("app"), []);
  const lang = settings?.appLanguage ?? null;

  useEffect(() => {
    if (lang) document.documentElement.lang = lang;
  }, [lang]);

  const loaded = ready && settings != null;
  useEffect(() => {
    if (!loaded) return;
    if (!lang && !onboarding) router.replace("/onboarding");
    else if (lang && onboarding) router.replace("/");
  }, [loaded, lang, onboarding, router]);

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

  // Onboarding shows at once while the seed runs; steps that write vendors await ensureSeeded().
  if (onboarding && !lang) return children;
  if (!loaded || !value)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="spinner" aria-hidden="true" />
        <p className="text-xl font-bold">{EN.settingUp}</p>
      </main>
    );
  return (
    <Ctx.Provider value={value}>
      <div className="mx-auto w-full max-w-3xl px-5 pb-[calc(var(--nav-h)+24px)] pt-4">
        {children}
      </div>
      <BottomNav />
    </Ctx.Provider>
  );
}
