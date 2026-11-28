"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db } from "@/db/db";
import { addItem, setBusinessName, updateItem } from "@/logic/business";
import { m } from "@/i18n/more";
import { useApp } from "./AppProvider";
import {
  emptyDraft,
  fromDraft,
  IconPlus,
  INPUT,
  ItemForm,
  type ItemDraft,
  toDraft,
} from "./business/ItemForm";
import { IconBack, IconChevron } from "./icons";
import { Empty, Item, L, LM, rupees, Skeleton } from "./ui";

const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** One item being edited in place; `original` is null for a new item. */
function Editor({
  vendorId,
  original,
  taken,
  onDone,
}: {
  vendorId: string;
  original: string | null;
  taken: string[];
  onDone: () => void;
}) {
  const { lang } = useApp();
  const vendor = useLiveQuery(() => db.vendors.get(vendorId), [vendorId]);
  const [draft, setDraft] = useState<ItemDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const start = (() => {
    if (draft) return draft;
    if (!original) return emptyDraft();
    const it = vendor?.items.find((i) => same(i.name, original));
    return it ? toDraft(it) : null;
  })();
  if (!start) return null;

  const save = async () => {
    const item = fromDraft(start);
    if (!item.name) return setError(m(lang, "nameNeeded"));
    if (taken.some((n) => same(n, item.name)))
      return setError(m(lang, "nameTaken"));
    setBusy(true);
    try {
      if (original) await updateItem(vendorId, original, item);
      else await addItem(vendorId, item);
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-col gap-5 rounded-2xl border-2 border-ink p-4">
      <ItemForm
        draft={start}
        error={error}
        onChange={(d) => {
          setDraft(d);
          setError(null);
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          className="btn btn-solid"
          disabled={busy}
          onClick={save}
        >
          <LM k="bizSave" className="items-center" small inverse />
        </button>
        <button type="button" className="btn btn-outline" onClick={onDone}>
          <LM k="bizCancel" className="items-center" small />
        </button>
      </div>
    </li>
  );
}

/** "My business": shop name and the list of items, edited in place. */
export function BusinessScreen() {
  const { vendorId, lang } = useApp();
  const vendor = useLiveQuery(() => db.vendors.get(vendorId), [vendorId]);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState<string | null>(null);

  if (!vendor)
    return (
      <main>
        <Skeleton rows={3} />
      </main>
    );
  const shown = name ?? vendor.name;
  const names = vendor.items.map((i) => i.name);
  const rename = shown.trim() !== "" && shown.trim() !== vendor.name;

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
          <LM k="myBusiness" />
        </h1>
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1.5 text-lg font-bold">
          <LM k="shopName" />
          <input
            className={INPUT}
            value={shown}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {rename && (
          <button
            type="button"
            className="btn btn-solid"
            onClick={async () => {
              await setBusinessName(vendorId, shown);
              setName(null);
            }}
          >
            <LM k="bizSave" className="items-center" small inverse />
          </button>
        )}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold">
          <LM k="bizItems" />
        </h2>
        {vendor.items.length === 0 && !adding && (
          <Empty>
            {m(lang, "noItemsYet")}
            {lang !== "en" && (
              <span className="block text-base text-muted">
                {m("en", "noItemsYet")}
              </span>
            )}
          </Empty>
        )}
        <ul className="flex flex-col gap-3">
          {vendor.items.map((it) =>
            open === it.name ? (
              <Editor
                key={it.name}
                vendorId={vendorId}
                original={it.name}
                taken={names.filter((n) => !same(n, it.name))}
                onDone={() => setOpen(null)}
              />
            ) : (
              <li key={it.name}>
                <button
                  type="button"
                  className="btn btn-outline min-h-20 w-full justify-between gap-3"
                  onClick={() => {
                    setAdding(false);
                    setOpen(it.name);
                  }}
                >
                  <span className="flex min-w-0 flex-1 flex-col items-start text-left leading-tight">
                    <span className="break-words text-xl">
                      <Item name={it.name} />
                    </span>
                    <span className="text-base font-normal text-muted">
                      {it.price == null
                        ? m(lang, "noPrice")
                        : `${rupees(it.price)}${it.unit ? ` / ${it.unit}` : ""}`}
                      {it.fields.length > 0 &&
                        ` · ${it.fields.length} ${m(lang, "detailsWord")}`}
                    </span>
                  </span>
                  <IconChevron className="shrink-0" />
                </button>
              </li>
            ),
          )}
          {adding && (
            <Editor
              vendorId={vendorId}
              original={null}
              taken={names}
              onDone={() => setAdding(false)}
            />
          )}
        </ul>
        {!adding && (
          <button
            type="button"
            className="btn btn-solid btn-lg"
            onClick={() => {
              setOpen(null);
              setAdding(true);
            }}
          >
            <IconPlus />
            <LM k="addItem" className="items-center" inverse />
          </button>
        )}
      </section>
    </main>
  );
}
