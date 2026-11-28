import type { Lang } from "@/api/types";
import { hasTemplates } from "@/i18n";
import { FALLBACK_LOCALE, locale } from "./locale";

let voices: SpeechSynthesisVoice[] = [];

function supported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Loads voices now and again on voiceschanged. */
export function initVoices(onChange?: () => void) {
  if (!supported()) return () => {};
  const load = () => {
    voices = window.speechSynthesis.getVoices();
    onChange?.();
  };
  load();
  window.speechSynthesis.addEventListener("voiceschanged", load);
  return () =>
    window.speechSynthesis.removeEventListener("voiceschanged", load);
}

function voiceFor(loc: string) {
  const l = loc.toLowerCase().replace("_", "-");
  return (
    voices.find((v) => v.lang.toLowerCase().replace("_", "-") === l) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(l.slice(0, 2)))
  );
}

/**
 * The language replies are spoken in: the transcript's language when the phone
 * has a voice and we have templates for it, else English (en-IN).
 */
export function speechLang(lang: Lang): Lang {
  if (lang === "en") return "en";
  return hasTemplates(lang) && voiceFor(locale(lang)) ? lang : "en";
}

/**
 * Speaks a sentence. `queue` keeps earlier speech (offline confirmations);
 * otherwise the previous reply is cut. Resolves false if the browser blocked it.
 */
export function speak(text: string, lang: Lang, queue = false) {
  return new Promise<boolean>((resolve) => {
    if (!supported() || !text) return resolve(false);
    const loc = lang === "en" ? FALLBACK_LOCALE : locale(lang);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = loc;
    const v = voiceFor(loc) ?? voiceFor(FALLBACK_LOCALE);
    if (v) u.voice = v;
    u.onend = () => resolve(true);
    u.onerror = (e) => resolve(e.error !== "not-allowed");
    if (!queue) window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  });
}
