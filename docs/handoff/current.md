# Current handoff

Date: 2026-11-29. Deadline: 30 Nov 2026, 11:59 pm.
Track: full
Stage: 4/5 — generalized core audit and required-field configuration implemented
Gate: awaiting owner review of completed required-field change; deployment deferred

## State

- Current branch: main (core audit pushed as 42669b9). Integrated remote 8490496 (Docker/Piper) before pushing the core audit. Generic-business migration was pushed in 60d621d/0c6e3df; this audit follows it. Public repository restored previously. Last pre-rework fallback: b5acf33, retained in history.
- Owner approved [0017 explicit corrections](../decisions/0017-explicit-corrections.md): ordinary entries add separate rows. Removed the two-minute automatic overwrite.
- Owner approved [0018 query kind](../decisions/0018-sales-payment-query-filter.md): optional sale/payment filter separates sales from receipts. Contract, backend and web agree.
- Shared logic fixes customer ownership, missing item/quantity, explicit reply amounts, confidence/overflow gates, unusual follow-ups/corrections, ambiguous names and balance-safe edits. Numeric/text/ID custom fields and numeric product names survive parsing; learned columns include actual fields.
- IndexedDB migration preserves edited demo metadata. Queued turns use their recorded business and keep audio through unsaved questions. See [core logic](../topics/core-logic.md) for invariants and evidence.
- Owner approved [0019](../decisions/0019-required-fields.md): optional Item.required_fields selects follow-ups independently of positional order. Omitted/null retains all-required legacy behavior; [] requires none. Editor exposes “Ask if missing”; fresh blouse demos require chest, waist and shoulder. Existing saved businesses are preserved; edit their checkboxes to adopt a subset.
- Gemini context.business/schema migration remains intact. No successful live Gemini parse claimed; previous live requests hit quota 429 and fell back to rules.
- Date totals, Tamil spellings for today, combined ledger summaries and arithmetic questions are handled by the parser and web answer logic. `people` answers have their own message type.
- Wire shapes are defined only in the Phase 1 API contract; the TRD describes architecture and links to it. Brief, PRD and TRD describe the approved short follow-up listen consistently.
- Home now handles entries and questions with one mic; legacy `/ask` and `/entry` routes redirect there. The business screen supports spoken shop, item and phone input.

- Remote [0016](../decisions/0016-server-tamil-voice-piper.md) adds Docker Compose and Tamil Piper replies. Prior contributor reported clean Docker/browser/WAV checks; this session preserves that work, without repeating Docker/audio verification.

## Evidence

- Final pnpm check and pnpm build:web: passed. Existing parser bank: 373/373 ([report](../../tests/results/latest.md)); regression evidence, not fresh accuracy.
- Real browser + real rules API: independent sales, correction/undo balances, different-customer payment, missing item/quantity, explicit money, ID/text fields, learned columns, unusual follow-ups/edits, overflow clarification, customer selection and sale/payment totals passed.
- Real IndexedDB v1 upgrade preserved modified price, bounds and ledger. Queue browser checks passed with mocked transcription: business switch kept original price, audio survived a question until its answer saved.
- Mobile/desktop interface inspected. No real Android microphone, successful audio transcription or native-language review verified.
- Required-field verification: real HTTP 200 for subset/[]/null, HTTP 400 for invalid subset; positional parsing unchanged. Browser verified chest/waist → shoulder merges one record, empty subset survives save/reopen, flags follow reordered fields, optional fields still parse, and legacy follow-ups remain. New editor inspected at 390px/1280px.
- Current cleanup: `pnpm check` passed; API parser regressions passed for dated totals, Tamil today spellings and combined summaries. Fresh Chrome remained on “Setting up demo data,” so the typed Ask browser flow was not verified.
- Pitch evidence remains **92.5% on 40 unseen entries/payments (37/40)**, before tuning.


## Continue

Use [TODO](../TODO.md) as the single work list. Required-field split is implemented against the approved contract; no pending model decision. Successful AI/audio verification remains pending quota recovery. Deployment remains deferred; demo/deck are outside this core-logic session.

Run: pnpm dev (web :3000, API :8000); ?type=1 enables typing. Key stays only in ignored apps/api/.env; never print or commit it. Rotate the exposed key after the hackathon. Session servers/browser are stopped before completion.
