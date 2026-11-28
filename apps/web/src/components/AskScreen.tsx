"use client";

import { useRef } from "react";
import { useVoiceTurn } from "@/logic/useVoiceTurn";
import { useTypedBox } from "@/logic/useTypedBox";
import { useApp } from "./AppProvider";
import { AnswerList } from "./EntryList";
import { useReveal } from "./useReveal";
import { MicDock } from "./MicDock";
import { L, PageTitle } from "./ui";
import { TypedBox, VoicePanel } from "./VoicePanel";

/** Ask: its own mic; the answer is spoken and written, with the matching list under it. */
export function AskScreen() {
  const { lang, t } = useApp();
  const typed = useTypedBox();
  const turn = useVoiceTurn(lang, "ask");
  const result = useRef<HTMLDivElement>(null);
  useReveal(result, turn.view.reply + (turn.view.rows?.length ?? ""));
  const started = turn.phase !== "idle" || turn.view.reply || turn.view.heard;

  return (
    <main className="flex flex-col gap-5">
      <PageTitle k="navAsk" />

      {!started && (
        <section className="flex flex-col gap-3">
          <p className="text-xl font-bold">
            <L k="askHint" />
          </p>
          <ul className="flex flex-col gap-2">
            {[t.example1, t.example2].map((q) => (
              <li
                key={q}
                className="rounded-2xl bg-surface px-4 py-3 text-xl italic [overflow-wrap:anywhere]"
              >
                “{q}”
              </li>
            ))}
          </ul>
        </section>
      )}

      {typed && <TypedBox onSubmit={turn.submitText} />}

      <div ref={result} className="flex flex-col gap-5">
        <VoicePanel turn={turn} />

        {turn.view.rows && turn.view.rows.length > 0 && (
          <AnswerList rows={turn.view.rows} />
        )}
      </div>

      <div style={{ height: "var(--dock-h)" }} aria-hidden="true" />
      <MicDock hold={turn.hold} phase={turn.phase} />
    </main>
  );
}
