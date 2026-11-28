"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useSearchParams } from "next/navigation";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import type { Lang } from "@/api/types";
import { todayIso } from "@/db/dates";
import { db, type Settings } from "@/db/db";
import {
  latestEntries,
  pendingCredit,
  queueOf,
  todaysSales,
} from "@/db/queries";
import { ensureSeeded } from "@/db/seed";
import { setActiveVendor, setAppLanguage } from "@/db/settings";
import { LANG_NAMES, LANGS, say, strings } from "@/i18n";
import { dismissQueueItem } from "@/logic/queue";
import { useVoiceTurn } from "@/logic/useVoiceTurn";
import { initVoices, speak, speechLang } from "@/voice/speak";

/** W1 bare Home: proves the core works. Real screens come in W2. */
export default function BareHome() {
  use(browser("Records live in IndexedDB on this phone."));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    ensureSeeded().then(() => setReady(true));
  }, []);
  const settings = useLiveQuery(() => db.settings.get("app"), []);
  const en = strings("en").labels;

  if (!ready || !settings) return <p>{en.settingUp}</p>;
  if (!settings.appLanguage)
    return (
      <main className="p-4">
        <h1>{en.chooseLanguage}</h1>
        <ul>
          {LANGS.map((l) => (
            <li key={l}>
              <button
                type="button"
                className="underline"
                onClick={() => setAppLanguage(l)}
              >
                {LANG_NAMES[l]}
              </button>
            </li>
          ))}
        </ul>
      </main>
    );
  return <Ready settings={settings} lang={settings.appLanguage} />;
}

function Ready({ settings, lang }: { settings: Settings; lang: Lang }) {
  const typed = useSearchParams().get("type") === "1";
  const t = strings(lang).labels;
  const vendorId = settings.activeVendorId;
  const today = todayIso();
  const turn = useVoiceTurn(lang, "home");
  const [text, setText] = useState("");

  const vendors = useLiveQuery(() => db.vendors.toArray(), []);
  const sales = useLiveQuery(
    () => todaysSales(vendorId, today),
    [vendorId, today],
  );
  const credit = useLiveQuery(() => pendingCredit(vendorId), [vendorId]);
  const recent = useLiveQuery(async () => {
    const rows = await latestEntries(vendorId, 5);
    const names = new Map(
      (await db.customers.bulkGet(rows.map((r) => r.customerId))).map((c) => [
        c?.id,
        c?.name,
      ]),
    );
    return rows.map((r) => ({ ...r, customer: names.get(r.customerId) ?? "" }));
  }, [vendorId]);
  const queue = useLiveQuery(() => queueOf(vendorId), [vendorId]);
  const entryId = turn.view.entryId;
  const card = useLiveQuery(async () => {
    if (!entryId) return null;
    const e = await db.entries.get(entryId);
    if (!e) return null;
    const c = await db.customers.get(e.customerId);
    return { ...e, customer: c?.name ?? "", balance: c?.balance ?? 0 };
  }, [entryId]);

  // Greeting on open; if the browser blocks speech before a tap, play on first touch.
  useEffect(() => {
    let done = false;
    const greet = () => {
      if (done) return;
      done = true;
      const sl = speechLang(lang);
      speak(say(sl, [{ k: "greeting" }]), sl);
    };
    const stopVoices = initVoices();
    const sl = speechLang(lang);
    speak(say(sl, [{ k: "greeting" }]), sl).then((ok) => {
      if (ok) done = true;
    });
    window.addEventListener("pointerdown", greet, { once: true });
    return () => {
      stopVoices();
      window.removeEventListener("pointerdown", greet);
    };
  }, [lang]);

  const p = turn.pending;

  return (
    <main className="flex flex-col gap-4 p-4">
      <section className="flex flex-wrap gap-4">
        <label>
          {t.vendor}{" "}
          <select
            className="border"
            value={vendorId}
            onChange={(e) => setActiveVendor(e.target.value)}
          >
            {vendors?.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.trade})
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.language}{" "}
          <select
            className="border"
            value={lang}
            onChange={(e) => setAppLanguage(e.target.value as Lang)}
          >
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {LANG_NAMES[l]}
              </option>
            ))}
          </select>
        </label>
        <span>
          {t.ai}:{" "}
          {turn.health === null
            ? "…"
            : turn.health === "down"
              ? t.serverDown
              : String(turn.health.ai)}
        </span>
      </section>

      <section>
        <p>
          {t.todaysSales}: ₹{sales ?? 0}
        </p>
        <p>
          {t.pendingCredit}: ₹{credit ?? 0}
        </p>
        {!!queue?.length && (
          <div>
            <p>
              {t.pending}: {queue.length}{" "}
              <button
                type="button"
                className="underline"
                onClick={turn.retryQueue}
              >
                ↻
              </button>
            </p>
            <ul>
              {queue
                .filter((q) => q.status === "say_again")
                .map((q) => (
                  <li key={q.id}>
                    {new Date(q.createdAt).toLocaleTimeString()} — {t.sayAgain}{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={() => dismissQueueItem(q.id)}
                    >
                      {t.dismiss}
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </section>

      <button
        type="button"
        className="size-40 touch-none select-none self-center rounded-full border-4"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          turn.hold.start();
        }}
        onPointerUp={turn.hold.stop}
        onPointerCancel={turn.hold.stop}
        onContextMenu={(e) => e.preventDefault()}
      >
        {turn.hold.listening ? t.listening : t.pressAndSpeak}
      </button>

      {typed && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            turn.submitText(text);
            setText("");
          }}
        >
          <input
            className="flex-1 border p-1"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.typeHere}
            aria-label={t.typeHere}
          />
          <button type="submit" className="border px-2">
            {t.send}
          </button>
        </form>
      )}

      <section aria-live="polite">
        <p>
          [{turn.phase === "parsing" ? t.parsing : turn.phase}]{" "}
          {turn.view.heard && <q>{turn.view.heard}</q>}
        </p>
        {turn.view.reply && <p className="text-xl">{turn.view.reply}</p>}
        {turn.view.serverDown && <p>{t.serverDown}</p>}
        {turn.view.note === "denied" && <p>{t.micDenied}</p>}
        {turn.view.note === "unsupported" && <p>{t.noSpeech}</p>}
        {p?.kind === "choice" && (
          <div className="flex gap-2">
            {p.options.map((o, i) => (
              <button
                key={o.id}
                type="button"
                className="border px-2"
                onClick={() => turn.choose(i)}
              >
                {o.text}
              </button>
            ))}
          </div>
        )}
      </section>

      {card && (
        <section className="border p-2">
          <p>
            {t.customer}: {card.customer}
          </p>
          <p>
            {t.item}: {card.item}
          </p>
          {card.quantity != null && (
            <p>
              {t.quantity}: {card.quantity} {card.unit ?? ""}
            </p>
          )}
          <p>
            {t.amount}: ₹{card.amount}
            {card.kind === "sale" && !card.paid ? ` (${t.credit})` : ""} ·{" "}
            {t.balance} ₹{card.balance}
          </p>
          <p>
            {t.date}: {card.date}
            {card.dueDate ? ` → ${card.dueDate}` : ""}
          </p>
          {Object.entries(card.extra).map(([k, v]) => (
            <p key={k}>
              {k}: {String(v)}
            </p>
          ))}
          <div className="flex gap-4">
            <button
              type="button"
              className="border px-3"
              aria-label="OK"
              onClick={turn.dismiss}
            >
              ✓
            </button>
            <button
              type="button"
              className="border px-3"
              aria-label="Undo"
              onClick={turn.undoCard}
            >
              ✗
            </button>
          </div>
        </section>
      )}

      {turn.view.rows && (
        <ol>
          {turn.view.rows.map((r) => (
            <li key={r.id}>
              {r.date ? `${r.date} · ` : ""}
              {r.name} · {r.what ? `${r.what} · ` : ""}₹{r.amount}
            </li>
          ))}
        </ol>
      )}

      {turn.view.bills && (
        <section>
          <p>{t.bills}</p>
          <ul>
            {turn.view.bills.map((b) => (
              <li key={b.customerId}>
                {b.name} · ₹{b.total} · {b.language} ·{" "}
                <a
                  className="underline"
                  href={b.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.openWhatsApp}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <p>{t.lastEntries}</p>
        {recent && !recent.length && <p>{t.noEntries}</p>}
        <ul>
          {recent?.map((e) => (
            <li key={e.id}>
              {e.date} · {e.customer} · {e.item}
              {e.quantity != null ? ` ${e.quantity}${e.unit ?? ""}` : ""} · ₹
              {e.amount}
            </li>
          ))}
        </ul>
      </section>

      {turn.view.parsed && (
        <pre className="overflow-x-auto text-xs">
          {turn.view.source}: {JSON.stringify(turn.view.parsed, null, 1)}
        </pre>
      )}
    </main>
  );
}
