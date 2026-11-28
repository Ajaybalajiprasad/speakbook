# Build order

Contract: [phase-1-api.md](../api/endpoints/phase-1-api.md) · Pages: [PAGES.md](../web/PAGES.md). Decision: [0011](../decisions/0011-build-order-backend-one-phase-web-two.md). The three phases are independent in time: the web builds against the contract, using the real API once it runs. Tick a box only after checking it in the running app or with `curl`.

## At a glance

| Phase | Focus | Endpoints | Pages | Depends on |
| --- | --- | --- | --- | --- |
| Backend | Envelope, `/health`, `/understand` (rules + Gemini), `/transcribe` | 3 | none | none |
| W1 | Dexie store, seed, voice, apply logic, bare `/` | calls all 3 | bare `/` | Contract (API for live parsing) |
| W2 | Real screens | none new | all 6 routes | W1 |

## Dependency graph

Backend -> W1: `/understand` and `/health` give live parsing; W1 can start with the contract's examples. W1 -> W2: screens read the store and call `logic/apply.ts`.

## Backend

### Backend: implementation order
1. `core/config.py`, `shared/envelope.py` (envelope, `AppError`, 422 -> 400 remap), CORS, `GET /health`.
2. `understand/schemas.py` (Context, Awaiting, ParsedResult, Filter) and `rules/` (numbers, Tamil and English lexicons, parser), then `POST /understand` with rules only.
3. `ai/gemini.py` and the AI-then-rules path with the 2.5 s timeout.
4. `POST /transcribe` (multipart, size limit, 15 s timeout, errors).

### Backend exit criteria
- [x] Every endpoint in the contract implemented with the contracted envelope and errors
- [x] One real `curl` per endpoint, success and main error case, matches the contract (`/transcribe` without key returns `AI_NOT_CONFIGURED`)
- [x] Contract examples 1-17 sent to `/understand` with no key: Tamil and English ones return the listed `result`
- [ ] With a key set: `/health` shows `ai:true`, `/understand` returns `source:"ai"`, a bad key or timeout falls back to `source:"rules"`, `/transcribe` returns a transcript
- [x] `pnpm check` passes

## Web

### Web W1: core
Order: Dexie schema and `db/` queries (balances, sales, top fields), seed (3 vendors, 5 customers, 2 weeks of entries), `src/api/` modules, `voice/` (hold-to-talk, speak, vibrate, locale map), `logic/` (match, checks, apply, answer, bills), `i18n/` templates, bare `/`.

### Web W1 exit criteria
- [x] First open seeds 3 vendors with 5 customers and 2 weeks of entries each; reload does not reseed; vendor switch shows that vendor only (DevTools IndexedDB)
- [ ] Hold the mic on Chrome and say "Door 12 rendu litre": reply spoken, entry and balance saved, one vibration on phone
- [ ] Voice flow steps 2-10 work in Tamil and in English on the bare `/` (shoulder question merges; credit then payment gives balance 0; question list; vehicle history; bills; correction; undo)
- [ ] Missing customer, similar names and unusual value each ask exactly one question and merge the answer
- [x] Under 1 s or empty speech saves nothing and says "Didn't catch that, say it again."
- [ ] Airplane mode: a held recording is queued and the badge counts it; back online it is sent (with a key) or marked "say it again" (without)
- [ ] `pnpm check` passes

### Web W2: screens
Order: layout and bottom nav, Home, Customers, Customer detail, Ask, Settings, Bills, language picker, labels in all 8 languages.

### Web W2 exit criteria
- [x] Every route in PAGES.md built with all listed states
- [x] No `fetch` outside `src/api/`; no IndexedDB writes in components
- [ ] Home on a phone: giant mic, today's sales, pending credit, last 5 entries, greeting spoken
- [x] Customers shows balances (green at 0) and the top 4 field columns; detail shows history newest first
- [x] Settings changes app language, bill language and vendor, and every screen follows
- [x] "Send bills" opens `/bills` with one WhatsApp button per customer and the text pre-filled
- [ ] Walked the 10 voice-flow steps in Tamil and English at desktop narrow width, once on an Android phone
- [ ] `pnpm check` passes

### Core logic audit (2026-11-28)
- [x] Approved optional sale/payment query filter follows contract → backend → client.
- [x] Ordinary entries add; explicit corrections target one record, with balance recomputation.
- [x] Generic numeric/text/ID fields, missing items and low-confidence/overflow follow-ups preserve data.
- [x] Unusual-value checks run before new records, follow-up edits and corrections.
- [x] Final checks and browser verification recorded in the current handoff.

## Required-field configuration (owner approved 2026-11-28)

- [x] Contract: optional required_fields subset with legacy fallback.
- [x] Backend validates subset and preserves context for both parsing routes.
- [x] Web preserves configuration, exposes per-field required toggles and follows only required fields; fresh blouse demo matches the brief.
- [x] Verify requests, browser flow, checks and build; refresh handoff.
