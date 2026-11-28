"use client";

/**
 * State for the UI (returned by useVoiceTurn):
 * - `phase`: idle | listening | parsing | asking | saved | error.
 * - `view`: the last turn (`heard` = transcript actually parsed, i.e. the
 *   alternative the server chose; `reply`, `parsed`, `source`, `entryId`,
 *   `rows`, `bills`, `serverDown`, `note` for denied/unsupported mic).
 * - `interim`: live words while the mic is held ("" otherwise). Online
 *   (SpeechRecognition) only; a recording offline has none.
 * - `level`: mic level 0..1 for a meter, about 10 updates a second. Only while
 *   recording offline (MediaRecorder); 0 otherwise.
 * - `noisy`: true once the background noise stayed high during an offline
 *   recording; after release the app also says "Too noisy, come closer".
 * - `earcons`: the Settings value (default true). Toggle with
 *   `setEarcons(on)` from "@/db/settings".
 * - `hold.start` / `hold.stop`: mic press and release (also cuts any reply
 *   being spoken). `hold.listening` as before.
 * - `submitText(text)`: the `?type=1` box; same turn as speech.
 * Side effects owned here: vibration and earcons per outcome, Screen Wake Lock
 * while visible, storage.persist() on the first save.
 */

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getHealth } from "@/api/health";
import type {
  Alternative,
  HealthData,
  Lang,
  ParsedResult,
  Screen,
} from "@/api/types";
import { db } from "@/db/db";
import { requestPersist } from "@/db/persist";
import { customersOf, getSettings } from "@/db/queries";
import { say } from "@/i18n";
import { earcon } from "@/voice/earcons";
import { NOISY_TEXT } from "@/voice/meter";
import { biasPhrases } from "@/voice/phrases";
import { speak, speechLang } from "@/voice/speak";
import { type HoldResult, useHoldToTalk } from "@/voice/useHoldToTalk";
import { useWakeLock } from "@/voice/useWakeLock";
import { vibrateError, vibrateOk, vibrateQuestion } from "@/voice/vibrate";
import type { ListRow } from "./answer";
import { type Outcome, type Pending, runTurn, undoEntry } from "./apply";
import type { Bill } from "./bills";
import { enqueue, processQueue } from "./queue";

export type Phase =
  | "idle"
  | "listening"
  | "parsing"
  | "asking"
  | "saved"
  | "error";

export interface TurnView {
  heard: string;
  reply: string;
  parsed: ParsedResult | null;
  source: "ai" | "rules" | null;
  entryId: string | null;
  rows: ListRow[] | null;
  bills: Bill[] | null;
  serverDown: boolean;
  note: "denied" | "unsupported" | null;
}

const EMPTY: TurnView = {
  heard: "",
  reply: "",
  parsed: null,
  source: null,
  entryId: null,
  rows: null,
  bills: null,
  serverDown: false,
  note: null,
};

/** The voice turn for one screen: hold-to-talk or typed text in, reply out. */
export function useVoiceTurn(lang: Lang, screen: Screen) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [view, setView] = useState<TurnView>(EMPTY);
  const [pending, setPendingState] = useState<Pending | null>(null);
  const [health, setHealth] = useState<HealthData | null | "down">(null);
  const pendingRef = useRef<Pending | null>(null);
  useWakeLock();

  const settings = useLiveQuery(() => getSettings(), []);
  const earcons = settings?.earcons !== false;
  const earconsRef = useRef(earcons);
  earconsRef.current = earcons;
  const vendorId = settings?.activeVendorId;
  const vocab = useLiveQuery(async () => {
    if (!vendorId) return null;
    const [vendor, customers] = await Promise.all([
      db.vendors.get(vendorId),
      customersOf(vendorId),
    ]);
    return {
      names: customers.flatMap((c) => [c.name, ...c.aliases]),
      items: Object.keys(vendor?.prices ?? {}),
    };
  }, [vendorId]);
  const bias = useMemo(
    () => (vocab ? biasPhrases(vocab.names, vocab.items, lang) : []),
    [vocab, lang],
  );

  const setPending = useCallback((p: Pending | null) => {
    pendingRef.current = p;
    setPendingState(p);
  }, []);

  const show = useCallback(
    (o: Outcome, heard: string, queue = false) => {
      const reply = say(lang, o.msgs);
      speak(say(speechLang(lang), o.msgs), speechLang(lang), queue);
      if (o.ok === true) {
        vibrateOk();
        if (earconsRef.current) earcon("saved");
        requestPersist();
      } else if (o.ok === false) {
        vibrateError();
        if (earconsRef.current) earcon("error");
      } else if (o.pending) vibrateQuestion();
      setPending(o.pending);
      setView((v) => ({
        ...EMPTY,
        heard,
        reply,
        parsed: o.parsed ?? null,
        source: o.source ?? null,
        // A question about the open entry keeps its card on screen.
        entryId: o.entryId ?? (o.pending?.kind === "field" ? v.entryId : null),
        rows: o.rows ?? null,
        bills: o.bills ?? null,
        serverDown: !!o.serverDown,
      }));
      setPhase(o.pending ? "asking" : o.ok === false ? "error" : "saved");
    },
    [lang, setPending],
  );

  const submitText = useCallback(
    async (text: string, alternatives?: Alternative[]) => {
      setPhase("parsing");
      setView((v) => ({ ...v, heard: text }));
      const o = await runTurn({
        text,
        alternatives,
        lang,
        screen,
        pending: pendingRef.current,
      });
      show(o, o.heard ?? text);
    },
    [lang, screen, show],
  );

  const onHold = useCallback(
    async (r: HoldResult) => {
      if (r.type === "text") return submitText(r.text, r.alternatives);
      if (r.type === "short")
        return show(
          {
            msgs: [{ k: "didnt_catch" }],
            ok: false,
            pending: pendingRef.current,
          },
          "",
        );
      if (r.type === "audio") {
        await enqueue(r.blob, r.mimeType, lang, screen);
        setPhase("idle");
        if (r.noisy) {
          const sl = speechLang(lang) === "ta" ? "ta" : "en";
          speak(NOISY_TEXT[sl] ?? "", sl);
        }
        return;
      }
      if (r.error === "network") {
        show(
          {
            msgs: [{ k: "didnt_catch" }],
            ok: false,
            pending: pendingRef.current,
          },
          "",
        );
        return;
      }
      vibrateError();
      if (earconsRef.current) earcon("error");
      setPhase("error");
      setView((v) => ({ ...v, note: r.error as "denied" | "unsupported" }));
    },
    [lang, screen, show, submitText],
  );

  const hold = useHoldToTalk(lang, onHold, { bias, earcons });

  useEffect(() => {
    if (hold.listening) setPhase("listening");
  }, [hold.listening]);

  /** Tap on a choice sheet button: same as saying the option. */
  const choose = useCallback(
    async (index: number) => {
      const parsed: ParsedResult = {
        intent: "choice",
        customer: null,
        item: null,
        quantity: null,
        unit: null,
        amount: null,
        paid: false,
        date: null,
        due_date: null,
        notes: null,
        extra: {},
        choice_index: index,
        filter: null,
        confidence: 1,
      };
      const o = await runTurn({
        parsed,
        lang,
        screen,
        pending: pendingRef.current,
      });
      show(o, "");
    },
    [lang, screen, show],
  );

  /** ✓ on the card. */
  const dismiss = useCallback(() => {
    setView((v) => ({ ...v, entryId: null }));
    setPending(null);
    setPhase("idle");
  }, [setPending]);

  /** ✗ on the card. */
  const undoCard = useCallback(async () => {
    if (!view.entryId) return;
    const o = await undoEntry(view.entryId);
    show(o, "");
  }, [show, view.entryId]);

  // Health on open (also wakes the API), queue on open and on reconnect.
  useEffect(() => {
    let alive = true;
    getHealth()
      .then((h) => alive && setHealth(h))
      .catch(() => alive && setHealth("down"));
    const flush = () => {
      processQueue((o, t) => show(o, t, true));
    };
    flush();
    window.addEventListener("online", flush);
    return () => {
      alive = false;
      window.removeEventListener("online", flush);
    };
  }, [show]);

  const retryQueue = useCallback(() => {
    processQueue((o, t) => show(o, t, true));
  }, [show]);

  return {
    phase,
    view,
    pending,
    health,
    hold,
    interim: hold.interim,
    level: hold.level,
    noisy: hold.noisy,
    earcons,
    submitText,
    choose,
    dismiss,
    undoCard,
    retryQueue,
  };
}
