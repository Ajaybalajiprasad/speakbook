"use client";

const KEY = "sb.nospeech";

interface State {
  down: boolean;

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
  } catch {}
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
  } catch {}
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
