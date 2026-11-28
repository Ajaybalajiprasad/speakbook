# Current handoff

Date: 2026-11-28. Deadline: 30 Nov 2026, 11:59 pm.
Track: full
Stage: 4/5 — generalized core audit implemented and verified
Gate: owner review; optional required_fields contract proposal awaiting answer; deployment deferred

## State

- Current branch: main. Integrated remote 8490496 (Docker/Piper) before pushing the core audit. Generic-business migration was pushed in 60d621d/0c6e3df; this audit follows it. Public repository restored previously. Last pre-rework fallback: b5acf33, retained in history.
- Owner approved [0017 explicit corrections](../decisions/0017-explicit-corrections.md): ordinary entries add separate rows. Removed the two-minute automatic overwrite.
- Owner approved [0018 query kind](../decisions/0018-sales-payment-query-filter.md): optional sale/payment filter separates sales from receipts. Contract, backend and web agree.
- Shared logic fixes customer ownership, missing item/quantity, explicit reply amounts, confidence/overflow gates, unusual follow-ups/corrections, ambiguous names and balance-safe edits. Numeric/text/ID custom fields and numeric product names survive parsing; learned columns include actual fields.
- IndexedDB migration preserves edited demo metadata. Queued turns use their recorded business and keep audio through unsaved questions. See [core logic](../topics/core-logic.md) for invariants and evidence.
- Optional Item.required_fields is only a clearly marked proposal in the API contract; not implemented. Existing ordered preset fields remain mandatory. Do not claim the original chest/waist → shoulder flow is fixed independently of length.
- Gemini context.business/schema migration remains intact. No successful live Gemini parse claimed; previous live requests hit quota 429 and fell back to rules.

- Remote [0016](../decisions/0016-server-tamil-voice-piper.md) adds Docker Compose and Tamil Piper replies. Prior contributor reported clean Docker/browser/WAV checks; this session preserves that work, without repeating Docker/audio verification.

## Evidence

- Final pnpm check and pnpm build:web: passed. Existing parser bank: 373/373 ([report](../../tests/results/latest.md)); regression evidence, not fresh accuracy.
- Real browser + real rules API: independent sales, correction/undo balances, different-customer payment, missing item/quantity, explicit money, ID/text fields, learned columns, unusual follow-ups/edits, overflow clarification, customer selection and sale/payment totals passed.
- Real IndexedDB v1 upgrade preserved modified price, bounds and ledger. Queue browser checks passed with mocked transcription: business switch kept original price, audio survived a question until its answer saved.
- Mobile/desktop interface inspected. No real Android microphone, successful audio transcription or native-language review verified.
- Pitch evidence remains **92.5% on 40 unseen entries/payments (37/40)**, before tuning.


## Continue

Use [TODO](../TODO.md) as the single work list. Next bounded model change requires the owner's answer on separating required_fields from positional fields; update the approved contract before code if accepted. Successful AI/audio verification remains pending quota recovery. Deployment remains deferred; demo/deck are outside this core-logic session.

Run: pnpm dev (web :3000, API :8000); ?type=1 enables typing. Key stays only in ignored apps/api/.env; never print or commit it. Rotate the exposed key after the hackathon. Session servers/browser are stopped before completion.
