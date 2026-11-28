"use client";

import { useRef } from "react";
import { useVoiceTurn } from "@/logic/useVoiceTurn";
import { useTypedBox } from "@/logic/useTypedBox";
import { useApp } from "./AppProvider";
import { AnswerList } from "./EntryList";
import { useReveal } from "./useReveal";
import { MicDock } from "./MicDock";
import { EXAMPLES, m } from "@/i18n/more";
import { IconAsk, IconChevron } from "./icons";
import { PageHeader } from "./PageHeader";
import { TypedBox, VoicePanel } from "./VoicePanel";

/** Ask: its own mic; the answer is spoken and written, with the matching list under it. */
export function AskScreen() {
  const { lang, t } = useApp();
  const typed = useTypedBox();
  const turn = useVoiceTurn(lang, "ask");
  const result = useRef<HTMLDivElement>(null);
  useReveal(result, turn.view.reply + (turn.view.rows?.length ?? ""));

  const examples = [t.example1, t.example2, ...(EXAMPLES[lang] ?? [])];
  const idle = turn.phase === "idle" || turn.phase === "saved";

  return (
    <main className="flex flex-col gap-4">
      <PageHeader
        back={{ href: "/", label: t.navHome }}
        title={m(lang, "askQ")}
        sub={t.askHint}
      />

      {typed && (
        <TypedBox onSubmit={turn.submitText} labelled={turn.noService} />
      )}

      <MicDock
        variant="hero"
        hold={turn.hold}
        phase={turn.phase}
        interim={turn.interim}
        level={turn.level}
        noisy={turn.noisy}
      />

      <div ref={result} className="flex flex-col gap-4">
        <VoicePanel turn={turn} />
        {turn.view.rows && turn.view.rows.length > 0 && (
          <AnswerList rows={turn.view.rows} />
        )}
      </div>

      {idle && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-[15px] font-extrabold text-muted">
            {m(lang, "tryAsking")}
          </h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {examples.map((q) => (
              <li key={q}>
                <button
                  type="button"
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left"
                  onClick={() => turn.submitText(q)}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lav text-action">
                    <IconAsk width={20} height={20} />
                  </span>
                  <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug">
                    {q}
                  </span>
                  <IconChevron
                    width={18}
                    height={18}
                    className="shrink-0 text-muted"
                  />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
