"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getHealth } from "@/api/health";
import type { Alternative, Lang } from "@/api/types";
import { earcon } from "./earcons";
import { FALLBACK_LOCALE, locale } from "./locale";
import { startMeter } from "./meter";
import type { Bias } from "./phrases";
import { markServiceDown, speechService } from "./service";
import { stopSpeaking } from "./speak";

// Minimal Web Speech API typings (not in lib.dom).
interface RecognitionAlt {
  transcript: string;
  confidence: number;
}
interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<RecognitionAlt> & { isFinal: boolean }>;
}
interface RecognitionErrorEvent {
  error: string;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  /** Desktop Chrome 139+ only. */
  processLocally?: boolean;
  /** Desktop Chrome 142+ only. */
  phrases?: unknown[];
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type Availability =
  | "unavailable"
  | "downloadable"
  | "downloading"
  | "available";
type RecognitionCtor = (new () => Recognition) & {
  available?: (o: {
    langs: string[];
    processLocally: boolean;
  }) => Promise<Availability>;
};
type PhraseCtor = new (phrase: string, boost?: number) => unknown;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function phraseCtor(): PhraseCtor | null {
  if (typeof window === "undefined") return null;
  return (
    (window as unknown as { SpeechRecognitionPhrase?: PhraseCtor })
      .SpeechRecognitionPhrase ?? null
  );
}

/** Per-locale on-device availability (desktop only); filled ahead of the press. */
const onDevice = new Map<string, boolean>();
/** Set when the service rejects `phrases`; biasing is then skipped. */
let phrasesBroken = false;

const isAndroid = () =>
  typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);

export type HoldResult =
  | { type: "text"; text: string; alternatives: Alternative[] }
  | {
      type: "audio";
      blob: Blob;
      mimeType: string;
      noisy: boolean;
      /** true: online without a speech service, send to /transcribe now; false: queue. */
      live: boolean;
    }
  | { type: "short" }
  | {
      type: "error";
      error: "denied" | "unsupported" | "network" | "no_service";
      /** no_service: true only for the press that found out. */
      first?: boolean;
    };

const MIN_MS = 1000;
/** How long a `network` error waits for /health to tell offline from no service. */
const PROBE_MS = 4000;

/** True when the API answers within PROBE_MS: the internet works. */
function serverUp(): Promise<boolean> {
  return Promise.race([
    getHealth().then(
      () => true,
      () => false,
    ),
    new Promise<boolean>((r) => setTimeout(() => r(false), PROBE_MS)),
  ]);
}
const MAX_ALTERNATIVES = 5;

/**
 * Joins the per-segment alternatives into whole-utterance alternatives
 * (alternative k = segment k-th choice, falling back to the top one), best first.
 */
function alternativesOf(e: RecognitionResultEvent): Alternative[] {
  const segs = Array.from(e.results).filter((r) => r.length > 0);
  const n = Math.max(0, ...segs.map((s) => s.length));
  const out: Alternative[] = [];
  const seen = new Set<string>();
  for (let k = 0; k < n; k++) {
    const picks = segs.map((s) => s[k] ?? s[0]);
    const text = picks
      .map((p) => p.transcript.trim())
      .join(" ")
      .trim();
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    const conf =
      picks.reduce((a, p) => a + (Number(p.confidence) || 0), 0) / picks.length;
    out.push({ text, confidence: Math.min(1, Math.max(0, conf)) });
  }
  return out;
}

export interface HoldOptions {
  /** Desktop biasing phrases (active vendor's names, items, number words). */
  bias?: Bias[];
  /** Mic start/stop ticks. */
  earcons?: boolean;
  /** The server can transcribe audio (/health ai). Used when the speech service is down. */
  ai?: boolean;
}

/**
 * Hold-to-talk: speech recognition while online, MediaRecorder while offline or
 * when the browser has no speech service (then `live` audio goes to /transcribe).
 * Listens only between start() and stop(); stops on page hide.
 */
export function useHoldToTalk(
  lang: Lang,
  onResult: (r: HoldResult) => void,
  opts: HoldOptions = {},
) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [level, setLevel] = useState(0);
  const [noisy, setNoisy] = useState(false);
  const session = useRef(0);
  const pressedAt = useRef(0);
  const rec = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const stopMeter = useRef<(() => void) | null>(null);
  const useFallback = useRef(false);
  const networkDown = useRef(false);
  const cb = useRef(onResult);
  cb.current = onResult;
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const tick = useCallback((kind: "start" | "stop", recognizer: boolean) => {
    // Android's recognizer already beeps on start/stop.
    if (optsRef.current.earcons === false || (recognizer && isAndroid()))
      return;
    earcon(kind);
  }, []);

  const cleanupStream = useCallback(() => {
    stopMeter.current?.();
    stopMeter.current = null;
    for (const t of stream.current?.getTracks() ?? []) t.stop();
    stream.current = null;
  }, []);

  const abort = useCallback(() => {
    session.current++;
    rec.current?.abort();
    rec.current = null;
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
    cleanupStream();
    setListening(false);
    setInterim("");
  }, [cleanupStream]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") abort();
    };
    const onOnline = () => {
      networkDown.current = false;
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", onOnline);
      abort();
    };
  }, [abort]);

  // Desktop: learn ahead of the press whether this language runs on-device.
  useEffect(() => {
    const Ctor = recognitionCtor();
    const loc = locale(lang);
    if (!Ctor?.available || onDevice.has(loc)) return;
    Ctor.available({ langs: [loc], processLocally: true })
      .then((a) => onDevice.set(loc, a === "available"))
      .catch(() => onDevice.set(loc, false));
  }, [lang]);

  const start = useCallback(async () => {
    abort();
    stopSpeaking();
    const id = ++session.current;
    pressedAt.current = Date.now();
    setListening(true);
    setNoisy(false);
    const offline = !navigator.onLine || networkDown.current;
    const noService = speechService().down;
    if (!offline && noService && !optsRef.current.ai) {
      pressedAt.current = 0;
      setListening(false);
      cb.current({ type: "error", error: "no_service" });
      return;
    }

    if (offline || noService) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: { noiseSuppression: true, echoCancellation: true },
        });
        if (id !== session.current) {
          for (const t of s.getTracks()) t.stop();
          return;
        }
        stream.current = s;
        const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm";
        const mr = new MediaRecorder(s, { mimeType });
        const chunks: Blob[] = [];
        let wasNoisy = false;
        stopMeter.current = startMeter(s, setLevel, () => {
          wasNoisy = true;
          setNoisy(true);
        });
        mr.ondataavailable = (e) => chunks.push(e.data);
        mr.onstop = () => {
          cleanupStream();
          if (id !== session.current) return;
          setListening(false);
          tick("stop", false);
          cb.current({
            type: "audio",
            blob: new Blob(chunks, { type: "audio/webm" }),
            mimeType: "audio/webm",
            noisy: wasNoisy,
            live: !offline,
          });
        };
        recorder.current = mr;
        mr.start();
        tick("start", false);
      } catch {
        if (id !== session.current) return;
        setListening(false);
        cb.current({ type: "error", error: "denied" });
      }
      return;
    }

    const Ctor = recognitionCtor();
    if (!Ctor) {
      // Not reached in practice: service.ts marks a missing recognizer as down.
      markServiceDown();
      pressedAt.current = 0;
      setListening(false);
      cb.current({ type: "error", error: "no_service", first: true });
      return;
    }
    const r = new Ctor();
    const loc = useFallback.current ? FALLBACK_LOCALE : locale(lang);
    r.lang = loc;
    r.interimResults = true;
    r.continuous = true;
    r.maxAlternatives = MAX_ALTERNATIVES;
    const local = "processLocally" in r && onDevice.get(loc) === true;
    if (local) r.processLocally = true;
    const Phrase = phraseCtor();
    const bias = optsRef.current.bias ?? [];
    // Biasing is documented with on-device recognition; skip it on the cloud service.
    if (local && Phrase && "phrases" in r && bias.length && !phrasesBroken) {
      try {
        r.phrases = bias.map((b) => new Phrase(b.text, b.boost));
      } catch {
        phrasesBroken = true;
      }
    }
    let alts: Alternative[] = [];
    let failed = false;
    r.onresult = (e) => {
      if (id !== session.current) return;
      alts = alternativesOf(e);
      setInterim(
        Array.from(e.results)
          .map((res) => res[0]?.transcript ?? "")
          .join(" ")
          .trim(),
      );
    };
    r.onerror = (e) => {
      if (id !== session.current) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        if (local) {
          onDevice.set(loc, false);
          return;
        }
        failed = true;
        cb.current({ type: "error", error: "denied" });
      } else if (e.error === "network") {
        failed = true;
        // Offline, or online with no speech service (Chromium builds, some
        // de-Googled browsers): the server answering tells them apart.
        const report = (up: boolean) => {
          if (up) markServiceDown();
          else networkDown.current = true;
          if (id !== session.current) return;
          cb.current(
            up
              ? { type: "error", error: "no_service", first: true }
              : { type: "error", error: "network" },
          );
        };
        if (!navigator.onLine) report(false);
        else serverUp().then(report);
      } else if (e.error === "phrases-not-supported") {
        phrasesBroken = true;
      } else if (e.error === "language-not-supported") {
        if (local) onDevice.set(loc, false);
        else useFallback.current = true;
      }
    };
    r.onend = () => {
      if (id !== session.current) return;
      // Ended on its own (pause on Android, error) while still held: the
      // release that follows must not report "short" on top of this result.
      pressedAt.current = 0;
      rec.current = null;
      setListening(false);
      setInterim("");
      tick("stop", true);
      if (!failed)
        cb.current({
          type: "text",
          text: alts[0]?.text ?? "",
          alternatives: alts,
        });
    };
    rec.current = r;
    try {
      r.start();
      tick("start", true);
    } catch {
      setListening(false);
      cb.current({ type: "error", error: "unsupported" });
    }
  }, [abort, cleanupStream, lang, tick]);

  const stop = useCallback(() => {
    if (pressedAt.current === 0) return;
    const held = Date.now() - pressedAt.current;
    pressedAt.current = 0;
    if (held < MIN_MS) {
      abort();
      cb.current({ type: "short" });
    } else if (rec.current) rec.current.stop();
    else if (recorder.current?.state === "recording") recorder.current.stop();
    else {
      // Released before the recorder was ready: nothing usable was captured.
      abort();
      cb.current({ type: "short" });
    }
  }, [abort]);

  return { listening, interim, level, noisy, start, stop, abort };
}
