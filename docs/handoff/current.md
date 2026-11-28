# Current handoff

Date: 2026-11-28
Track: full
Stage: 2 — Technical
Gate: awaiting approval

Done: [PRD](../product/PRD.md) set to Approved (v0.2) with the owner's answers: records on the phone, offline audio queue transcribed by Gemini on reconnect, business model not needed, regional voices fallback kept as a known limit. [TRD](../architecture/TRD.md) written, Status Draft. Decisions 0006-0008 accepted, 0009 proposed ([index](../decisions/INDEX.md)).

Shape: stateless FastAPI (`/health`, `/understand`, `/transcribe`), no DB or auth; the web owns all records in IndexedDB (Dexie), matching, checks, balances, answers, bills and replies. Gemini `gemini-3.8-flash` via `google-genai` when keyed, Python rule parser otherwise.

Review asked: stack table, `/understand` request and `ParsedResult` (intents extended with `bills`, `yes`, `no`, `choice`, `unclear`), error codes, IndexedDB data model, and decision 0009 (Ask answers built from templates in the web, one round trip instead of a second Gemini call).

Not checked: no code touched; `pnpm check` not run for this docs-only change. Gemini model facts read from aistudio.google.com on 2026-11-28; free-tier quota numbers not published there.

Known follow-up: `apps/api/AGENTS.md` still describes repositories and `shared/auth`; update it when the API is built (TRD section 16).

Next: on approval set TRD `Status: Approved`, then stage 3 contracts (one file per phase in `docs/api/endpoints/`, build order, page map). Work list: [TODO](../TODO.md).
