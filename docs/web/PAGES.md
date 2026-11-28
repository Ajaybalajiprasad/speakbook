# Page map

All routes are client components with no auth (one vendor per phone, [0001](../decisions/0001-one-vendor-per-phone-no-login.md)); every read is scoped to the active vendor. Records come from IndexedDB (`useLiveQuery`), so "endpoints" below lists only API calls. Bottom nav on every route: Home, Customers, Ask, Settings. Shared voice states on any page with a mic: idle, listening, parsing, asking (one question open), saved, error ("Didn't catch that, say it again." plus two vibrations; "server not reachable" note when the API is down).

Build phases: W1 is the core with a bare `/` (mic, transcript, JSON/result text, no styling); W2 builds the real screens ([build order](../architecture/build-order.md)).

## Routes

| Route | Phase | Endpoints | Shows |
| --- | --- | --- | --- |
| `/` | W1 bare, W2 full | `GET /health` on open; `POST /understand`; `POST /transcribe` (queue only) | Language picker on first open (no `appLanguage`); giant mic "Press and speak"; today's sales; total pending credit; last 5 entries; result card (customer, item, quantity, date, ✓ dismiss, ✗ undo); PendingBadge with queued count; spoken greeting on open |
| `/customers` | W2 | none | Customer list with balance (green at 0) and the vendor's top 4 `extra` columns |
| `/customers/[id]` | W2 | none | Customer name, balance, full entry history newest first; unknown id shows not found |
| `/ask` | W2 | `POST /understand` (`screen:"ask"`) | Own mic; spoken and written answer from the filter result; matching list (sorted per filter) |
| `/settings` | W2 | `GET /health` (shows AI on/off) | App language, bill language, active demo vendor |
| `/bills` | W2 | none (bills built from records after `bills` intent) | One row per bill: customer, total, language, WhatsApp button opening `wa.me` with the text pre-filled |

## States per route

| Route | Loading | Empty | Error and edge | Success |
| --- | --- | --- | --- | --- |
| `/` | Seed running on first open ("Setting up demo data"); `parsing` after release | No entries: sales 0, pending 0, "No entries yet" in the list | Release under 1 s or empty transcript, `unclear`, API unreachable (the "say it again" state above); `VALIDATION_ERROR` treated the same; mic permission denied: message with how to allow; no Web Speech support: message, queue path not used online | Saved: spoken one-sentence reply, one vibration, result card; `asking` shows the single question and opens the mic again; choice question shows a tap sheet |
| `/` offline | none | none | Recording kept, badge count +1; on reconnect each item: `AI_NOT_CONFIGURED` -> item "say it again" (dismiss or re-record), `EXTERNAL_SERVICE_ERROR` / `PAYLOAD_TOO_LARGE` -> stays queued with retry, or "say it again" for too large | Item applied and confirmation spoken, recording deleted |
| `/customers` | Skeleton rows | "No customers" | none (local data) | List |
| `/customers/[id]` | Skeleton | "No entries yet" under the name | Unknown id: "Customer not found" with link back | History + balance |
| `/ask` | `parsing` | Before first question: hint text with two example questions | Same voice error states as `/`; zero rows: "No records found for that."; `unclear`: "Didn't catch that, say it again." | Answer sentence and list |
| `/settings` | none | none | `/health` fails: AI status shows "unknown" | Changes apply immediately; vendor switch changes all screens |
| `/bills` | none | No bills built (opened directly): "Say 'Send bills' on Home" | none | Rows with WhatsApp buttons; no phone on file -> `wa.me/?text=` so the vendor picks the contact; nothing sent automatically |
