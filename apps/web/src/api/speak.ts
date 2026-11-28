import { API_URL, ApiError } from "./client";
import type { Lang } from "./types";

/** Languages the API can speak (Piper, decision 0016). */
export const SERVER_VOICES: ReadonlySet<Lang> = new Set<Lang>([
  "ta",
  "te",
  "kn",
  "ml",
  "bn",
  "mr",
  "gu",
]);

/** POST /speak: reply text -> audio/wav. Errors come as the JSON envelope. */
export async function fetchSpeech(text: string, language: Lang): Promise<Blob> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/speak`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language }),
    });
  } catch {
    throw new ApiError("Server not reachable", "NETWORK_ERROR", 0);
  }
  if (res.ok) return res.blob();
  const body = (await res.json().catch(() => null)) as {
    message?: string;
    error?: { code?: string };
  } | null;
  throw new ApiError(
    body?.message ?? `HTTP ${res.status}`,
    body?.error?.code ?? "INTERNAL_ERROR",
    res.status,
  );
}
