# Page map

All routes are client components with no auth (one vendor per phone, [0001](../decisions/0001-one-vendor-per-phone-no-login.md)); every read is scoped to the active vendor. Records come from IndexedDB (`useLiveQuery`), so "endpoints" below lists only API calls. Bottom nav on every route: Home, Customers, Ask, Settings. Shared voice states on any page with a mic: idle, listening, parsing, asking (one question open), saved, error ("Didn't catch that, say it again." plus two vibrations; "server not reachable" note when the API is down).

Build phases: W1 is the core with a bare `/` (mic, transcript, JSON/result text, no styling); W2 builds the real screens ([build order](../architecture/build-order.md)).

## Routes

| Route | Phase | Endpoints | Shows |
| --- | --- | --- | --- |
| `/` | W1 bare, W2 full | `GET /health` on open; `POST /understand`; `POST /transcribe` (queue only) | Redirects to `/onboarding` until `appLanguage` is saved; giant mic "Press and speak"; language switch (one tap between English and the last other language); today's sales tile (opens `/sales`); pending credit tile (opens `/customers?filter=owes`); last 5 entries with Gave/Got arrows and words; result card (customer, item, quantity, date, ✓ dismiss, ✗ undo); PendingBadge with queued count; spoken greeting on open |
| `/onboarding` | polish | none | First open only: Intro (wordmark, illustration, "Your voice. Your business.", Get started); any route redirects here until a language is saved, and here redirects to `/` after |
| `/onboarding/language` | polish | none | Language cards (native script + English); a tap opens the voice check and speaks its title |
| `/onboarding/[lang]/voice` | polish | none (`GET /health` only on recognition errors) | Hold-the-mic check: "Got it" with the heard words, or "Try once more", mic denied, no speech; Skip always shown; unknown `lang` redirects to `/onboarding/language` |
| `/onboarding/[lang]/business` | polish | none | Six trade cards + "Other business" list; Continue opens `/onboarding/[lang]/setup?trade=<id>` |
| `/onboarding/[lang]/setup` | polish | none | Shop name (typed, or hold the mic in the field and say it), optional owner name (Home greets "Hello, <name>!"); Let's start / I'll do it later create a new, empty business; "Try with sample data" opens the seeded demo vendor for the trade (else the default demo); each then saves the language (ends onboarding); unknown `trade` redirects to business |
| `/customers` | W2 | none | All / Owes switch with counts, Send bills button; one card of rows: avatar, name, the vendor's top `extra` values on one line (else owes / all clear), balance (✓ at 0) |
| `/customers/[id]` | W2 | none | Customer name, balance with words, action row (Bill and Remind open WhatsApp with the shop name, Call when a phone is on file), full entry history newest first with Gave/Got arrows; unknown id shows not found |
| `/ask` | W2 | `POST /understand` (`screen:"ask"`) | Big mic with waves (same as Home); spoken and written answer from the filter result; matching list (sorted per filter); example questions as one card of rows |
| `/sales` | polish | none | Entries: today's sales and money received, then the latest 200 entries (sales and payments) grouped by day with each day's sales total; + New entry opens `/entry`; each row opens the customer |
| `/entry` | polish | `POST /understand` (same voice turn as Home) | New entry: mic, example sentence for the chosen kind (sale, payment, credit), result card after saving |
| `/settings` | W2 | `GET /health` (shows AI on/off) | App language, bill language, beeps on/off (`setEarcons`), active demo vendor |
| `/bills` | W2 | none (this month's bills, built from records every time the page opens; the `bills` intent opens it) | One row per bill: customer, total, language, shop name under the title; each bill expands to show the date-wise lines that will be sent; WhatsApp button opens `wa.me` with the text pre-filled and then reads "Sent" (kept for the browser session) |

## States per route

| Route | Loading | Empty | Error and edge | Success |
| --- | --- | --- | --- | --- |
| `/` | Seed running on first open ("Setting up demo data"); `parsing` after release | No entries: sales 0, pending 0, "No entries yet" in the list | Release under 1 s or empty transcript, `unclear`, API unreachable (the "say it again" state above); `VALIDATION_ERROR` treated the same; mic permission denied: message with how to allow; no Web Speech support: message, queue path not used online | Saved: spoken one-sentence reply, one vibration, result card; `asking` shows the single question, reads it out, then opens the mic by itself for up to 6 s (stops 1.5 s after speech ends; nothing heard keeps the question without an error); tap answers and hold-to-talk still work; choice question shows a tap sheet |
| `/` offline | none | none | Recording kept, badge count +1; on reconnect each item: `AI_NOT_CONFIGURED` -> item "say it again" (dismiss or re-record), `EXTERNAL_SERVICE_ERROR` / `PAYLOAD_TOO_LARGE` -> stays queued with retry, or "say it again" for too large | Item applied and confirmation spoken, recording deleted |
| `/customers` | Skeleton rows | "No customers" | none (local data) | List |
| `/customers/[id]` | Skeleton | "No entries yet" under the name | Unknown id: "Customer not found" with link back | History + balance |
| `/ask` | `parsing` | Before first question: tappable example questions in the app language that run the question | Same voice error states as `/`; zero rows: "No records found for that."; `unclear`: "Didn't catch that, say it again." | Answer sentence and list |
| `/settings` | none | none | `/health` fails: AI status shows "unknown" | Changes apply immediately; vendor switch changes all screens |
| `/bills` | Skeleton | No customer with entries this month or a balance: "No bills yet" | none | Rows with WhatsApp buttons; no phone on file -> `wa.me/?text=` so the vendor picks the contact; nothing sent automatically |
