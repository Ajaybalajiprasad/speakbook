"use client";

import { useLiveQuery } from "dexie-react-hooks";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ApiError } from "@/api/client";
import { getHealth } from "@/api/health";
import { transcribe } from "@/api/transcribe";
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
import { noisyText } from "@/i18n/more";
import { earcon } from "@/voice/earcons";
import { biasPhrases } from "@/voice/phrases";
import {
  serverServiceSnapshot,
  setTypedFallback,
  speechService,
  subscribeService,
} from "@/voice/service";
import { speak, speechLang } from "@/voice/speak";
import { type HoldResult, useHoldToTalk } from "@/voice/useHoldToTalk";
import { useWakeLock } from "@/voice/useWakeLock";
import { vibrateError, vibrateOk, vibrateQuestion } from "@/voice/vibrate";
import type { ListRow } from "./answer";
import {
  awaitingFor,
  type Outcome,
  type Pending,
  requestContext,
  runTurn,
  undoEntry,
} from "./apply";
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
  note: "denied" | "unsupported" | "no_service" | "recording_mode" | null;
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

const AUTO_MAX_MS = 6000;
const AUTO_QUIET_MS = 1500;

export function useVoiceTurn(lang: Lang, screen: Screen) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [view, setView] = useState<TurnView>(EMPTY);
  const [pending, setPendingState] = useState<Pending | null>(null);
  const [health, setHealth] = useState<HealthData | null | "down">(null);
  const pendingRef = useRef<Pending | null>(null);
  const auto = useRef(false);
  const autoTimers = useRef<number[]>([]);
  const holdRef = useRef<ReturnType<typeof useHoldToTalk> | null>(null);
  const clearAuto = useCallback(() => {
    for (const t of autoTimers.current) clearTimeout(t);
    autoTimers.current = [];
  }, []);
  useWakeLock();
  const service = useSyncExternalStore(
    subscribeService,
    speechService,
    serverServiceSnapshot,
  );
  const ai = health !== null && health !== "down" && health.ai;

  useEffect(() => {
    if (health === null) return;
    setTypedFallback(service.down && !ai);
  }, [service.down, ai, health]);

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
      items: (vendor?.items ?? []).flatMap((i) => [i.name, ...i.aliases]),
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
      const spoken = speak(
        say(speechLang(lang), o.msgs),
        speechLang(lang),
        queue,
      );

      if (o.pending && !queue)
        spoken.then((ok) => {
          const h = holdRef.current;
          if (!ok || !h || h.listening || pendingRef.current !== o.pending)
            return;
          if (document.visibilityState !== "visible") return;
          auto.current = true;
          h.start();
          clearAuto();
          autoTimers.current.push(
            window.setTimeout(() => holdRef.current?.stop(), AUTO_MAX_MS),
          );
        });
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

        entryId: o.entryId ?? (o.pending?.kind === "field" ? v.entryId : null),
        rows: o.rows ?? null,
        bills: o.bills ?? null,
        serverDown: !!o.serverDown,
      }));
      setPhase(o.pending ? "asking" : o.ok === false ? "error" : "saved");
    },
    [clearAuto, lang, setPending],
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
      const wasAuto = auto.current;
      auto.current = false;
      clearAuto();

      if (
        wasAuto &&
        pendingRef.current &&
        (r.type === "short" ||
          (r.type === "text" && !r.text.trim()) ||
          r.type === "error")
      ) {
        setPhase("asking");
        return;
      }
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
        if (r.noisy) {
          const sl = speechLang(lang);
          speak(noisyText(sl), sl);
        }
        if (r.live) {
          setPhase("parsing");
          try {
            const t = await transcribe(r.blob, {
              language: lang,
              screen,
              awaiting: awaitingFor(pendingRef.current),
              context: await requestContext(),
            });
            const o = await runTurn({
              parsed: t.result,
              source: t.source,
              text: t.transcript,
              lang,
              screen,
              pending: pendingRef.current,
            });
            return show(o, t.transcript);
          } catch (e) {
            const code = e instanceof ApiError ? e.code : "INTERNAL_ERROR";
            if (code === "AI_NOT_CONFIGURED") {
              setHealth((h) => (h && h !== "down" ? { ...h, ai: false } : h));
              setPhase("error");
              setView((v) => ({ ...v, note: "no_service" }));
              return;
            }
            if (code !== "NETWORK_ERROR")
              return show(
                {
                  msgs: [{ k: "didnt_catch" }],
                  ok: false,
                  pending: pendingRef.current,
                },
                "",
              );
          }
        }
        await enqueue(r.blob, r.mimeType, lang, screen);
        setPhase("idle");
        return;
      }
      if (r.error === "no_service") {
        if (r.first) vibrateError();
        setPhase("error");
        setView((v) => ({
          ...v,
          heard: "",
          reply: "",
          note: ai ? "recording_mode" : "no_service",
        }));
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
    [ai, clearAuto, lang, screen, show, submitText],
  );

  const hold = useHoldToTalk(lang, onHold, { bias, earcons, ai });
  holdRef.current = hold;

  const interimNow = hold.interim;
  useEffect(() => {
    if (!auto.current || !interimNow) return;
    const t = window.setTimeout(() => holdRef.current?.stop(), AUTO_QUIET_MS);
    autoTimers.current.push(t);
    return () => clearTimeout(t);
  }, [interimNow]);

  const manualStart = useCallback(() => {
    auto.current = false;
    clearAuto();
    return hold.start();
  }, [clearAuto, hold.start]);

  useEffect(() => {
    if (hold.listening) setPhase("listening");
  }, [hold.listening]);

  const choose = useCallback(
    async (index: number) => {
      if (auto.current) {
        auto.current = false;
        clearAuto();
        holdRef.current?.abort();
      }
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
        unknown_terms: [],
      };
      const o = await runTurn({
        parsed,
        lang,
        screen,
        pending: pendingRef.current,
      });
      show(o, "");
    },
    [clearAuto, lang, screen, show],
  );

  const dismiss = useCallback(() => {
    setView((v) => ({ ...v, entryId: null }));
    setPending(null);
    setPhase("idle");
  }, [setPending]);

  const undoCard = useCallback(async () => {
    if (!view.entryId) return;
    const o = await undoEntry(view.entryId);
    show(o, "");
  }, [show, view.entryId]);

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
    hold: { ...hold, start: manualStart },
    noService: service.down,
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
