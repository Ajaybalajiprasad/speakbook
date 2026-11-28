# SpeakBook — Technical Requirements Document

**Version:** 0.1 | **Status:** Approved (owner, 2026-11-28) | **Date:** 2026-11-28

Source: [PRD](../product/PRD.md) (approved 2026-11-28). Hackathon prototype due 30 Nov 2026, 11:59 pm. Rule for every choice below: the least machinery that delivers the PRD.

## 1. System architecture

```
Phone (Chrome, Android)
 └─ Next.js web app (client components)
     ├─ Web Speech API (xx-IN) ── speech to text while online
     ├─ MediaRecorder ─────────── audio while offline (decision 0007)
     ├─ speechSynthesis + navigator.vibrate ── replies
     ├─ IndexedDB via Dexie ───── ALL records, balances, settings, offline queue (0006)
     └─ fetch ──► FastAPI (stateless, no DB)
                   ├─ rule parser (Python, 8 languages) ── always available
                   └─ Gemini 3.8 Flash (google-genai) ── only if GEMINI_API_KEY (0008)
```

Principles:

- The phone is the system of record. The API is a pure function: transcript (or audio) plus context in, parsed JSON out. It stores and logs no user data.
- One API call per spoken turn. Everything after parsing (matching, checks, saving, balances, answers, bills, replies) happens in the web.
- Runs with no keys. A key improves understanding and enables the offline transcription; it is never required to start.

## 2. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Web | Next.js 16 App Router, React 19, TypeScript, Tailwind 4 (already scaffolded) | [0002](../decisions/0002-nextjs-web-fastapi-backend.md) |
| Local store | IndexedDB through Dexie 4 | Brief's storage; records on phone ([0006](../decisions/0006-records-on-phone-stateless-backend.md)) |
| Speech in | Web Speech API `SpeechRecognition`, Indian locale, fallback en-IN | Free, built into Chrome |
| Offline capture | `MediaRecorder` (audio/webm, opus) | [0007](../decisions/0007-offline-audio-queue-gemini-transcribe.md) |
| Speech out | `speechSynthesis` when the device has a voice for the language; else `POST /speak` (Piper, 7 Indian languages); else en-IN | Free, built in; Piper needs no key ([0016](../decisions/0016-server-tamil-voice-piper.md)) |
| API | FastAPI, Pydantic v2, Python 3.12, uv (already scaffolded) | [0002](../decisions/0002-nextjs-web-fastapi-backend.md) |
| Understanding | Rule parser; Gemini `gemini-3.8-flash` via `google-genai` 3.x when keyed | [0003](../decisions/0003-ai-optional-rule-based-fallback.md), [0008](../decisions/0008-gemini-flash-google-genai-rules-fallback.md) |
| Hosting (optional live link) | Vercel (web), Render free web service (API) | Free tiers, deploy from GitHub |

No database, ORM, auth library, queue, cache or state library.

## 3. Project structure

```
apps/web/src/
  app/                 routes: / (Home), /customers, /customers/[id], /ask, /settings, /bills; layout with bottom nav
  api/                 typed fetch modules: understand.ts, transcribe.ts, health.ts (unwrap envelope here)
  db/                  Dexie schema (db.ts), seed data for 3 demo vendors (seed/*.ts), queries (balances, sales, top fields)
  voice/               useHoldToTalk (recognition or recorder), speak(), vibrate(), locale map
  logic/               apply.ts (parsed result -> record), match.ts (customers), checks.ts (unusual, missing),
                       answer.ts (filter -> records), bills.ts, waLink.ts
  i18n/                labels and reply/answer/bill templates per language (ta te kn ml bn mr gu en)
  components/          MicButton, SavedCard, EntryList, PendingBadge, ChoiceSheet, ...
apps/api/app/
  main.py              app, CORS, error handlers, routers
  core/config.py       settings (env vars below)
  shared/envelope.py   ok()/fail() helpers, AppError, error handlers
  understand/          router.py, schemas.py (request, ParsedResult, Filter), service.py (AI then rules)
  rules/               parser.py, numbers.py, lexicon/<lang>.py (number words, keywords, units; script + romanised)
  ai/gemini.py         client, prompt, JSON schema, timeouts
  transcribe/router.py multipart upload -> gemini.py -> ParsedResult + transcript
```

`apps/api/AGENTS.md` still describes `domains/<d>/{router,service,repository}` and `shared/auth`; with no store and no auth this flatter layout replaces it (see section 16).

## 4. API conventions

### Base URL

`/api/v1`. Local `http://127.0.0.1:8000/api/v1`; the web reads it from `NEXT_PUBLIC_API_URL`.

### Endpoints (detail in [phase-1-api.md](../api/endpoints/phase-1-api.md); the backend builds all three in one phase, [0011](../decisions/0011-build-order-backend-one-phase-web-two.md))

| Method and path | Purpose | PRD phase that uses it |
| --- | --- | --- |
| `GET /health` | `{status:"ok", ai: bool, model: string or null}`; web calls it on open (also wakes Render) | 1 |
| `POST /understand` | JSON: transcript + context -> `{result: ParsedResult, source: "ai" or "rules"}` | 2 (questions used in 4, bills in 5) |
| `POST /transcribe` | multipart: `audio` file + `meta` JSON (same context as understand) -> `{transcript, result, source:"ai"}` | 6 |

`/understand` request:

```json
{
  "text": "Kumar rendu tea credit",
  "language": "ta",
  "screen": "home",
  "awaiting": null,
  "context": {
    "today": "2026-11-28",
    "customers": ["Kumar", "Door 12", "Selvi"],
    "business": {
      "name": "Ganga Tea Stall", "trade": "tea stall", "default_item": null,
      "items": [
        { "name": "tea", "aliases": ["chai", "டீ"], "price": 15, "unit": "cup", "fields": [], "field_aliases": {} },
        { "name": "blouse", "aliases": [], "price": 400, "unit": null,
          "fields": ["length", "chest", "waist"], "field_aliases": { "idupu": "waist" } }
      ]
    }
  }
}
```

- `context.business` is the vendor's own profile: free-text `trade`, optional `default_item`, and items with aliases, price, unit and an ordered `fields` preset plus spoken `field_aliases` ([0015](../decisions/0015-business-profile-presets.md)). The parser has no per-trade code: "Selvi blouse 51 52 55" fills the blouse preset in order. Full rules in the [contract](../api/endpoints/phase-1-api.md#how-the-parser-uses-business).

- `screen`: `home` or `ask` (on `ask` the parser prefers `question`).
- `awaiting`: what the app just asked, so a short answer parses right: `{"kind":"field","field":"shoulder"}`, `{"kind":"yes_no"}`, `{"kind":"choice","options":["Selvi (Door 5)","Selvi (Door 18)"]}`, `{"kind":"number"}`, or `null`.
- `context.customers`: names and aliases only (max 200); no balances or history leave the phone.

`ParsedResult` (the brief's JSON, extended):

```json
{
  "intent": "entry | payment | question | correction | undo | bills | yes | no | choice | unclear",
  "customer": "Kumar", "item": "tea", "quantity": 2, "unit": "cup",
  "amount": null, "paid": false, "date": "2026-11-28", "due_date": null,
  "notes": null, "extra": {}, "unknown_terms": [], "choice_index": null,
  "filter": null, "confidence": 0.9
}
```

- Brief fields kept as-is; added `bills` (V8), `yes`/`no`/`choice`/`unclear` (answers to the one clarifying question), `paid` (cash now), `choice_index`, `filter`, `confidence`, `unknown_terms` (spoken items or fields the business has not defined, and numbers beyond the preset).
- `unit` is a string: `L`, `kg`, `cup`, `pc` when spoken, else the item's own `unit` (any vendor unit, e.g. `muzham`).
- `amount` is filled only if spoken; the web computes quantity × price. `quantity` may be decimal (1.5 L); `amount` is integer rupees.
- Number words in any of the 8 languages (script or romanised, e.g. "rendu", "இரண்டு", "muppathi aaru") are digits in the output.
- `correction` carries only the fields to change ("No, three litres" -> `quantity: 3`).
- A field answer ("Shoulder 14" while awaiting `shoulder`) comes back as `intent: "entry"` with only `extra.shoulder = 14`; the web merges it.

`Filter` (questions only):

```json
{ "target": "balances | entries", "customer": null, "item": null, "extra": {"vehicle_number": "TN22AB1234"},
  "date_from": "2026-11-01", "date_to": "2026-11-28", "unpaid_only": true,
  "sort": "amount_desc | date_desc", "limit": null,
  "answer": "unpaid_list | latest | history | total | count" }
```

The web runs it on IndexedDB and fills the answer template ([0009](../decisions/0009-answers-composed-in-web.md)).

### Response envelopes

Defaults: `{ "success": true, "data": {...} }` and `{ "success": false, "message": "Human-readable", "error": { "code": "...", "details": {} } }`. Field errors in `error.details.errors` as `[{field, message}]`. FastAPI's 422 validation response is remapped to this envelope with 400.

### Authentication

None. Single device, no accounts ([0001](../decisions/0001-one-vendor-per-phone-no-login.md)); CORS is the only gate (section 8).

### Pagination

Not applicable: no list endpoints.

### Errors

| Code | HTTP | Condition |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | Missing/invalid field, unknown language, text over 500 chars |
| `PAYLOAD_TOO_LARGE` | 413 | Audio over 2 MB (about 2 min of opus) |
| `AI_NOT_CONFIGURED` | 503 | `/transcribe` without `GEMINI_API_KEY`; web marks the item "say it again" |
| `EXTERNAL_SERVICE_ERROR` | 502 | `/transcribe`: Gemini failed, timed out (15 s) or hit quota; web keeps the item queued and retries on the next reconnect or tap |
| `VOICE_NOT_AVAILABLE` | 503 | `/speak` without the voice file on the server; web stays silent (text is on screen) |
| `INTERNAL_ERROR` | 500 | Unhandled |

`/understand` never returns 502: AI failure falls back to rules. An unparseable transcript is a success with `intent: "unclear"`.

### Idempotency

Not needed: the API has no side effects. The web deletes a queued recording only after its result is saved, so a retry cannot double-save.

### Rate limits

None of our own; Gemini free-tier quotas apply (shown in AI Studio). Quota errors fall back to rules on `/understand`.

### Conventions

- Money: integer rupees everywhere (store, API, display); spoken as "N rupees".
- Dates: `YYYY-MM-DD` local dates (the client sends `today`, India time); stored timestamps are ISO 8601 with offset.
- Languages: codes `ta te kn ml bn mr gu en`; locales map to `xx-IN`.
- JSON fields `snake_case` in the API; web types mirror them in `src/api/`. Absent and `null` mean the same ("not spoken").

## 5. ID system

Client-generated `crypto.randomUUID()` strings as Dexie primary keys; no prefixes. The API sees no IDs.

## 6. Data model

IndexedDB database `speakbook`, Dexie schema version 2. Every read and write filters by the active `vendorId`, so one vendor's records never show under another (PRD privacy).

| Table | Key fields | Indexes |
| --- | --- | --- |
| `settings` | single row `id:"app"`: `appLanguage`, `billLanguage`, `activeVendorId`, `seeded` | id |
| `vendors` | `id`, `name`, `trade` (free text), `default_item`, `items [{name, aliases[], price, unit, fields[], field_aliases{}}]` (sent as `context.business`), `bounds` | id |
| `customers` | `id`, `vendorId`, `name`, `aliases[]` ("Door 12"), `language`, `phone?`, `balance` (integer, denormalised) | `vendorId`, `[vendorId+name]` |
| `entries` | `id`, `vendorId`, `customerId`, `kind` (`sale` or `payment`), `item`, `quantity`, `unit`, `amount`, `paid`, `date`, `dueDate`, `notes`, `extra {}`, `createdAt` | `vendorId`, `[vendorId+createdAt]`, `[vendorId+customerId]`, `[vendorId+date]` |
| `queue` | `id`, `vendorId`, `audio` (Blob), `mimeType`, `language`, `screen`, `createdAt`, `status` (`pending`, `retry`, `say_again`) | `[vendorId+createdAt]` |

Rules:

- `extra` holds the item's preset fields (chest, waist, vehicle_number, work...); keys come from the vendor's `fields`. Id-like values (plates) are stored normalised (upper case, no spaces).
- Balance = sum of unpaid `sale` amounts − sum of `payment` amounts. A sale counts as credit unless `paid` ("cash", "paid"). `balance` is updated in the same Dexie transaction as every entry add, edit or delete; `recomputeBalance(customerId)` exists for correction and undo.
- Today's sales = sum of `sale.amount` where `date` = today (credit and cash).
- Pending credit = sum of positive balances.
- "Last entry" for correction and undo = newest `createdAt` for the vendor.
- Top 4 columns = the 4 most frequent `extra` keys (plus `quantity` for unit trades) over the vendor's entries; computed on read.
- Seed: three vendors, 5 customers each, 2 weeks of entries dated relative to first open; written once when `seeded` is false. Switching vendor changes `activeVendorId` only.

## 7. Files and storage

Only the offline queue holds audio, as Blobs in IndexedDB; deleted when applied or dismissed. The API reads uploads into memory and keeps nothing.

## 8. Security

- No auth, no cookies, no user data on the server ([0006](../decisions/0006-records-on-phone-stateless-backend.md)).
- CORS: allow only `WEB_ORIGIN` (comma-separated list), methods GET and POST, no credentials.
- `GEMINI_API_KEY` lives only in the API's environment; never sent to or bundled in the web.
- Logs: method, path, status, duration, `source`. Never transcripts, customer names or audio.
- Size limits: text 500 chars, 200 customer names, audio 2 MB.
- Microphone only while the button is held; recognition and recorder are stopped on release and on page hide.

## 9. Integrations

| Service | Purpose | Failure handling |
| --- | --- | --- |
| Gemini API (`gemini-3.8-flash`, `google-genai` async client, `response_mime_type="application/json"` + `response_json_schema` with no free-form objects: `extra` is a list of `{name, value}` converted back) | Parse transcripts (primary reader when keyed); transcribe + parse queued audio (inline `Part.from_bytes`, `audio/webm`) | `/understand`: about 3 s budget, one quick retry on 503 "high demand", then any error (429 quota, 504, timeout, schema mismatch) -> rules. `/transcribe`: 15 s timeout -> `EXTERNAL_SERVICE_ERROR`. Free tier: 20 requests per day per model for `gemini-3.8-flash` (seen 2026-11-28) |
| Chrome Web Speech API | Speech to text, `lang = xx-IN`, `interimResults` off | `no-speech`/empty -> "Didn't catch that"; `language-not-supported` -> retry with en-IN; `network` -> treat as offline next press |
| `speechSynthesis` | Replies | No voice for `xx-IN` -> server voice (`/speak`), else en-IN voice with the English template |
| Piper (`piper-tts`, voices for ta te kn ml bn mr gu, in the API image) | Replies when the browser has no voice for the language | Voice file missing -> `VOICE_NOT_AVAILABLE`; any `/speak` failure -> reply not spoken, text stays on screen |
| WhatsApp `https://wa.me/<phone>?text=` | Bills | No phone -> `https://wa.me/?text=` (vendor picks contact). Nothing sent automatically |

Prompt: system text with the ParsedResult schema, the intent rules above, the business rules (items only from `business.items`, named fields first, then preset order, quantity/amount only with a unit, rupee word or price-level number, unknown items as spoken in `unknown_terms`), the context (customers, the whole `business` profile, today) and the 8-language number rule, plus few-shot pairs from the contract's worked examples; user text is the transcript. Temperature 0, thinking level low.

## 10. State machines

None server-side. Web-side, the voice turn is a small reducer: `idle -> listening -> parsing -> (asking -> listening)* -> saved | error -> idle`; the queue item states are in section 6.

## 11. Background work

None on the server. In the web: on the `online` event (and on app open while online), process `queue` oldest first, one at a time, speaking each confirmation.

## 12. Web architecture

- Rendering: every screen is a client component (`"use client"`); IndexedDB, speech and vibration exist only in the browser. The root layout is static; no server data fetching, no Server Actions, no route handlers.
- Routing: `/` Home, `/customers`, `/customers/[id]`, `/ask`, `/settings`, `/bills` (bill list after "Send bills"), with a bottom nav. First open with no `appLanguage` shows the language picker on `/`.
- Data layer: `dexie-react-hooks` `useLiveQuery` for reads, so cards, balances and lists update after every write. Writes go through `logic/apply.ts` only.
- API modules in `src/api/` unwrap the envelope and return typed `data` or throw an `ApiError` with `code`.
- Voice turn (`logic/apply.ts`), per PRD phase 2-5:
  1. Release under 1 s or empty transcript -> "Didn't catch that, say it again.", two vibrations, nothing saved.
  2. Call `/understand` with `awaiting` if a question is open.
  3. Match customer by name/alias (case-insensitive, prefix and edit distance ≤ 1): two matches -> choice question with tap sheet; none -> "New customer X, save?" and create only on `yes`.
  4. Resolve the item from business data; ask for a missing item or a missing measured quantity instead of assuming it. Fill amount = quantity × price only in the item's priced unit; if units differ, ask the amount. Low confidence (<0.7) requires read-back confirmation before writing; unresolved overflow values require a named clarification. Corrections with unresolved fragments are rejected without changing records.
  5. Unusual check: quantity or a numeric `extra` outside 0.5×-3× of that customer's median for the same field and item (and unit for quantities) (min 3 past values; else trade bounds from seed) -> "Did you say 20 or 2?" before saving.
  6. Save in one Dexie transaction (entry + balance), speak the reply template, vibrate once, show SavedCard (heard text, saved rows) with ✓ OK (dismiss), Edit (hint to say the fix) and ✗ Remove (undo).
  7. After saving, ask for each missing field in `required_fields ?? fields`, in preset order; the answer merges into the same entry. `fields` remains the positional parsing order; [] requires none. Existing profiles keep all fields required until edited; fresh blouse demos require chest, waist and shoulder ([0019](../decisions/0019-required-fields.md)).
  - Ordinary entries always add (0017); no time-based overwrite. `correction` edits the last entry or the uniquely selected customer's entry; `undo` deletes it; both update the balance and speak. Unknown/ambiguous customer targets never fall back to another customer. Follow-up edits and corrections run unusual-value checks before writing.
  - `question` -> run `filter` (including optional sale/payment kind) -> answer template + list; zero rows -> "No records found for that."
  - `bills` -> build one bill per customer with a balance or entries this month, speak "Bills ready for N customers. Opening WhatsApp.", open `/bills` where each row's WhatsApp button opens its `wa.me` link (a tap is needed: browsers block opening many links from one gesture).
- Home greeting: spoken in the app language on open; Chrome may block speech before the first tap, so if blocked it plays on the first touch.
- Bills: each bill uses the customer's `language`, else Settings `billLanguage`; date-wise entries and total.
- Templates: `i18n/<lang>.ts` holds labels, reply, question, answer and bill templates as functions of typed values; numbers shown as digits.
- Speaking: replies in the language of the transcript (= chosen recognition language); voices loaded via `voiceschanged`.
- Offline: `navigator.onLine` false at press -> MediaRecorder; PendingBadge shows `queue` count for the active vendor.
- Errors: API unreachable while online -> rules are unavailable too, so say "Didn't catch that, say it again." with two vibrations and show a small "server not reachable" note; nothing is saved.

## 13. Code conventions

- Web: all IndexedDB writes in `logic/` or `db/`, never in components; no `fetch` outside `src/api/`; money as `number` integers, never floats; user-facing strings only in `i18n/`.
- API: routers thin, logic in `service.py`/`rules/`; every route returns the envelope; no global mutable state except the Gemini client; no persistence of any kind.
- Rule parser lexicons: one file per language, each with number words (0-100, hundreds, thousand) in native script and romanised, intent keywords (paid, credit, cash, undo, no/correction, send bills, yes, no), units and trade words. Full coverage of the 10 brief voice-flow commands for Tamil and English; the other 6 languages get number words and intent keywords only ([0010](../decisions/0010-rule-parser-coverage-ta-en.md)). With `GEMINI_API_KEY` all 8 work fully.

## 14. Checks

`pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm build:web`. No automated tests (owner's rule). Each endpoint: one real `curl` for success and the main error, with and without the key. Each page: used in Chrome (desktop narrow width plus an Android phone for speech, vibration and voices), walking the 10 voice-flow steps in at least Tamil and English.

## 15. Local development

`pnpm install`, `uv --directory apps/api sync`, `pnpm dev` (web on 3000, API on 8000). Add `google-genai` with `uv add` and `dexie dexie-react-hooks` with pnpm at phase 2. Speech recognition needs `localhost` or HTTPS; test on a phone through the hosted link or a tunnel.

| Variable | Used by | Example |
| --- | --- | --- |
| `GEMINI_API_KEY` | API (optional) | empty = rules only |
| `GEMINI_MODEL` | API | `gemini-3.8-flash` |
| `WEB_ORIGIN` | API (CORS) | `http://localhost:3000,https://speakbook.vercel.app` |
| `NEXT_PUBLIC_API_URL` | Web | `http://127.0.0.1:8000/api/v1` |

Hosting (optional live link): web on Vercel (root `apps/web`), API on Render free web service (`uv sync` then `uvicorn app.main:app --host 0.0.0.0 --port $PORT`), env vars as above.

## 16. Gotchas and open questions

- Render free spins down after about 15 minutes idle; the first request can take 30-60 s. The web calls `/health` on open; before recording the demo, open the app once.
- Recognition output is in native script for regional locales (ta-IN returns "இரண்டு", not "rendu"); lexicons need both. Mixed speech may come back partly in Latin script.
- Chrome on Android may block `SpeechRecognition` and `MediaRecorder` on the mic at the same time; use one per press.
- `navigator.onLine` can be true with no internet; a recognition `network` error is the real signal.
- `navigator.vibrate` does nothing on iOS; Android Chrome only (PRD device target).
- Latency budget (PRD about 3 s): recognition end ~0.5 s, `/understand` rules < 0.1 s or Gemini ≤ about 3 s then rules, save and speak < 0.3 s. A cold Render start breaks it.
- Gemini free-tier quota is 20 requests per day for `gemini-3.8-flash` (429 `GenerateRequestsPerDayPerProjectPerModel-FreeTier`, seen 2026-11-28), and the model often returns 503 "high demand" or 504; the demo must also work in rules mode.
- Outside this stage: `apps/api/AGENTS.md` mentions repositories and `shared/auth`, which this TRD drops; update it when the API is built.
