"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createVendor } from "@/logic/business";
import { m } from "@/i18n/more";
import { useApp } from "./AppProvider";
import { PageHeader } from "./PageHeader";
import {
  emptyDraft,
  fromDraft,
  INPUT,
  ItemForm,
  type ItemDraft,
} from "./business/ItemForm";
import { LM } from "./ui";

/** Shop name, what you do, and the first item; then the My business screen. */
export function NewBusinessScreen() {
  const router = useRouter();
  const { lang, t } = useApp();
  const [name, setName] = useState("");
  const [trade, setTrade] = useState("");
  const [draft, setDraft] = useState<ItemDraft>(emptyDraft());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    const item = fromDraft(draft);
    if (!name.trim()) return setError(m(lang, "nameNeeded"));
    setBusy(true);
    try {
      await createVendor({
        name,
        trade,
        items: item.name ? [item] : [],
      });
      router.push("/business");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex flex-col gap-5">
      <PageHeader
        back={{ href: "/settings", label: t.navSettings }}
        title={m(lang, "newBusiness")}
      />

      <label className="flex flex-col gap-1.5 text-[15px] font-bold">
        <LM k="shopName" />
        <input
          className={INPUT}
          value={name}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
        {error && (
          <span role="alert" className="text-base font-bold text-owed">
            {error}
          </span>
        )}
      </label>

      <label className="flex flex-col gap-1.5 text-[15px] font-bold">
        <LM k="tradeQ" />
        <input
          className={INPUT}
          value={trade}
          autoComplete="off"
          onChange={(e) => setTrade(e.target.value)}
        />
      </label>

      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[15px] font-extrabold text-muted">
          <LM k="firstItem" />
        </h2>
        <div className="card p-4">
          <ItemForm draft={draft} onChange={setDraft} />
        </div>
      </section>

      <button
        type="button"
        className="btn btn-solid btn-lg"
        disabled={busy}
        onClick={create}
      >
        <LM k="createBusiness" className="items-center" inverse />
      </button>
    </main>
  );
}
