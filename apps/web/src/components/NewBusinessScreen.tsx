"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createVendor } from "@/logic/business";
import { m } from "@/i18n/more";
import { useApp } from "./AppProvider";
import {
  emptyDraft,
  fromDraft,
  INPUT,
  ItemForm,
  type ItemDraft,
} from "./business/ItemForm";
import { IconBack } from "./icons";
import { L, LM } from "./ui";

/** Shop name, what you do, and the first item; then the My business screen. */
export function NewBusinessScreen() {
  const router = useRouter();
  const { lang } = useApp();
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
    <main className="flex flex-col gap-6">
      <div>
        <Link
          href="/settings"
          className="mb-2 inline-flex min-h-11 items-center gap-1 text-lg font-bold text-action"
        >
          <IconBack width={20} height={20} />
          <L k="navSettings" />
        </Link>
        <h1 className="text-3xl font-extrabold">
          <LM k="newBusiness" />
        </h1>
      </div>

      <label className="flex flex-col gap-1.5 text-lg font-bold">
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

      <label className="flex flex-col gap-1.5 text-lg font-bold">
        <LM k="tradeQ" />
        <input
          className={INPUT}
          value={trade}
          autoComplete="off"
          onChange={(e) => setTrade(e.target.value)}
        />
      </label>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold">
          <LM k="firstItem" />
        </h2>
        <div className="rounded-2xl border-2 border-ink p-4">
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
