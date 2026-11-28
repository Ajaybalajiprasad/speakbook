"use client";

import { useState } from "react";
import type { useVoiceTurn } from "@/logic/useVoiceTurn";
import { useApp } from "./AppProvider";
import { IconCheck, IconSend } from "./icons";
import { L } from "./ui";

type Turn = ReturnType<typeof useVoiceTurn>;

/** What the app heard and said, the one open question, the choice sheet and voice errors. */
export function VoicePanel({ turn }: { turn: Turn }) {
  const { t } = useApp();
  const { phase, view, pending } = turn;
  const asking = phase === "asking";
  const error = phase === "error";
  const hasAny = view.reply || view.heard || view.note;
  if (!hasAny) return null;

  const tone = error
    ? "border-owed bg-owed-soft"
    : asking
      ? "border-[#7a3b00] bg-[#fff1df]"
      : "border-ok bg-ok-soft";

  return (
    <section aria-live="polite" className="flex flex-col gap-3">
      {view.heard && (
        <p className="break-words [overflow-wrap:anywhere] text-lg text-muted">
          <span aria-hidden="true">“</span>
          {view.heard}
          <span aria-hidden="true">”</span>
        </p>
      )}
      {view.reply && (
        <div
          className={`flex items-start gap-3 rounded-2xl border-2 p-4 ${tone}`}
        >
          {phase === "saved" && (
            <IconCheck
              width={32}
              height={32}
              className="mt-1 shrink-0 text-ok"
            />
          )}
          <p
            className={`min-w-0 break-words [overflow-wrap:anywhere] font-bold leading-snug ${phase === "saved" ? "text-xl" : "text-2xl"}`}
          >
            {view.reply}
          </p>
        </div>
      )}
      {view.serverDown && (
        <p className="break-words rounded-xl bg-surface p-3 text-lg font-bold">
          <L k="serverDown" />
        </p>
      )}
      {view.note === "denied" && (
        <p className="rounded-2xl border-2 border-owed bg-owed-soft p-4 text-lg font-bold [overflow-wrap:anywhere]">
          {t.micDenied}
        </p>
      )}
      {view.note === "unsupported" && (
        <p className="rounded-2xl border-2 border-owed bg-owed-soft p-4 text-lg font-bold [overflow-wrap:anywhere]">
          {t.noSpeech}
        </p>
      )}
      {pending?.kind === "choice" && (
        <div className="flex flex-col gap-3">
          <p className="text-lg font-bold">
            <L k="tapToChoose" />
          </p>
          {pending.options.map((o, i) => (
            <button
              key={o.id}
              type="button"
              className="btn btn-outline btn-lg"
              onClick={() => turn.choose(i)}
            >
              {o.text}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Typed input standing in for the mic; shown only with `?type=1`. */
export function TypedBox({ onSubmit }: { onSubmit: (text: string) => void }) {
  const { t } = useApp();
  const [text, setText] = useState("");
  return (
    <form
      className="fixed inset-x-0 top-0 z-40 flex gap-2 border-b-2 border-line bg-bg p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onSubmit(text);
        setText("");
      }}
    >
      <input
        className="min-h-14 min-w-0 flex-1 rounded-xl border-2 border-ink px-3 text-lg"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t.typeHere}
        aria-label={t.typeHere}
      />
      <button type="submit" className="btn btn-solid" aria-label={t.send}>
        <IconSend />
        {t.send}
      </button>
    </form>
  );
}
