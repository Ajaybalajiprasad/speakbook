"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getHealth } from "@/api/health";
import type { Lang } from "@/api/types";
import { db } from "@/db/db";
import {
  setActiveVendor,
  setAppLanguage,
  setBillLanguage,
  setEarcons,
} from "@/db/settings";
import { LANG_NAMES, LANGS } from "@/i18n";
import { earcon } from "@/voice/earcons";
import { useApp } from "./AppProvider";
import { m } from "@/i18n/more";
import { Avatar } from "./EntryList";
import { IconCheck, IconChevron, IconDown, IconUp } from "./icons";
import { PageHeader } from "./PageHeader";
import type { LabelKey } from "./ui";

const ROW = "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-[15px] font-extrabold text-muted">{title}</h2>
      <div className="card divide-y divide-line overflow-hidden">
        {children}
      </div>
    </section>
  );
}

/** A row showing the chosen language; tapping it opens the eight choices under it. */
function LangRow({
  label,
  value,
  onPick,
}: {
  label: string;
  value: Lang;
  onPick: (l: Lang) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        className={ROW}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="min-w-0 flex-1 text-[16px] font-bold">{label}</span>
        <span className="text-[15px] font-bold text-action">
          {LANG_NAMES[value]}
        </span>
        {open ? (
          <IconUp width={18} height={18} className="shrink-0 text-muted" />
        ) : (
          <IconDown width={18} height={18} className="shrink-0 text-muted" />
        )}
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-2 px-4 pb-4">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={value === l}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-2xl text-[15px] font-bold ${value === l ? "bg-action text-white" : "bg-lav text-ink"}`}
              onClick={() => {
                onPick(l);
                setOpen(false);
              }}
            >
              {value === l && <IconCheck width={16} height={16} />}
              {LANG_NAMES[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** App language, bill language, beeps, which shop is open, and whether the AI is on. */
export function SettingsScreen() {
  const { settings, lang, vendorId, t } = useApp();
  const beeps = settings.earcons !== false;
  const vendors = useLiveQuery(() => db.vendors.toArray(), []);
  const [health, setHealth] = useState<"loading" | "on" | "off" | "unknown">(
    "loading",
  );
  useEffect(() => {
    let alive = true;
    getHealth()
      .then((h) => alive && setHealth(h.ai ? "on" : "off"))
      .catch(() => alive && setHealth("unknown"));
    return () => {
      alive = false;
    };
  }, []);

  const aiLabel: LabelKey =
    health === "on" ? "aiOn" : health === "off" ? "aiOff" : "aiUnknown";

  return (
    <main className="flex flex-col gap-5">
      <PageHeader title={t.navSettings} />

      <Section title={m(lang, "langWord")}>
        <LangRow label={t.appLanguage} value={lang} onPick={setAppLanguage} />
        <LangRow
          label={t.billLanguage}
          value={settings.billLanguage}
          onPick={setBillLanguage}
        />
        <button
          type="button"
          role="switch"
          aria-checked={beeps}
          className={ROW}
          onClick={() => {
            setEarcons(!beeps);
            if (!beeps) earcon("saved");
          }}
        >
          <span className="min-w-0 flex-1 text-[16px] font-bold">
            {m(lang, "beeps")}
          </span>
          <span
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${beeps ? "bg-action" : "bg-line"}`}
            aria-hidden="true"
          >
            <span
              className={`absolute top-1 size-5 rounded-full bg-white transition-[left] ${beeps ? "left-6" : "left-1"}`}
            />
          </span>
        </button>
      </Section>

      <Section title={m(lang, "shops")}>
        {vendors?.map((v) => {
          const on = v.id === vendorId;
          return (
            <button
              key={v.id}
              type="button"
              aria-pressed={on}
              className={ROW}
              onClick={() => setActiveVendor(v.id)}
            >
              <Avatar name={v.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold leading-snug">
                  {v.name}
                </span>
                <span className="block truncate text-[14px] capitalize leading-snug text-muted">
                  {v.trade}
                </span>
              </span>
              {on && (
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-action text-white">
                  <IconCheck width={16} height={16} />
                </span>
              )}
            </button>
          );
        })}
        <Link href="/business" className={ROW}>
          <span className="min-w-0 flex-1 text-[16px] font-bold">
            {m(lang, "myBusiness")}
          </span>
          <IconChevron width={18} height={18} className="shrink-0 text-muted" />
        </Link>
        <Link href="/business/new" className={`${ROW} text-action`}>
          <span className="min-w-0 flex-1 text-[16px] font-bold">
            + {m(lang, "newBusiness")}
          </span>
          <IconChevron width={18} height={18} className="shrink-0" />
        </Link>
      </Section>

      <Section title={t.ai}>
        <p className={`${ROW} justify-between`}>
          <span className="text-[16px] font-bold">{t.ai}</span>
          <span
            className={`text-[15px] font-bold ${health === "on" ? "text-ok" : "text-muted"}`}
          >
            {health === "loading" ? t.loading : t[aiLabel]}
          </span>
        </p>
      </Section>
    </main>
  );
}
