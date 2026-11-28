"use client";

/**
 * Whether the browser's speech-to-text service works in this tab session.
 * Down when SpeechRecognition is missing (Firefox) or when it fails with
 * `network` while the server answers (Chromium without Google's service).
 * Kept in sessionStorage so a reload does not fail once more.
 */

const KEY = "sb.nospeech";

interface State {
  /** The recognizer cannot be used this session. */
  down: boolean;
  /** No recognizer and no server transcription: the UI shows the typed box. */
  typedFallback: boolean;
}

let state: State = { down: false, typedFallback: false };
let started = false;
const listeners = new Set<() => void>();

function init() {
  if (started || typeof window === "undefined") return;
  started = true;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  let stored = false;
  try {
    stored = sessionStorage.getItem(KEY) === "1";
  } catch {
    /* storage blocked */
  }
  const missing = !w.SpeechRecognition && !w.webkitSpeechRecognition;
  state = { ...state, down: stored || missing };
}

function set(next: Partial<State>) {
  init();
  const s = { ...state, ...next };
  if (s.down === state.down && s.typedFallback === state.typedFallback) return;
  state = s;
  for (const l of listeners) l();
}

export function speechService(): State {
  init();
  return state;
}

export function markServiceDown() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    /* storage blocked: this page load only */
  }
  set({ down: true });
}

export function setTypedFallback(on: boolean) {
  set({ typedFallback: on });
}

export function subscribeService(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const SERVER: State = { down: false, typedFallback: false };
export const serverServiceSnapshot = () => SERVER;
