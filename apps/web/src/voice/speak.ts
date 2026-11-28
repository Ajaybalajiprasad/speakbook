import { fetchSpeech, SERVER_VOICES } from "@/api/speak";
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
 * The language replies are spoken in: the transcript's language when we have
 * templates and a voice for it (the phone's own, or the server's), else English.
 */
export function speechLang(lang: Lang): Lang {
  if (lang === "en") return "en";
  const voice = voiceFor(locale(lang)) || SERVER_VOICES.has(lang);
  return hasTemplates(lang) && voice ? lang : "en";
}

/** Server audio: the playing element, the queue tail, and fetched clips by text. */
let audio: HTMLAudioElement | null = null;
let tail: Promise<unknown> = Promise.resolve();
const clips = new Map<string, string>();
const MAX_CLIPS = 30;

async function clipUrl(text: string, lang: Lang) {
  const key = `${lang}|${text}`;
  const hit = clips.get(key);
  if (hit) return hit;
  const url = URL.createObjectURL(await fetchSpeech(text, lang));
  clips.set(key, url);
  if (clips.size > MAX_CLIPS) {
    const [oldKey, oldUrl] = clips.entries().next().value as [string, string];
    clips.delete(oldKey);
    URL.revokeObjectURL(oldUrl);
  }
  return url;
}

/** Plays one clip; false only when the browser blocked playback (no tap yet). */
function play(url: string, gen: number) {
  return new Promise<boolean>((resolve) => {
    if (gen !== generation) return resolve(true);
    const a = new Audio(url);
    audio = a;
    a.onended = () => resolve(true);
    a.onerror = () => resolve(true);
    a.play().catch((e: unknown) =>
      resolve(!(e instanceof DOMException && e.name === "NotAllowedError")),
    );
  });
}

/** Speaks with the server voice; a failed fetch stays silent (text is on screen). */
function speakServer(text: string, lang: Lang, queue: boolean, gen: number) {
  if (!queue) audio?.pause();
  const fetched = clipUrl(text, lang).catch(() => null);
  const run = (queue ? tail : Promise.resolve()).then(async () => {
    const url = await fetched;
    return url ? play(url, gen) : true;
  });
  tail = run;
  return run;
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
  audio?.pause();
  if (supported()) window.speechSynthesis.cancel();
}

/**
 * Speaks a reply in short chunks. `queue` keeps earlier speech (offline
 * confirmations); otherwise the previous reply is cut. Resolves false if the
 * browser blocked it.
 */
export async function speak(text: string, lang: Lang, queue = false) {
  active++;
  try {
    return await speakNow(text, lang, queue);
  } finally {
    active--;
  }
}

/** Replies started and not yet finished (a blocked one finishes at once). */
let active = 0;
export const speaking = () => active > 0;

async function speakNow(text: string, lang: Lang, queue: boolean) {
  if (!text) return false;
  if (!queue) {
    // A new reply replaces any earlier one, even one still fetching its audio.
    generation++;
    audio?.pause();
    if (supported()) window.speechSynthesis.cancel();
  }
  const gen = generation;
  await waitVoices();
  if (gen !== generation) return true;
  if (SERVER_VOICES.has(lang) && !voiceFor(locale(lang)))
    return speakServer(text, lang, queue, gen);
  if (!supported()) return false;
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
