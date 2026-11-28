import type { Lang } from "@/api/types";
import { hasTemplates } from "@/i18n";
import { FALLBACK_LOCALE, locale } from "./locale";

/** Desktop Google voices cut off at about 15 s; ~120 chars is under ~12 s. Tunable. */
export const MAX_CHUNK_CHARS = 120;
/** How long speak() waits for the first voiceschanged before speaking anyway. */
const VOICES_WAIT_MS = 1500;

let voices: SpeechSynthesisVoice[] = [];
/** Bumped by stopSpeaking(); a speak() still waiting for voices then drops out. */
let generation = 0;

function supported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function load() {
  voices = window.speechSynthesis.getVoices();
}

/** Loads voices now and again on voiceschanged. */
export function initVoices(onChange?: () => void) {
  if (!supported()) return () => {};
  const on = () => {
    load();
    onChange?.();
  };
  on();
  window.speechSynthesis.addEventListener("voiceschanged", on);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", on);
}

/** The first getVoices() is often empty; wait for voiceschanged (bounded). */
function waitVoices(): Promise<void> {
  if (!supported()) return Promise.resolve();
  if (!voices.length) load();
  if (voices.length) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.speechSynthesis.removeEventListener("voiceschanged", done);
      clearTimeout(timer);
      load();
      resolve();
    };
    const timer = setTimeout(done, VOICES_WAIT_MS);
    window.speechSynthesis.addEventListener("voiceschanged", done);
  });
}

const tag = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace("_", "-");

/** Lower is better: local Google, any Google, any local, the rest. */
function rank(v: SpeechSynthesisVoice) {
  const google = /google/i.test(v.name);
  if (v.localService && google) return 0;
  if (google) return 1;
  if (v.localService) return 2;
  return 3;
}

function best(list: SpeechSynthesisVoice[]) {
  return list.slice().sort((a, b) => rank(a) - rank(b))[0];
}

/** The best installed voice for a locale: exact tag first, then same language. */
export function voiceFor(loc: string): SpeechSynthesisVoice | undefined {
  const l = loc.toLowerCase().replace("_", "-");
  const exact = voices.filter((v) => tag(v) === l);
  if (exact.length) return best(exact);
  const same = voices.filter((v) => tag(v).startsWith(l.slice(0, 2)));
  return same.length ? best(same) : undefined;
}

/**
 * The language replies are spoken in: the transcript's language when the phone
 * has a voice and we have templates for it, else English (en-IN).
 */
export function speechLang(lang: Lang): Lang {
  if (lang === "en") return "en";
  return hasTemplates(lang) && voiceFor(locale(lang)) ? lang : "en";
}

/** Splits a reply at sentence ends, then commas, then spaces, into short chunks. */
export function chunks(text: string, max = MAX_CHUNK_CHARS): string[] {
  const out: string[] = [];
  const push = (part: string) => {
    const p = part.trim();
    if (!p) return;
    if (p.length <= max) {
      out.push(p);
      return;
    }
    const byComma = p.split(/(?<=[,،;:])\s+/);
    if (byComma.length > 1) {
      for (const c of byComma) push(c);
      return;
    }
    let line = "";
    for (const w of p.split(/\s+/)) {
      if (line && line.length + w.length + 1 > max) {
        out.push(line);
        line = w;
      } else line = line ? `${line} ${w}` : w;
    }
    if (line) out.push(line);
  };
  for (const s of text.split(/(?<=[.!?।॥])\s+/)) push(s);
  return out;
}

/** Cuts the current reply (the mic was pressed again). */
export function stopSpeaking() {
  generation++;
  if (supported()) window.speechSynthesis.cancel();
}

/**
 * Speaks a reply in short chunks. `queue` keeps earlier speech (offline
 * confirmations); otherwise the previous reply is cut. Resolves false if the
 * browser blocked it.
 */
export async function speak(text: string, lang: Lang, queue = false) {
  if (!supported() || !text) return false;
  if (!queue) window.speechSynthesis.cancel();
  const gen = generation;
  await waitVoices();
  if (gen !== generation) return true;
  const loc = lang === "en" ? FALLBACK_LOCALE : locale(lang);
  const v = voiceFor(loc) ?? voiceFor(FALLBACK_LOCALE);
  const parts = chunks(text);
  return new Promise<boolean>((resolve) => {
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = v?.lang ?? loc;
      if (v) u.voice = v;
      if (i === parts.length - 1) u.onend = () => resolve(true);
      u.onerror = (e) => resolve(e.error !== "not-allowed");
      window.speechSynthesis.speak(u);
    });
  });
}
