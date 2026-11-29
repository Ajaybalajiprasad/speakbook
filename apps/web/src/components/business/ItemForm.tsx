"use client";

import { useState } from "react";
import type { BusinessItem } from "@/api/types";
import { m } from "@/i18n/more";
import { useApp } from "../AppProvider";
import { Dictate } from "../Dictate";
import { IconDown, IconUp } from "../icons";
import { LM } from "../ui";

export const INPUT =
  "min-h-14 w-full min-w-0 rounded-2xl border border-line bg-bg px-4 text-lg focus:border-action";

const UNITS = ["L", "kg", "pc"] as const;
type UnitMode = (typeof UNITS)[number] | "none" | "other";

export interface FieldDraft {
  name: string;
  aliases: string;
  required: boolean;
}

export interface ItemDraft {
  name: string;
  price: string;
  unit: UnitMode;
  unitOther: string;
  aliases: string;
  fields: FieldDraft[];
}

export const emptyDraft = (): ItemDraft => ({
  name: "",
  price: "",
  unit: "none",
  unitOther: "",
  aliases: "",
  fields: [],
});

const key = (f: string) => f.trim().toLowerCase().replace(/\s+/g, "_");
const split = (s: string) =>
  s
    .split(/[,،、]/)
    .map((x) => x.trim())
    .filter(Boolean);

export function toDraft(it: BusinessItem): ItemDraft {
  const unit: UnitMode = !it.unit
    ? "none"
    : (UNITS as readonly string[]).includes(it.unit)
      ? (it.unit as UnitMode)
      : "other";
  return {
    name: it.name,
    price: it.price == null ? "" : String(it.price),
    unit,
    unitOther: unit === "other" ? (it.unit ?? "") : "",
    aliases: it.aliases.join(", "),
    fields: it.fields.map((f) => ({
      name: f,
      required: (it.required_fields ?? it.fields).includes(f),
      aliases: Object.entries(it.field_aliases)
        .filter(([, v]) => v === f)
        .map(([k]) => k)
        .join(", "),
    })),
  };
}

export function fromDraft(d: ItemDraft) {
  const fields = d.fields.filter((f) => key(f.name));
  const field_aliases: Record<string, string> = {};
  for (const f of fields)
    for (const a of split(f.aliases)) field_aliases[a] = key(f.name);
  const price = d.price.trim() === "" ? null : Number(d.price);
  return {
    name: d.name.trim(),
    aliases: split(d.aliases),
    price: price != null && Number.isFinite(price) ? price : null,
    unit:
      d.unit === "none"
        ? null
        : d.unit === "other"
          ? d.unitOther.trim() || null
          : d.unit,
    fields: fields.map((f) => f.name),
    required_fields: fields.filter((f) => f.required).map((f) => key(f.name)),
    field_aliases,
  };
}

const UNIT_WORDS: [RegExp, UnitMode][] = [
  [/^(l|ltr|litre|liter|litres|liters|லிட்டர்|லிட்டருக்கு|லீட்டர்)$/i, "L"],
  [/^(kg|kgs|kilo|kilos|கிலோ|கிலோவுக்கு)$/i, "kg"],
  [/^(pc|pcs|piece|pieces|பீஸ்|ஒன்னுக்கு|ஒன்றுக்கு)$/i, "pc"],
];
const RUPEE = /^(₹|rs\.?|rupees?|ரூபாய்|ரூபா|ரூ)$/i;

export function fromSpeech(text: string, d: ItemDraft): ItemDraft {
  const name: string[] = [];
  let { price, unit } = d;
  for (const w of text.replace(/₹/g, " ₹ ").split(/\s+/).filter(Boolean)) {
    const n = w.replace(/[,₹]/g, "");
    const u = UNIT_WORDS.find(([re]) => re.test(w))?.[1];
    if (/^\d+$/.test(n)) price = n;
    else if (u) unit = u;
    else if (!RUPEE.test(w)) name.push(w);
  }
  return { ...d, name: name.join(" ") || d.name, price, unit };
}

function Plus() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export const IconPlus = Plus;

function Cross() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function ItemForm({
  draft,
  onChange,
  error,
}: {
  draft: ItemDraft;
  onChange: (d: ItemDraft) => void;
  error?: string | null;
}) {
  const { lang, t } = useApp();
  const [asking, setAsking] = useState<number | null>(null);
  const set = (p: Partial<ItemDraft>) => onChange({ ...draft, ...p });
  const setField = (i: number, p: Partial<FieldDraft>) =>
    set({ fields: draft.fields.map((f, j) => (j === i ? { ...f, ...p } : f)) });
  const move = (i: number, to: number) => {
    const fields = [...draft.fields];
    [fields[i], fields[to]] = [fields[to], fields[i]];
    set({ fields });
    setAsking(null);
  };
  const unitChips: { v: UnitMode; text: string }[] = [
    ...UNITS.map((u) => ({ v: u, text: u })),
    { v: "none", text: m(lang, "unitNone") },
    { v: "other", text: m(lang, "unitOther") },
  ];

  return (
    <div className="flex flex-col gap-5">
      <label className="flex flex-col gap-1.5 text-[15px] font-bold">
        <LM k="itemName" />
        <span className="relative">
          <input
            className={`${INPUT} pr-16`}
            value={draft.name}
            autoComplete="off"
            onChange={(e) => set({ name: e.target.value })}
          />
          <Dictate lang={lang} onText={(s) => onChange(fromSpeech(s, draft))} />
        </span>
        {error && (
          <span role="alert" className="text-base font-bold text-owed">
            {error}
          </span>
        )}
      </label>

      <label className="flex flex-col gap-1.5 text-[15px] font-bold">
        <LM k="priceRs" />
        <input
          className={INPUT}
          value={draft.price}
          inputMode="numeric"
          autoComplete="off"
          onChange={(e) => set({ price: e.target.value.replace(/\D/g, "") })}
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-[15px] font-bold">
          <LM k="unitLabel" />
        </legend>
        <div className="flex flex-wrap gap-2">
          {unitChips.map((c) => (
            <button
              key={c.v}
              type="button"
              aria-pressed={draft.unit === c.v}
              className={`btn min-w-16 ${draft.unit === c.v ? "btn-on" : "btn-outline"}`}
              onClick={() => set({ unit: c.v })}
            >
              {c.text}
            </button>
          ))}
        </div>
        {draft.unit === "other" && (
          <input
            className={INPUT}
            value={draft.unitOther}
            placeholder="muzham, dozen"
            aria-label={m(lang, "unitLabel")}
            autoComplete="off"
            onChange={(e) => set({ unitOther: e.target.value })}
          />
        )}
      </fieldset>

      <label className="flex flex-col gap-1.5 text-[15px] font-bold">
        <LM k="otherNames" />
        <input
          className={INPUT}
          value={draft.aliases}
          autoComplete="off"
          onChange={(e) => set({ aliases: e.target.value })}
        />
      </label>

      <section className="flex flex-col gap-3">
        <h3 className="text-[16px] font-extrabold">
          <LM k="fieldsTitle" />
        </h3>
        <p className="text-base text-muted">{m(lang, "fieldsHint")}</p>
        <ol className="flex flex-col gap-3">
          {draft.fields.map((f, i) => {
            const k = key(f.name);
            const native = t.fields[k];
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are reordered by position and edited in place
              <li key={i} className="rounded-2xl bg-surface p-3">
                <div className="flex items-center gap-2">
                  <span className="w-7 shrink-0 text-center text-xl font-extrabold tabular-nums">
                    {i + 1}
                  </span>
                  <input
                    className={INPUT}
                    value={f.name}
                    aria-label={`${m(lang, "fieldName")} ${i + 1}`}
                    placeholder={m(lang, "fieldName")}
                    autoComplete="off"
                    onChange={(e) => setField(i, { name: e.target.value })}
                  />
                </div>
                {native && native.toLowerCase() !== f.name.toLowerCase() && (
                  <p className="ml-9 mt-1 text-base text-muted">{native}</p>
                )}
                <input
                  className={`${INPUT} mt-2`}
                  value={f.aliases}
                  aria-label={`${m(lang, "otherNames")} ${i + 1}`}
                  placeholder={m(lang, "otherNames")}
                  autoComplete="off"
                  onChange={(e) => setField(i, { aliases: e.target.value })}
                />
                <label className="mt-2 flex min-h-12 items-center gap-3 text-lg font-bold">
                  <input
                    type="checkbox"
                    className="h-6 w-6 accent-ink"
                    checked={f.required}
                    onChange={(e) =>
                      setField(i, { required: e.target.checked })
                    }
                  />
                  <LM k="requiredField" />
                </label>
                {asking === i ? (
                  <div className="mt-2 flex flex-col gap-2">
                    <p className="text-lg font-bold">
                      <LM k="removeAsk" />
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        className="btn btn-solid"
                        style={{
                          background: "var(--owed)",
                          borderColor: "var(--owed)",
                        }}
                        onClick={() => {
                          set({
                            fields: draft.fields.filter((_, j) => j !== i),
                          });
                          setAsking(null);
                        }}
                      >
                        <LM
                          k="removeLabel"
                          className="items-center"
                          small
                          inverse
                        />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setAsking(null)}
                      >
                        <LM k="keepIt" className="items-center" small />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      className="btn btn-outline"
                      aria-label={m(lang, "moveUp")}
                      disabled={i === 0}
                      onClick={() => move(i, i - 1)}
                    >
                      <IconUp />
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      aria-label={m(lang, "moveDown")}
                      disabled={i === draft.fields.length - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      <IconDown />
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      aria-label={m(lang, "removeLabel")}
                      onClick={() => setAsking(i)}
                    >
                      <Cross />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() =>
            set({
              fields: [
                ...draft.fields,
                { name: "", aliases: "", required: true },
              ],
            })
          }
        >
          <Plus />
          <LM k="addField" className="items-center" small />
        </button>
      </section>
    </div>
  );
}
