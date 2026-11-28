import { audioContext } from "./earcons";

// Guessed thresholds for float time-domain RMS (-1..1); tune on a phone.
/** RMS that shows as a full meter. */
export const LEVEL_FULL_RMS = 0.25;
/** The quietest moment in the window stays above this: loud background, not speech. */
export const NOISY_FLOOR_RMS = 0.06;
/** Window for the noise floor (speech has gaps between words shorter than this). */
export const NOISY_WINDOW_MS = 1500;
/** How often the level is reported (React state), ms. */
const REPORT_MS = 100;

/**
 * Reads the mic level from a stream. Calls onLevel (0..1) about 10 times a
 * second and onNoisy once when the noise floor stays high. Returns a stop function.
 */
export function startMeter(
  stream: MediaStream,
  onLevel: (level: number) => void,
  onNoisy: () => void,
): () => void {
  const c = audioContext();
  if (!c) return () => {};
  let src: MediaStreamAudioSourceNode;
  try {
    src = c.createMediaStreamSource(stream);
  } catch {
    return () => {};
  }
  const an = c.createAnalyser();
  an.fftSize = 1024;
  src.connect(an);
  const buf = new Float32Array(an.fftSize);
  const samples: { t: number; rms: number }[] = [];
  const startedAt = performance.now();
  let lastReport = 0;
  let noisy = false;
  let raf = 0;
  const tick = (t: number) => {
    an.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const x of buf) sum += x * x;
    const rms = Math.sqrt(sum / buf.length);
    samples.push({ t, rms });
    while (samples.length && samples[0].t < t - NOISY_WINDOW_MS)
      samples.shift();
    if (
      !noisy &&
      t - startedAt >= NOISY_WINDOW_MS &&
      Math.min(...samples.map((s) => s.rms)) > NOISY_FLOOR_RMS
    ) {
      noisy = true;
      onNoisy();
    }
    if (t - lastReport >= REPORT_MS) {
      lastReport = t;
      onLevel(Math.min(1, rms / LEVEL_FULL_RMS));
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    src.disconnect();
    onLevel(0);
  };
}

/** Spoken after a noisy offline recording. Lives here until i18n has a key for it. */
export const NOISY_TEXT: Partial<Record<"en" | "ta", string>> = {
  en: "Too noisy, come closer.",
  ta: "சத்தம் அதிகம், அருகில் வந்து பேசுங்கள்.",
};
