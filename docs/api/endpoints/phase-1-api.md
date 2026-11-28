# Phase 1: API (health, understand, transcribe)

**Endpoints:** 3
**Depends on:** none (stateless, no database, no auth; [0006](../../decisions/0006-records-on-phone-stateless-backend.md))
**Entities:** none stored. Shared shapes: `Context`, `Awaiting`, `ParsedResult`, `Filter` (below)
**Key outputs:** `ParsedResult` for the web's apply logic; the `/health` flag `ai`

**Base URL:** `/api/v1` (local `http://127.0.0.1:8000/api/v1`). Envelopes, error codes, CORS and limits follow [TRD section 4](../../architecture/TRD.md). No auth, no pagination, no idempotency (no side effects, nothing is stored or logged). JSON fields are `snake_case`; an absent field and `null` mean the same. TRD section 4 lists the endpoints against PRD phases (2, 4, 5, 6); the backend ships all three in one phase ([build order](../../architecture/build-order.md)).

Envelopes:

```json
{ "success": true, "data": {} }
{ "success": false, "message": "Human-readable", "error": { "code": "VALIDATION_ERROR", "details": { "errors": [{ "field": "language", "message": "must be one of ta te kn ml bn mr gu en" }] } } }
```

## Shared shapes

### Context (request, both parse endpoints)

| Field | Type | Nullable | Rule |
| --- | --- | --- | --- |
| `today` | string `YYYY-MM-DD` | no | Client's local (India) date. All relative dates resolve from it |
| `trade` | string | no | Active vendor's trade (`milk`, `tailor`, `mechanic`; any string is accepted, unknown values are treated as no hint) |
| `customers` | string[] | no | Names and aliases only, max 200 entries, each max 60 chars. May be empty |
| `items` | object `{item: price}` | no | Item name (lower case) to integer rupees, max 50 keys. May be empty |

### Awaiting (request, both parse endpoints)

`null` when no question is open. Otherwise one of:

| Value | Meaning | Parser behaviour |
| --- | --- | --- |
| `{"kind":"field","field":"shoulder"}` | App asked for a missing field | A bare number or short phrase becomes `intent:"entry"` with only `extra.<field>` set |
| `{"kind":"yes_no"}` | App asked a yes/no question | Answer becomes `yes` or `no` |
| `{"kind":"choice","options":["Selvi (Door 5)","Selvi (Door 18)"]}` | App asked which of 2+ customers | Answer becomes `choice` with `choice_index` (0-based) |
| `{"kind":"number"}` | App asked "How much?" or "Did you say 20 or 2?" | A bare number becomes `intent:"entry"` with only `quantity` set |

The parser cannot tell which field a `number` answer is for, so it always uses `quantity`; the web moves it to the field it asked about (e.g. `amount`). `options` has at most 5 entries.

### ParsedResult

| Field | Type | Nullable | Meaning |
| --- | --- | --- | --- |
| `intent` | enum | no | See intent list |
| `customer` | string | yes | Name as the speaker said it. If it matches a `context.customers` entry (same name or alias, any script or spelling the parser can map), the context spelling is returned; otherwise as heard, possibly native script. The web does the matching |
| `item` | string | yes | Lower-case item. A `context.items` key when it matches (script or romanised); if no item is spoken and `context.items` has exactly one key, that key (except a bare amount, below); otherwise as heard or `null` |
| `quantity` | number | yes | Decimal allowed (1.5). Number words converted to digits. `null` when not spoken |
| `unit` | string | yes | `L`, `kg`, `cup`, `pc` when spoken or implied by the item; else `null` |
| `amount` | integer | yes | Rupees, only when spoken. The web computes quantity x price otherwise. A customer with a bare number and no item, no unit and no payment word ("Kumar 840", "குமாருக்கு 840") is an amount when N is at least the cheapest `context.items` price (any N when `items` is empty): `entry` with `amount` N, `quantity` and `item` null, `paid:false`; the web then asks "paid or credit?". Below that price it is a quantity, with the usual item rule ("Door 12 rendu", milk 60 → 2 L milk) |
| `paid` | boolean | no | `true` when paid now ("cash", "paid") and always for `payment`; default `false` (credit) |
| `date` | string `YYYY-MM-DD` | yes | `context.today` for `entry` and `payment` unless another date is spoken; `null` for every other intent |
| `due_date` | string `YYYY-MM-DD` | yes | Delivery or due date. A bare weekday means its next occurrence after `today` |
| `notes` | string | yes | Leftover free text worth keeping |
| `extra` | object | no | Trade fields (`chest`, `waist`, `shoulder`, `vehicle_number`, `work`...). Values are number or string; `{}` when none. `vehicle_number` upper case, no spaces |
| `choice_index` | integer | yes | 0-based, only for `choice` |
| `filter` | Filter | yes | Only for `question` |
| `confidence` | number 0-1 | no | Rules: 0.9 clear parse, 0.5 guessed, 0.0 `unclear`. AI: model's own value |

`correction` carries only the fields to change; every other field is `null` / `false` / `{}`. A field answer carries only `extra`. Fields not listed as set in an example are `null` (`paid` false, `extra` `{}`, `confidence` as given).

### Intents

| Intent | Meaning | Fields used |
| --- | --- | --- |
| `entry` | A sale, service or order; also a field answer (only `extra` set) | customer, item, quantity, unit, amount, paid, date, due_date, notes, extra |
| `payment` | Customer paid money against balance | customer, amount, `paid:true`, date |
| `question` | Asks about records ("Who hasn't paid", "Last service for ...") | filter |
| `correction` | Changes the last entry ("No, three litres") | only the changed fields |
| `undo` | Delete the last entry | none |
| `bills` | "Send bills", "show the bills", "bill anuppu"; with a customer ("Door 12 bill", "send bill to Door 12") only that customer's bill | customer (optional) |
| `yes` | Affirmative answer ("yes", "aamaa", "ஆமா") | none |
| `no` | Negative answer when `awaiting` is `yes_no` and no new value is given | none |
| `choice` | Picks one of `awaiting.options` ("first one", "Door 18") | choice_index |
| `unclear` | Nothing usable; web says "Didn't catch that, say it again." | none |

On `screen:"ask"` the parser prefers `question`. "No" followed by a new value is a `correction`, not `no`, whatever `awaiting` is.

### Filter

| Field | Type | Nullable | Meaning |
| --- | --- | --- | --- |
| `target` | `balances` or `entries` | no | `balances`: customers with a balance; `entries`: sale/payment rows |
| `customer` | string | yes | Customer as in `ParsedResult.customer` |
| `item` | string | yes | |
| `extra` | object | no | Exact-match trade fields, e.g. `{"vehicle_number":"TN22AB1234"}`; `{}` if none |
| `date_from`, `date_to` | `YYYY-MM-DD` | yes | Inclusive. "This month" = first of the month to `today` |
| `unpaid_only` | boolean | no | `target:"balances"`: only balance > 0; `entries`: only unpaid sales |
| `sort` | `amount_desc` or `date_desc` | yes | `null` = web default (`date_desc`) |
| `limit` | integer | yes | Max rows; `null` = all |
| `answer` | enum | no | Which sentence the web speaks ([0009](../../decisions/0009-answers-composed-in-web.md)) |

`answer` kinds: `unpaid_list` (count, then name and amount for each, spoken top 3), `latest` (the newest matching entry: date, work or item, amount), `history` (matching entries newest first, count only spoken), `total` (sum of amounts), `count` (number of rows). Any question that fits none uses `count`. Zero rows: web says "No records found for that."

---

## GET /health

**Auth:** Public. **Idempotency:** Idempotent. No request body. The web calls it on open (it also wakes a sleeping Render instance).

### Response: 200 OK

```json
{ "success": true, "data": { "status": "ok", "ai": true, "model": "gemini-3.8-flash" } }
```

| Field | Type | Nullable | Notes |
| --- | --- | --- | --- |
| `status` | string | no | Always `"ok"` |
| `ai` | boolean | no | `true` when `GEMINI_API_KEY` is set. Web shows queueing of offline audio only when `true` |
| `model` | string | yes | `GEMINI_MODEL` when `ai`, else `null` |

### Errors

| Status | Code | Condition |
| --- | --- | --- |
| 500 | `INTERNAL_ERROR` | Unhandled |

---

## POST /understand

**Auth:** Public. **Idempotency:** Idempotent (pure; same input may differ between `ai` and `rules`). **Content-Type:** `application/json`.

### Request

| Field | Type | Required | Validation |
| --- | --- | --- | --- |
| `text` | string | yes | 1-500 chars after trim |
| `language` | enum | yes | `ta te kn ml bn mr gu en`. Hint for the parser; speech may be mixed |
| `screen` | `home` or `ask` | no (default `home`) | |
| `awaiting` | Awaiting or null | no (default `null`) | |
| `context` | Context | yes | |
| `alternatives` | `{text, confidence}[]` | no (default `null`) | 1-5 items. `text` 1-500 chars after trim, `confidence` 0-1. The recognizer's alternatives for the same utterance, best first; `text` should equal the first |

```json
{
  "text": "Kumar rendu tea credit",
  "language": "ta",
  "screen": "home",
  "awaiting": null,
  "context": {
    "today": "2026-11-28",
    "trade": "milk",
    "customers": ["Kumar", "Door 12", "Selvi"],
    "items": { "tea": 15, "milk": 60 }
  }
}
```

### Response: 200 OK

```json
{
  "success": true,
  "data": {
    "source": "rules",
    "used_text": "Kumar rendu tea credit",
    "result": {
      "intent": "entry", "customer": "Kumar", "item": "tea", "quantity": 2, "unit": "cup",
      "amount": null, "paid": false, "date": "2026-11-28", "due_date": null,
      "notes": null, "extra": {}, "choice_index": null, "filter": null, "confidence": 0.9
    }
  }
}
```

`used_text` (string, not nullable) is the text that was parsed: `text` when `alternatives` is absent, otherwise the chosen alternative.

`source` is `"ai"` when Gemini returned valid output within 2.5 s, else `"rules"`. Gemini timeout, quota, network error or schema mismatch is never an error: it falls back to rules. An unparseable text is `200` with `intent:"unclear"`.

### Errors

| Status | Code | Condition |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Missing or invalid field, `text` empty or over 500 chars, unknown `language`, bad date, over 200 customers |
| 500 | `INTERNAL_ERROR` | Unhandled |

Never 502, 503 or 413.

### Choosing an alternative

When `alternatives` is sent, every candidate (the alternatives, plus `text` with confidence 0 if it is not among them) is parsed by the rules, which is fast and needs no key, and scored:

1. `intent:"unclear"` scores lowest.
2. `entry` / `payment` with no `awaiting`: one point each for a customer and for a number (`quantity`, `amount` or a numeric `extra`); both present is complete.
3. Any other intent, or an `entry` that answers an open `awaiting` question, counts as complete.

Ties go to the higher rules `confidence` (0.9 over 0.5), then the higher recognizer `confidence`, then the earlier candidate. The chosen text then goes through the normal path (Gemini, else rules) and is returned as `used_text`. Example:

```json
{ "text": "door twelve to liter", "alternatives": [{"text":"door twelve to liter","confidence":0.82},{"text":"Door 12 two litre","confidence":0.61}], "language": "en", "context": {"today":"2026-11-28","trade":"milk","customers":["Door 12"],"items":{"milk":60}} }
```

returns `used_text:"Door 12 two litre"` with `customer:"Door 12"`, `quantity:2`.

### Notes

- Without a key, parsing is by rules. Full coverage (all 10 voice-flow commands) is Tamil and English in native script and romanised; the other six languages get number words and intent keywords only ([0010](../../decisions/0010-rule-parser-coverage-ta-en.md)). With a key all 8 work fully.
- Logs hold method, path, status, duration and `source`, never `text` or names.

---

## POST /transcribe

**Auth:** Public. **Idempotency:** Idempotent in effect (stores nothing); the web deletes the queued recording only after saving the result. **Content-Type:** `multipart/form-data`.

### Request

| Part | Type | Required | Validation |
| --- | --- | --- | --- |
| `audio` | file | yes | `audio/webm` (opus), 1 byte to 2 MB (about 2 min) |
| `meta` | JSON string | yes | `{language, screen?, awaiting?, context}`: the `/understand` request without `text` |

```
curl -F audio=@note.webm -F 'meta={"language":"ta","screen":"home","awaiting":null,"context":{"today":"2026-11-28","trade":"milk","customers":["Door 12"],"items":{"milk":60}}}' $API/transcribe
```

### Response: 200 OK

```json
{
  "success": true,
  "data": {
    "transcript": "Door 12 rendu litre",
    "source": "ai",
    "result": {
      "intent": "entry", "customer": "Door 12", "item": "milk", "quantity": 2, "unit": "L",
      "amount": null, "paid": false, "date": "2026-11-28", "due_date": null,
      "notes": null, "extra": {}, "choice_index": null, "filter": null, "confidence": 0.9
    }
  }
}
```

`transcript` (string, not nullable) is `""` when nothing was heard, with `result.intent:"unclear"`. `source` is always `"ai"`; there is no rules fallback for audio.

### Errors

| Status | Code | Condition |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `audio` or `meta` missing, `meta` not valid JSON or fails the context rules, audio not `audio/webm`, empty file |
| 413 | `PAYLOAD_TOO_LARGE` | Audio over 2 MB |
| 503 | `AI_NOT_CONFIGURED` | No `GEMINI_API_KEY`. Web marks the item "say it again" |
| 502 | `EXTERNAL_SERVICE_ERROR` | Gemini failed, quota, or more than 15 s. Web keeps the item queued and retries on the next reconnect or tap |
| 500 | `INTERNAL_ERROR` | Unhandled |

Check order: size, validation, key, Gemini. Nothing is stored; audio is read into memory and dropped.

---

## Worked examples (`/understand`, today = 2026-11-28, a Saturday)

Context for each unless noted: `customers ["Kumar","Door 12","Door 5","Selvi","Ravi"]`. Milk vendor: `trade:"milk"`, `items {"milk":60}`. Tea/tailor/mechanic examples state their items. Only non-default fields are shown in `result`; the rest are `null`, `paid:false`, `extra:{}`, `choice_index:null`, `filter:null`.

| # | Brief step | Request (`text`, language, awaiting) | `result` (non-default fields) |
| --- | --- | --- | --- |
| 1 | V2 | `Door 12 rendu litre`, ta, null; items `{milk:60}` | `intent:"entry"`, `customer:"Door 12"`, `item:"milk"`, `quantity:2`, `unit:"L"`, `date:"2026-11-28"`, `confidence:0.9` |
| 2 | V2, script | `டோர் 12 ரெண்டு லிட்டர்`, ta, null; items `{milk:60}` | Same as 1 |
| 3 | V3 | `Selvi blouse chest 36 waist 30 Friday delivery`, en, null; trade `tailor`, items `{blouse:400}` | `intent:"entry"`, `customer:"Selvi"`, `item:"blouse"`, `date:"2026-11-28"`, `due_date:"2026-12-04"`, `extra:{"chest":36,"waist":30}`, `confidence:0.9` (quantity null: web uses 1) |
| 4 | V3 answer | `shoulder 14`, en, `{"kind":"field","field":"shoulder"}` | `intent:"entry"`, `extra:{"shoulder":14}`, `confidence:0.9` (`date` null; web merges into the open entry) |
| 5 | V4 | `Kumar rendu tea credit`, ta, null; items `{tea:15}` | `intent:"entry"`, `customer:"Kumar"`, `item:"tea"`, `quantity:2`, `unit:"cup"`, `date:"2026-11-28"`, `paid:false`, `confidence:0.9` (amount null; web: 2 x 15 = 30) |
| 6 | V4, script | `குமார் ரெண்டு டீ கடன்`, ta, null; items `{tea:15}` | Same as 5 |
| 7 | V5 | `Kumar paid 180`, en, null | `intent:"payment"`, `customer:"Kumar"`, `amount:180`, `paid:true`, `date:"2026-11-28"`, `confidence:0.9` |
| 8 | V5, script | `குமார் 180 ரூபாய் கட்டினார்`, ta, null | Same as 7 |
| 9 | V6 | `Who hasn't paid this month?`, en, null, screen `ask` | `intent:"question"`, `confidence:0.9`, `filter:{"target":"balances","customer":null,"item":null,"extra":{},"date_from":"2026-11-01","date_to":"2026-11-28","unpaid_only":true,"sort":"amount_desc","limit":null,"answer":"unpaid_list"}` |
| 10 | V7 | `Last service for TN 22 AB 1234?`, en, null, screen `ask`; trade `mechanic` | `intent:"question"`, `confidence:0.9`, `filter:{"target":"entries","customer":null,"item":null,"extra":{"vehicle_number":"TN22AB1234"},"date_from":null,"date_to":null,"unpaid_only":false,"sort":"date_desc","limit":null,"answer":"latest"}` |
| 11 | V8 | `Send bills`, en, null | `intent:"bills"`, `confidence:0.9` |
| 12 | V9 | `No, three litres`, en, null | `intent:"correction"`, `quantity:3`, `unit:"L"`, `confidence:0.9` (all else null, `date` null) |
| 13 | V10 | `Undo`, en, null | `intent:"undo"`, `confidence:0.9` |
| 14 | answer | `aamaa`, ta, `{"kind":"yes_no"}` | `intent:"yes"`, `confidence:0.9` |
| 15 | answer, script | `ஆமா`, ta, `{"kind":"yes_no"}` | Same as 14 |
| 16 | similar names | `Door 18`, en, `{"kind":"choice","options":["Selvi (Door 5)","Selvi (Door 18)"]}` | `intent:"choice"`, `choice_index:1`, `confidence:0.9` |
| 17 | noise | `hmm okay then`, en, null | `intent:"unclear"`, `confidence:0.0` |
| 18 | bare amount | `குமாருக்கு 840`, ta, null; items `{milk:60}` | `intent:"entry"`, `customer:"Kumar"`, `amount:840`, `date:"2026-11-28"`, `paid:false`, `confidence:0.9` (`item` and `quantity` null; web asks paid or credit). With a payment word (`Kumar 840 paid`) it is example 7 |
| 19 | bare number below the cheapest price | `Door 12 rendu`, ta, null; items `{milk:60}` | `intent:"entry"`, `customer:"Door 12"`, `item:"milk"`, `quantity:2`, `unit:"L"`, `date:"2026-11-28"`, `confidence:0.9` (2 < 60, so a quantity, not rupees) |

Example 9 returns count and amounts only after the web runs the filter on IndexedDB; the API sees no balances.
