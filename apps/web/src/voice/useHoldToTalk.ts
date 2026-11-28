"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/api/types";
import { FALLBACK_LOCALE, locale } from "./locale";

// Minimal Web Speech API typings (not in lib.dom).
interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface RecognitionErrorEvent {
  error: string;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type HoldResult =
  | { type: "text"; text: string }
  | { type: "audio"; blob: Blob; mimeType: string }
  | { type: "short" }
  | { type: "error"; error: "denied" | "unsupported" | "network" };

const MIN_MS = 1000;

/**
 * Hold-to-talk: speech recognition while online, MediaRecorder while offline.
 * Listens only between start() and stop(); stops on page hide.
 */
export function useHoldToTalk(lang: Lang, onResult: (r: HoldResult) => void) {
  const [listening, setListening] = useState(false);
  const session = useRef(0);
  const pressedAt = useRef(0);
  const rec = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const useFallback = useRef(false);
  const networkDown = useRef(false);
  const cb = useRef(onResult);
  cb.current = onResult;

  const cleanupStream = useCallback(() => {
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

  const start = useCallback(async () => {
    abort();
    const id = ++session.current;
    pressedAt.current = Date.now();
    setListening(true);
    const offline = !navigator.onLine || networkDown.current;

    if (offline) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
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
        mr.ondataavailable = (e) => chunks.push(e.data);
        mr.onstop = () => {
          cleanupStream();
          if (id !== session.current) return;
          setListening(false);
          cb.current({
            type: "audio",
            blob: new Blob(chunks, { type: "audio/webm" }),
            mimeType: "audio/webm",
          });
        };
        recorder.current = mr;
        mr.start();
      } catch {
        if (id !== session.current) return;
        setListening(false);
        cb.current({ type: "error", error: "denied" });
      }
      return;
    }

    const Ctor = recognitionCtor();
    if (!Ctor) {
      setListening(false);
      cb.current({ type: "error", error: "unsupported" });
      return;
    }
    const r = new Ctor();
    r.lang = useFallback.current ? FALLBACK_LOCALE : locale(lang);
    r.interimResults = false;
    r.continuous = true;
    r.maxAlternatives = 1;
    let text = "";
    let failed = false;
    r.onresult = (e) => {
      text = Array.from(e.results)
        .map((res) => res[0]?.transcript ?? "")
        .join(" ")
        .trim();
    };
    r.onerror = (e) => {
      if (id !== session.current) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        failed = true;
        cb.current({ type: "error", error: "denied" });
      } else if (e.error === "network") {
        failed = true;
        networkDown.current = true;
        cb.current({ type: "error", error: "network" });
      } else if (e.error === "language-not-supported") {
        useFallback.current = true;
      }
    };
    r.onend = () => {
      if (id !== session.current) return;
      rec.current = null;
      setListening(false);
      if (!failed) cb.current({ type: "text", text });
    };
    rec.current = r;
    try {
      r.start();
    } catch {
      setListening(false);
      cb.current({ type: "error", error: "unsupported" });
    }
  }, [abort, cleanupStream, lang]);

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

  return { listening, start, stop };
}
