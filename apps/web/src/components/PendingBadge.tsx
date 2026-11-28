"use client";

import type { QueueItem } from "@/db/db";
import { dismissQueueItem } from "@/logic/queue";
import { useApp } from "./AppProvider";
import { L } from "./ui";

/** Recordings waiting to be sent, and the ones that need to be said again. */
export function PendingBadge({
  queue,
  onRetry,
}: {
  queue: QueueItem[];
  onRetry: () => void;
}) {
  const { t } = useApp();
  if (!queue.length) return null;
  const waiting = queue.filter((q) => q.status !== "say_again").length;
  const again = queue.filter((q) => q.status === "say_again");
  return (
    <div className="flex flex-col gap-2">
      {waiting > 0 && (
        <div className="flex items-center gap-3 rounded-2xl bg-surface p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-xl font-extrabold text-bg">
            {waiting}
          </span>
          <p className="flex-1 text-lg font-bold">
            <L k="pending" />
          </p>
          <button type="button" className="btn btn-outline" onClick={onRetry}>
            <L k="retry" small />
          </button>
        </div>
      )}
      {again.map((q) => (
        <div
          key={q.id}
          className="flex items-center gap-3 rounded-2xl border-2 border-owed bg-owed-soft p-3"
        >
          <p className="flex-1 text-lg font-bold">
            {new Date(q.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · {t.sayAgain}
          </p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => dismissQueueItem(q.id)}
          >
            {t.dismiss}
          </button>
        </div>
      ))}
    </div>
  );
}
