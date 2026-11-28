"use client";

import { useRef } from "react";
import { useVoiceTurn } from "@/logic/useVoiceTurn";
import { useTypedBox } from "@/logic/useTypedBox";
import { useApp } from "./AppProvider";
import { AnswerList } from "./EntryList";
import { useReveal } from "./useReveal";
import { MicDock } from "./MicDock";
import { EXAMPLES } from "@/i18n/more";
import { IconAsk } from "./icons";
import { L, LM, PageTitle } from "./ui";
import { TypedBox, VoicePanel } from "./VoicePanel";

/** Ask: its own mic; the answer is spoken and written, with the matching list under it. */
export function AskScreen() {
  const { lang, t } = useApp();
  const typed = useTypedBox();
  const turn = useVoiceTurn(lang, "ask");
  const result = useRef<HTMLDivElement>(null);
  useReveal(result, turn.view.reply + (turn.view.rows?.length ?? ""));

  return (
    <main className="flex flex-col gap-5">
      <PageTitle k="navAsk" />

      {typed && (
        <TypedBox onSubmit={turn.submitText} labelled={turn.noService} />
      )}

      <div ref={result} className="flex flex-col gap-5">
        <VoicePanel turn={turn} />

        {turn.view.rows && turn.view.rows.length > 0 && (
          <AnswerList rows={turn.view.rows} />
        )}
      </div>

      {(turn.phase === "idle" || turn.phase === "saved") && (
        <section className="flex flex-col gap-3">
          <p className="text-xl font-bold">
            <L k="askHint" />
          </p>
          <p className="text-lg font-bold text-muted">
            <LM k="tryAsking" />
          </p>
          <ul className="flex flex-col gap-3">
            {[t.example1, t.example2, ...(EXAMPLES[lang] ?? [])].map((q) => (
              <li key={q}>
                <button
                  type="button"
                  className="btn btn-outline w-full btn-left px-4 text-xl"
                  onClick={() => turn.submitText(q)}
                >
                  <IconAsk className="shrink-0" />
                  <span className="[overflow-wrap:anywhere]">{q}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div style={{ height: "var(--dock-h)" }} aria-hidden="true" />
      <MicDock
        hold={turn.hold}
        phase={turn.phase}
        interim={turn.interim}
        level={turn.level}
        noisy={turn.noisy}
      />
    </main>
  );
}
