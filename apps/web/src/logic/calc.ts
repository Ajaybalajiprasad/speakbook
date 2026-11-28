/**
 * Works out a spoken sum from the API's `expression` (digits and + - * / ( ) . only).
 * A small recursive-descent parser: never eval. Returns null for anything malformed
 * or not finite (division by zero).
 */
export function calc(expression: string): number | null {
  const src = expression.replace(/\s+/g, "");
  if (!/^[0-9+\-*/().]+$/.test(src)) return null;
  let i = 0;
  const peek = () => src[i];

  function number(): number | null {
    const m = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  }
  function factor(): number | null {
    if (peek() === "-") {
      i++;
      const v = factor();
      return v == null ? null : -v;
    }
    if (peek() === "(") {
      i++;
      const v = sum();
      if (peek() !== ")") return null;
      i++;
      return v;
    }
    return number();
  }
  function product(): number | null {
    let v = factor();
    while (v != null && (peek() === "*" || peek() === "/")) {
      const op = src[i++];
      const r = factor();
      if (r == null) return null;
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function sum(): number | null {
    let v = product();
    while (v != null && (peek() === "+" || peek() === "-")) {
      const op = src[i++];
      const r = product();
      if (r == null) return null;
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }

  const v = sum();
  if (v == null || i !== src.length || !Number.isFinite(v)) return null;
  return Math.round(v * 100) / 100;
}

/** "120+60*2" -> "120 + 60 × 2" for the answer row. */
export const prettyExpression = (e: string) =>
  e
    .replace(/\s+/g, "")
    .replace(/([+\-*/])/g, " $1 ")
    .replace(/\*/g, "×")
    .replace(/\//g, "÷");
