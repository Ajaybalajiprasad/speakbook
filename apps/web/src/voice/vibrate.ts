export const VIBRATE_SAVED = [40];
export const VIBRATE_ERROR = [80, 60, 80];
export const VIBRATE_QUESTION = [30, 40, 30];

function buzz(pattern: number[]) {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;

  if (navigator.userActivation && !navigator.userActivation.hasBeenActive)
    return;
  try {
    navigator.vibrate(pattern);
  } catch {}
}

export function vibrateOk() {
  buzz(VIBRATE_SAVED);
}

export function vibrateError() {
  buzz(VIBRATE_ERROR);
}

export function vibrateQuestion() {
  buzz(VIBRATE_QUESTION);
}
