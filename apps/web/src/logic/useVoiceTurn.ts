"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getHealth } from "@/api/health";
import type { HealthData, Lang, ParsedResult, Screen } from "@/api/types";
import { say } from "@/i18n";
import { speak, speechLang } from "@/voice/speak";
import { type HoldResult, useHoldToTalk } from "@/voice/useHoldToTalk";
import { vibrateError, vibrateOk } from "@/voice/vibrate";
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

  const setPending = useCallback((p: Pending | null) => {
    pendingRef.current = p;
    setPendingState(p);
  }, []);

  const show = useCallback(
    (o: Outcome, heard: string, queue = false) => {
      const reply = say(lang, o.msgs);
      speak(say(speechLang(lang), o.msgs), speechLang(lang), queue);
      if (o.ok === true) vibrateOk();
      if (o.ok === false) vibrateError();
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
    async (text: string) => {
      setPhase("parsing");
      setView((v) => ({ ...v, heard: text }));
      const o = await runTurn({
        text,
        lang,
        screen,
        pending: pendingRef.current,
      });
      show(o, text);
    },
    [lang, screen, show],
  );

  const onHold = useCallback(
    async (r: HoldResult) => {
      if (r.type === "text") return submitText(r.text);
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
      setPhase("error");
      setView((v) => ({ ...v, note: r.error as "denied" | "unsupported" }));
    },
    [lang, screen, show, submitText],
  );

  const hold = useHoldToTalk(lang, onHold);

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
    submitText,
    choose,
    dismiss,
    undoCard,
    retryQueue,
  };
}
