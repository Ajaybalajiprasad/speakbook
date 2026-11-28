# Current handoff

Date: 2026-11-28. Deadline: 30 Nov 2026, 11:59 pm (public GitHub, ≤3 min YouTube demo, pitch deck PDF).
Track: full
Stage: 4/5 — generic-business rework implemented and verified with rules fallback
Gate: awaiting owner review; deployment explicitly deferred by owner this session

## State

- Implementation commit `60d621d` is merged by fast-forward and pushed on `main` and `wip/generic-business`. Repository visibility restored to public. Current branch: main. Last pre-rework fallback: b5acf33 (retained in history).
- Decision [0015](../decisions/0015-business-profile-presets.md) and [API contract](../api/endpoints/phase-1-api.md) implemented: business data controls items, prices, units and ordered presets; no trade branches.
- Gemini adapter now sends `context.business`, accepts custom units and `unknown_terms`, uses `response_json_schema` without free-form maps; `extra` is `{name,value}[]` internally, converted to the API object. Id-like values preserve leading zeros.
- Only gemini-3.8-flash is used. One retry on 503 within a shared 3-second deadline; SDK retries disabled. Other errors fall back to rules for /understand.
- Unknown items before measured quantities now survive, including `Selvi ku marigold 2 kg`. The bank compares unknown_terms arrays exactly and reports response sources.
- Web business screens, Dexie v2 and generic logic were inherited from the prior session; no web code changed here.

## Evidence

- `pnpm check`: passed (lint, format, TS and Pyright); `pnpm build:web`: passed.
- Rules: 373/373, including 31 added preset/flower cases. [Report](../../tests/results/latest.md).
- Live API with key: 373/373, ALL source=rules because Gemini returned 429 quota errors. [Report](../../tests/results/http.md). No successful live AI parse or AI accuracy score claimed.
- Adapter probes with mocked responses: schema has no additionalProperties, custom units/unknown terms and identifiers convert, 503 retries once, 429/504 do not retry, deadline cancels.
- Real browser at 390px, real API: tailor `Selvi blouse 51 52 55` saves length/chest/waist and asks shoulder; `14` merges into the same entry; bare ₹840 offers Paid/Credit; `Door 12 20 litre` offers 20/2 and saves 2 L / ₹120.
- Created Malar Flowers via /business/new with rose ₹300/kg; `Murugan rose 2 kg` + new-customer yes saved ₹600 credit. Reopened IndexedDB and asserted all saved records. Inspected mobile/desktop; no mobile horizontal overflow.
- /understand invalid input: HTTP 400 VALIDATION_ERROR. No real phone mic, audio transcription success, offline audio queue, v1 migration or native-language review verified.
- Pitch evidence remains **92.5% on 40 unseen entries/payments (37/40)**, before tuning. Current bank is regression evidence, not a fresh accuracy measurement.
- Docker ([0016](../decisions/0016-server-tamil-voice-piper.md)): `docker compose up --build` runs web :3000 and API :8000 with no `.env`; root `.env.example`; `POST /speak` speaks Tamil with Piper when the browser has no Tamil voice. Checked before this merge: build from a clean copy, every page 200, `/speak` 200 WAV and 400/503 cases, CORS, headless Chromium greeting through `/speak`. Not checked: voice quality by ear, a real phone.

## Continue

Use [TODO](../TODO.md) as the single work list. Verify live AI/transcription after quota resets; Android speech needs HTTPS, but owner said to skip deployment for now. Demo video and pitch deck remain owner submission tasks. Rotate the exposed key after the hackathon.

Run: `pnpm dev` (web :3000, API :8000); `?type=1` enables typing. Gemini key only in ignored `apps/api/.env`; never print or commit it. Servers/browser started in this session are stopped before completion.
