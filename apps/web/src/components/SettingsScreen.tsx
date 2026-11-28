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
import { IconCheck, IconChevron } from "./icons";
import { L, type LabelKey, LM, PageTitle } from "./ui";

function Group({ k, children }: { k: LabelKey; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-extrabold">
        <L k={k} />
      </h2>
      {children}
    </section>
  );
}

function LangChoice({
  value,
  onPick,
}: {
  value: Lang;
  onPick: (l: Lang) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={value === l}
          className={`btn ${value === l ? "btn-on" : "btn-outline"}`}
          onClick={() => onPick(l)}
        >
          {value === l && <IconCheck width={20} height={20} />}
          {LANG_NAMES[l]}
        </button>
      ))}
    </div>
  );
}

/** App language, bill language, demo vendor and whether the AI is on. */
export function SettingsScreen() {
  const { settings, lang, vendorId } = useApp();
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
    <main className="flex flex-col gap-8">
      <PageTitle k="navSettings" />

      <Group k="appLanguage">
        <LangChoice value={lang} onPick={setAppLanguage} />
      </Group>

      <Group k="billLanguage">
        <LangChoice value={settings.billLanguage} onPick={setBillLanguage} />
      </Group>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold">
          <LM k="beeps" />
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {[true, false].map((on) => (
            <button
              key={String(on)}
              type="button"
              aria-pressed={beeps === on}
              className={`btn ${beeps === on ? "btn-on" : "btn-outline"}`}
              onClick={() => {
                setEarcons(on);
                if (on) earcon("saved");
              }}
            >
              {beeps === on && <IconCheck width={20} height={20} />}
              <LM
                k={on ? "on" : "off"}
                className="items-center"
                small
                inverse={beeps === on}
              />
            </button>
          ))}
        </div>
      </section>

      <Group k="activeVendor">
        <div className="flex flex-col gap-3">
          {vendors?.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={v.id === vendorId}
              className={`btn justify-between text-left ${v.id === vendorId ? "btn-on" : "btn-outline"}`}
              onClick={() => setActiveVendor(v.id)}
            >
              <span className="text-xl">{v.name}</span>
              <span className="flex items-center gap-2 text-base font-normal capitalize">
                {v.trade}
                {v.id === vendorId && <IconCheck width={20} height={20} />}
              </span>
            </button>
          ))}
        </div>
      </Group>

      <section className="flex flex-col gap-3">
        <Link href="/business" className="btn btn-outline justify-between">
          <LM k="myBusiness" />
          <IconChevron />
        </Link>
        <Link href="/business/new" className="btn btn-outline justify-between">
          <LM k="newBusiness" />
          <IconChevron />
        </Link>
      </section>

      <Group k="ai">
        <p className="rounded-2xl bg-surface p-4 text-xl font-bold">
          {health === "loading" ? <L k="loading" /> : <L k={aiLabel} />}
        </p>
      </Group>
    </main>
  );
}
