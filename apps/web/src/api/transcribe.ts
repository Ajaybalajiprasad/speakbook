import { request } from "./client";
import type { TranscribeData, TranscribeMeta } from "./types";

export function transcribe(
  audio: Blob,
  meta: TranscribeMeta,
): Promise<TranscribeData> {
  const form = new FormData();
  form.append("audio", audio, "note.webm");
  form.append("meta", JSON.stringify(meta));
  return request<TranscribeData>("/transcribe", { method: "POST", body: form });
}
