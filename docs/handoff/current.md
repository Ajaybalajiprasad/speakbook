# Current handoff

Date: 2026-11-28 (night). Next agent: Codex. Deadline: hackathon submission 30 Nov 2026, 11:59 pm (code on GitHub public, ≤3 min YouTube demo, pitch deck PDF, optional live link).

Track: full · Stage: 4/5 built; mid-way through the "generic business model" rework · Gate: in progress (owner said go without questions).

## Branches

- `main` (last: b5acf33): working app, rule parser for 4 hard-coded trades. Safe fallback.
- `wip/generic-business`: everything below, NOT yet working end to end. Continue here, merge to main when the checks below pass.

## What the rework is (owner's correction, 2026-11-28)

"The base logic is itself wrong… it's for all the small businesses, not only the milk vendor." Example: a tailor says "Selvi blouse 51 52 55" meaning his own preset order. Decision [0015](../decisions/0015-business-profile-presets.md); rule in AGENTS.md "Learned rules".

- Request context is now `context.business = { name, trade, default_item, items: [{ name, aliases[], price, unit, fields[] (ordered preset), field_aliases{alias: field} }] }` (replaces `context.items`/`trade`). Result adds `unknown_terms[]`. Contract: [phase-1-api.md](../api/endpoints/phase-1-api.md) (updated).
- Named fields first ("waist 30"), then bare numbers fill the remaining preset fields in order. Unknown item words are saved as the spoken item (never another item) and the reply says "new item".
- Bare number with a customer and no item/unit is money when ≥ the cheapest item price ("குமாருக்கு 840" → ask "paid or credit?"); below it, quantity of the default item ("Door 12 rendu" → 2 L).

## State per piece

| Piece | State |
| --- | --- |
| Web data + logic (`apps/web/src/db`, `logic`, `api/types.ts`) | Done, typechecks. Dexie v2 with v1 upgrade (upgrade not run on real v1 data). Seeds are pure data. `logic/business.ts`: createVendor, addItem, updateItem, setBusinessName, setDefaultItem, findItem (also on `window.speakbook` in dev). |
| UI (`components`, `i18n`, `app/business/**`) | Done, lint/typecheck pass. My business screen (`/business`), Start a new business (`/business/new`), Paid/Credit and 20-or-2 buttons, no-speech-service note, `new_item` message in 8 languages. |
| API (`apps/api`) | PARTIAL. Contract, TRD, decision 0015, `understand/schemas.py` (business shape) and the rule parser are done; last report: full bank 342/342 on rules. NOT done: `app/ai/gemini.py` still reads `context.trade`/`context.items` → `pnpm check` fails with 2 pyright errors there. Also not done: Gemini schema fix, ~30 new preset test cases + 5th business (flower shop) in tests/, AI-path scores. |

## Next steps (in order)

1. Fix `apps/api/app/ai/gemini.py` for `context.business`. Gemini currently fails for a verified reason: the Pydantic `response_schema` has dict fields (`extra`) → "additionalProperties is only supported in … Enterprise mode, not Developer API". Send `extra` as a list of `{name, value}` (or use a JSON schema without additionalProperties), convert back. Model: `gemini-3.8-flash` only (owner: never older Gemini models); it sometimes returns 503 "high demand" → one quick retry, then rules. Key is in `apps/api/.env` (git-ignored; never commit or print it). The key also lists `gemini-3.5-transcribe` (for `/transcribe`) and `gemini-3.8-flash-tts`.
2. `pnpm check`, then run `uv --directory apps/api run python ../../tests/run_parser.py` (rules) and with `--url http://127.0.0.1:8000/api/v1` (AI). Add preset + flower-shop cases to tests/ (contexts.json is migrated to the new shape).
3. End-to-end by typing at `http://localhost:3000/?type=1`: tailor "Selvi blouse 51 52 55" → length/chest/waist saved, asks shoulder; "குமாருக்கு 840" → Paid/Credit; "Door 12 20 litre" → 20 or 2; create Malar Flowers on /business/new and say "Murugan rose 2 kg".
4. Merge to main, push. Make the repo public again before submitting (it is private now).
5. Owner tasks: deploy (Vercel web + Render API) for HTTPS so the mic works on Android; demo video; pitch deck; rotate the Gemini key after the hackathon (it was pasted in chat).

## Run

`pnpm install && uv --directory apps/api sync && pnpm dev` (web :3000, API :8000). Next allows only one `next dev` per app folder. Desktop Chromium on Linux has no speech service (the app now says so and shows a typing box); use Google Chrome or a phone over HTTPS. `?type=1` shows a typing box anywhere.

## Checked vs not

- Checked by typing in a browser (persona testers): milk and tailor flows on `main`, corrections (one entry, right money), bills single/all, PWA offline shell, Paid/Credit buttons (mocked API), My business editing.
- Parser: honest held-out score before tuning on it was 92.5% on entries+payments (37/40); bank/holdout now 100% but tuned on, so not independent. Write a fresh blind set before quoting a number.
- Never checked: real mic/speech on a phone, vibration, voices, Android install sheet, offline audio queue, Gemini path end to end, 6 non-Tamil languages by a native speaker.

## Where things are

Research: [chrome-android-voice](../topics/chrome-android-voice.md), [reference-apps](../topics/reference-apps.md). Tests: `tests/` (README). Decisions: [INDEX](../decisions/INDEX.md). Persona: [persona](../product/persona.md). Work list: [TODO](../TODO.md).
