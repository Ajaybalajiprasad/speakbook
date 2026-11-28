/** Vibration patterns (ms on, off, on...). Android Chrome only; iOS ignores them. */
export const VIBRATE_SAVED = [40];
export const VIBRATE_ERROR = [80, 60, 80];
export const VIBRATE_QUESTION = [30, 40, 30];

function buzz(pattern: number[]) {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  // Chrome blocks vibrate() until the page has had a tap (and logs a warning).
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive)
    return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* ignored */
  }
}

/** Once, short: saved. */
export function vibrateOk() {
  buzz(VIBRATE_SAVED);
}

/** Twice, long: error or didn't catch. */
export function vibrateError() {
  buzz(VIBRATE_ERROR);
}

/** Twice, short: the app asked a question. */
export function vibrateQuestion() {
  buzz(VIBRATE_QUESTION);
}
