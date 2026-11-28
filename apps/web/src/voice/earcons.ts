/** Short tones from an oscillator (no audio files). Created on the first tap. */

export type Earcon = "start" | "stop" | "saved" | "error";

let ctx: AudioContext | null = null;

/** The shared AudioContext (also used by the mic meter); null when unsupported. */
export function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!C) return null;
    try {
      ctx = new C();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

const GAIN = 0.08;

function tone(c: AudioContext, freq: number, at: number, dur: number) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  const t = c.currentTime + at;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(GAIN, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Plays one earcon; does nothing when Web Audio is missing or blocked. */
export function earcon(kind: Earcon) {
  const c = audioContext();
  if (!c) return;
  try {
    if (kind === "start") tone(c, 880, 0, 0.05);
    else if (kind === "stop") tone(c, 660, 0, 0.05);
    else if (kind === "saved") {
      tone(c, 660, 0, 0.09);
      tone(c, 990, 0.1, 0.12);
    } else tone(c, 220, 0, 0.22);
  } catch {
    /* ignored */
  }
}
