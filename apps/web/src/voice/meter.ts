import { audioContext } from "./earcons";

export const LEVEL_FULL_RMS = 0.25;

export const NOISY_FLOOR_RMS = 0.06;

export const NOISY_WINDOW_MS = 1500;

const REPORT_MS = 100;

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
