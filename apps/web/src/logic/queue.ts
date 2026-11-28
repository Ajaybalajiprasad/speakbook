import { ApiError } from "@/api/client";
import { transcribe } from "@/api/transcribe";
import type { Lang, Screen } from "@/api/types";
import { db } from "@/db/db";
import { getSettings, queueOf } from "@/db/queries";
import { type Outcome, requestContext, runTurn } from "./apply";

/** Keeps an offline recording for later. */
export async function enqueue(
  audio: Blob,
  mimeType: string,
  language: Lang,
  screen: Screen,
) {
  const s = await getSettings();
  if (!s) return;
  await db.queue.add({
    id: crypto.randomUUID(),
    vendorId: s.activeVendorId,
    audio,
    mimeType,
    language,
    screen,
    createdAt: new Date().toISOString(),
    status: "pending",
  });
}

export function dismissQueueItem(id: string) {
  return db.queue.delete(id);
}

let running = false;

/**
 * Sends the active vendor's queued recordings oldest first, one at a time.
 * Stops at the first item that opens a question, or on a server/network error.
 */
export async function processQueue(
  onOutcome: (o: Outcome, transcript: string) => void,
) {
  if (running || !navigator.onLine) return;
  running = true;
  try {
    const s = await getSettings();
    if (!s) return;
    const items = (await queueOf(s.activeVendorId)).filter(
      (q) => q.status !== "say_again",
    );
    for (const q of items) {
      try {
        const r = await transcribe(q.audio, {
          language: q.language,
          screen: q.screen,
          awaiting: null,
          context: await requestContext(q.vendorId),
        });
        const o = await runTurn({
          vendorId: q.vendorId,
          parsed: r.result,
          source: r.source,
          text: r.transcript,
          lang: q.language,
          screen: q.screen,
          pending: null,
        });
        // Do not show another business's question after a switch during transcription.
        if ((await getSettings())?.activeVendorId !== q.vendorId) {
          if (o.entryId || o.ok === true) await db.queue.delete(q.id);
          return;
        }
        if (o.pending && !o.entryId) {
          // Keep the original audio until its draft is saved or explicitly declined.
          o.pending.queueId = q.id;
          await db.queue.update(q.id, { status: "say_again" });
        } else if (o.ok === false) {
          await db.queue.update(q.id, { status: "say_again" });
        } else await db.queue.delete(q.id);
        onOutcome(o, r.transcript);
        if (o.pending) return;
      } catch (e) {
        const code = e instanceof ApiError ? e.code : "INTERNAL_ERROR";
        if (
          code === "AI_NOT_CONFIGURED" ||
          code === "PAYLOAD_TOO_LARGE" ||
          code === "VALIDATION_ERROR"
        ) {
          await db.queue.update(q.id, { status: "say_again" });
          continue;
        }
        await db.queue.update(q.id, { status: "retry" });
        return;
      }
    }
  } finally {
    running = false;
  }
}
