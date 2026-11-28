"use client";

import { useState } from "react";
import type { useVoiceTurn } from "@/logic/useVoiceTurn";
import { useApp } from "./AppProvider";
import { m, type MoreKey } from "@/i18n/more";
import { IconCheck, IconSend, IconUndo, IconWarn } from "./icons";
import { L, LM } from "./ui";

const withUnit = (n: number, unit: string | null) =>
  unit ? `${n} ${unit}` : String(n);

/** A big two-up answer button: native label with the English one under it, or a plain value. */
function AnswerButton({
  k,
  text,
  onClick,
}: {
  k?: MoreKey;
  text?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="btn btn-outline btn-lg w-full min-w-0 px-2"
      onClick={onClick}
    >
      {k ? <LM k={k} className="items-center" /> : text}
    </button>
  );
}

type Turn = ReturnType<typeof useVoiceTurn>;

/** What the app heard, the reply (big), ✓ / Undo, the one open question with tappable choices, voice errors. */
export function VoicePanel({ turn }: { turn: Turn }) {
  const { t, lang } = useApp();
  const { phase, view, pending } = turn;
  const asking = phase === "asking";
  const error = phase === "error";
  const parsing = phase === "parsing";
  // After ✓ the card goes away; the list under it stays.
  if (phase === "idle" || phase === "listening") return null;
  if (!view.reply && !view.heard && !view.note) return null;

  const tone = error
    ? "border-owed bg-owed-soft"
    : asking
      ? "border-[#7a3b00] bg-[#fff1df]"
      : "border-ok bg-ok-soft";

  const heard = view.heard && (
    <p className="break-words [overflow-wrap:anywhere] text-base text-muted">
      <span className="font-bold">
        {m(lang, "heard")}
        {lang !== "en" && ` (${m("en", "heard")})`}:
      </span>{" "}
      <span aria-hidden="true">“</span>
      {view.heard}
      <span aria-hidden="true">”</span>
    </p>
  );

  if (parsing)
    return (
      <section
        aria-live="polite"
        className="flex flex-col gap-2 rounded-2xl border-2 border-line bg-surface p-4"
      >
        <div className="flex items-center gap-3">
          <span className="spinner shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">{heard}</div>
        </div>
      </section>
    );

  return (
    <section aria-live="polite" className="flex flex-col gap-3">
      {view.reply && (
        <div className={`flex flex-col gap-3 rounded-2xl border-2 p-4 ${tone}`}>
          {heard}
          <div className="flex items-start gap-3">
            {phase === "saved" && (
              <IconCheck
                width={36}
                height={36}
                className="mt-0.5 shrink-0 text-ok"
              />
            )}
            {error && (
              <IconWarn
                width={32}
                height={32}
                className="mt-0.5 shrink-0 text-owed"
              />
            )}
            <p
              className={`min-w-0 break-words font-extrabold leading-snug text-2xl`}
            >
              {view.reply}
            </p>
          </div>
          {pending?.kind === "choice" && (
            <div className="flex flex-col gap-3">
              <p className="text-lg font-bold">
                <L k="tapToChoose" />
              </p>
              {pending.options.map((o, i) => (
                <button
                  key={o.id}
                  type="button"
                  className="btn btn-outline btn-lg w-full btn-left px-5"
                  onClick={() => turn.choose(i)}
                >
                  {o.text}
                </button>
              ))}
            </div>
          )}
          {pending?.kind === "paid_or_credit" && (
            <div className="flex flex-col gap-3">
              <AnswerButton k="paidBtn" onClick={() => turn.choose(0)} />
              <AnswerButton k="creditBtn" onClick={() => turn.choose(1)} />
            </div>
          )}
          {(pending?.kind === "confirm" ||
            pending?.kind === "new_customer") && (
            <div className="grid grid-cols-2 gap-3">
              <AnswerButton k="yes" onClick={() => turn.choose(0)} />
              <AnswerButton k="no" onClick={() => turn.choose(1)} />
            </div>
          )}
          {pending?.kind === "unusual" && (
            <div className="grid grid-cols-2 gap-3">
              {pending.alt == null ? (
                <>
                  <AnswerButton k="yes" onClick={() => turn.choose(0)} />
                  <AnswerButton k="no" onClick={() => turn.choose(1)} />
                </>
              ) : (
                <>
                  <AnswerButton
                    text={withUnit(pending.value, pending.unit)}
                    onClick={() => turn.choose(0)}
                  />
                  <AnswerButton
                    text={withUnit(pending.alt, pending.unit)}
                    onClick={() => turn.choose(1)}
                  />
                </>
              )}
            </div>
          )}
          {phase === "saved" && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className="btn btn-ok"
                onClick={turn.dismiss}
              >
                <IconCheck className="shrink-0" />
                <LM k="ok" className="items-start" small inverse />
              </button>
              {view.entryId ? (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={turn.undoCard}
                >
                  <IconUndo className="shrink-0" />
                  <L k="undo" className="items-start" small />
                </button>
              ) : (
                <span />
              )}
            </div>
          )}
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
      {view.note === "no_service" && (
        <p className="rounded-2xl border-2 border-owed bg-owed-soft p-4 text-lg font-bold [overflow-wrap:anywhere]">
          <LM k="noService" />
        </p>
      )}
      {view.note === "recording_mode" && (
        <p className="rounded-2xl border-2 border-line bg-surface p-4 text-lg font-bold [overflow-wrap:anywhere]">
          <LM k="recordingMode" />
        </p>
      )}
    </section>
  );
}

/** Typed input standing in for the mic; shown only with `?type=1`. */
export function TypedBox({
  onSubmit,
  labelled = false,
}: {
  onSubmit: (text: string) => void;
  /** No voice in this browser: say clearly what the box is for. */
  labelled?: boolean;
}) {
  const { t } = useApp();
  const [text, setText] = useState("");
  return (
    <form
      className="fixed inset-x-0 top-0 z-40 flex flex-wrap gap-2 border-b-2 border-line bg-bg p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onSubmit(text);
        setText("");
      }}
    >
      {labelled && (
        <label htmlFor="typed-box" className="w-full text-base font-bold">
          <LM k="typeBelow" small />
        </label>
      )}
      <input
        id="typed-box"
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
