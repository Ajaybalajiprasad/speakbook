function buzz(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator)
    navigator.vibrate(pattern);
}

/** Once on save. */
export function vibrateOk() {
  buzz(150);
}

/** Twice on error. */
export function vibrateError() {
  buzz([120, 100, 120]);
}
