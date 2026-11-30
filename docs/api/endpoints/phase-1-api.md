# Phase 1: API (health, understand, transcribe, speak)

**Endpoints:** 4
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
| `customers` | string[] | no | Names and aliases only, max 200 entries, each max 60 chars. May be empty |
| `business` | Business | no | The active vendor's own items, prices, units and field presets ([0015](../../decisions/0015-business-profile-presets.md)). Replaces the old `trade` and `items {item: price}` |

The parser has no trade-specific logic: items, prices, units and the order of fields are vendor data. Any small business works by filling `business`.

#### Business

| Field | Type | Nullable | Rule |
| --- | --- | --- | --- |
| `name` | string | no | Shop name, max 80 chars. Shown to the AI as context only |
| `trade` | string | no | Free text ("tailor", "flower shop"), max 60 chars. Context for the AI only; the rule parser ignores it |
| `default_item` | string | yes | Name of one `items` entry used when no item is spoken ("Door 12 rendu litre" for a milk vendor). `null`: no default. Must match an item name, else 400 |
| `items` | Item[] | no | Max 50. May be empty |

#### Item

| Field | Type | Nullable | Rule |
| --- | --- | --- | --- |
| `name` | string | no | 1-40 chars, unique (case-insensitive). Returned as `ParsedResult.item` |
| `aliases` | string[] | no | Other spoken forms in any script ("paal", "பால்"), max 10, each max 40 chars. May be empty |
| `price` | integer | yes | Rupees per unit. `null`: no fixed price |
| `unit` | string | yes | Unit implied by the item ("L", "kg", "cup", "pc", "muzham"), max 20 chars. `null`: counted, no unit |
| `fields` | string[] | no | Ordered preset of the details recorded with this item ("length", "chest", "waist"), max 12, each 1-40 chars, `snake_case` advised. May be empty |
| `required_fields` | string[] | yes | Optional subset of `fields`, max 12, each 1-40 chars. Omitted/null requires all fields; `[]` requires none. Unknown field names return 400 |
| `field_aliases` | object `{alias: field}` | no | Spoken names of the fields ("idupu": "waist", "இடுப்பு": "waist"), max 40 keys, alias max 40 chars. Each value must be one of `fields`, else 400 |

`required_fields` controls follow-up questions only; positional parsing always follows `fields`. Missing required values are asked in `fields` order. Older profiles with omitted/null `required_fields` keep all preset fields required. An explicit empty list disables required-field follow-ups ([0019](../../decisions/0019-required-fields.md)).

A field whose name contains the word `number`, `no`, `id` or `vehicle` (split on `_` and spaces) is **id-like**: its value is preserved as a string, including numeric identifiers and leading zeros; positional bare numbers do not fill it.

#### How the parser uses `business`

1. **Items** come only from `items` (names and aliases; case, spacing, Tamil/Latin script and common spellings are tolerated, and the parser's built-in translations of common item words, e.g. "paal" for "milk", count only when they name one of these items). No item is ever taken from another trade.
2. **Named fields** first: a field name or alias next to a number ("waist 30", "இடுப்பு 30", "30 waist") sets `extra.<field>`. Configured text values stay as text ("colour red", "work description oil change"). Id-like fields preserve their string spelling and leading zeros ("tracking id 00123"), and never consume a following quantity or rupee amount.
3. **Preset filling**: when two or more bare numbers remain, they fill the item's remaining non-id fields in preset order ("Selvi blouse 51 52 55" with `fields ["length","chest","waist",...]` is length 51, chest 52, waist 55). Numbers beyond the preset are reported in `unknown_terms` (as digits) with `confidence` 0.5.
4. **Quantity and amount** for an item with fields: a unit word ("2 kg"), a rupee word or ₹ ("400 rupees"), a number directly before the item word ("two blouse", "ரெண்டு ப்ளவுஸ்"), a single remaining bare number ("pant rendu", "blouse rendu, chest 34" are quantity 2), and a bare number at or above the item's own `price`, which is the amount ("service ... 650" with service 500). So a lone measurement needs its field name ("blouse length 51"). For an item without fields: the first bare number is the quantity, a second one the amount, and a single bare number at or above the spoken item's price is the amount ("puncture 100").
5. **Unknown item**: words in the item's place that match no item ("Murugan two kg rose flowers 300" at a tailor) become `item` as spoken ("rose flowers") and are listed in `unknown_terms`; another item is never substituted. A field word the item does not define ("sleeve 20" for an item without `sleeve`) is still set in `extra` and listed in `unknown_terms`.
6. **Plates**: an Indian vehicle plate goes to the item's first id-like field, else the first id-like field of any item, else `vehicle_number`. Upper case, no spaces.
7. **Bare amount**: a customer with a bare number and no item, unit or payment word is money when the number is at least the cheapest `items` price (any number when no item has a price); see `amount` below.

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
| `item` | string | yes | The matching `business.items[].name` (by name or alias, any script); if no item is spoken, `business.default_item` (except a bare amount, below); an unmatched spoken item is returned as heard and listed in `unknown_terms`; else `null` |
| `quantity` | number | yes | Decimal allowed (1.5). Number words converted to digits. `null` when not spoken |
| `unit` | string | yes | `L`, `kg`, `cup`, `pc` when such a unit word is spoken; else the item's `unit`, including the item's own unit word when spoken ("3 muzham" for jasmine with unit `muzham`); else `null`. Max 20 chars |
| `amount` | integer | yes | Rupees, only when spoken. The web computes quantity x price otherwise. A customer with a bare number and no item, no unit and no payment word ("Kumar 840", "குமாருக்கு 840") is an amount when N is at least the cheapest `business.items` price (any N when no item has a price): `entry` with `amount` N, `quantity` and `item` null, `paid:false`; the web then asks "paid or credit?". Below that price it is a quantity, with the usual item rule ("Door 12 rendu", milk 60 → 2 L milk) |
| `paid` | boolean | no | `true` when paid now ("cash", "paid") and always for `payment`; default `false` (credit) |
| `date` | string `YYYY-MM-DD` | yes | `context.today` for `entry` and `payment` unless another date is spoken; `null` for every other intent |
| `due_date` | string `YYYY-MM-DD` | yes | Delivery or due date. A bare weekday means its next occurrence after `today` |
| `notes` | string | yes | Leftover free text worth keeping |
| `extra` | object | no | Item fields from the presets (`chest`, `waist`, `vehicle_number`, `work`...), named or filled in preset order. Values are number or string; `{}` when none. Id-like values upper case, no spaces |
| `unknown_terms` | string[] | no | Words that look like an item or field the vendor has not defined ("rose flowers", "sleeve"), and numbers left over after the preset is full ("60"). `[]` when none. The web can offer to add them to the business |
| `choice_index` | integer | yes | 0-based, only for `choice` |
| `filter` | Filter | yes | Only for `question` |
| `expression` | string | yes | Only for `calc`: the sum to work out, digits and `+ - * / ( ) .` only, max 80 chars ("120+60+90", "5*60", "30/2*5"); `null` for every other intent |
| `confidence` | number 0-1 | no | Rules: 0.9 clear parse, 0.5 guessed (including any `unknown_terms`), 0.0 `unclear`. AI: model's own value |

`correction` carries only the fields to change; every other field is `null` / `false` / `{}` / `[]`. A field answer carries only `extra`. The client asks for missing items/measured quantities, confirms low-confidence parses before writes, and resolves unexplained preset overflow instead of dropping it. Ordinary entries add rows; explicit corrections and follow-up answers update a selected row ([0017](../../decisions/0017-explicit-corrections.md)). Fields not listed as set in an example are `null` (`paid` false, `extra` `{}`, `confidence` as given).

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
| `calc` | Arithmetic or a price question with no customer: "120 plus 60 plus 90", "5 litre milk evvalavu" (quantity × the item's price), "2 litre 30 rupees, 5 litre evvalavu" (30 ÷ 2 × 5). The web works it out and speaks the result; nothing is saved | expression |
| `unclear` | Nothing usable; web says "Didn't catch that, say it again." | none |

On `screen:"ask"` the parser prefers `question`. "No" followed by a new value is a `correction`, not `no`, whatever `awaiting` is.

### Filter

| Field | Type | Nullable | Meaning |
| --- | --- | --- | --- |
| `target` | `balances` or `entries` | no | `balances`: customers with a balance; `entries`: sale/payment rows |
| `customer` | string | yes | Customer as in `ParsedResult.customer` |
| `kind` | `sale` or `payment` | yes | Optional entry-kind restriction for `target:"entries"`; omitted/null means both. Explicit sales/revenue questions use `sale`; receipts/payments questions use `payment`. Totals sum only the matching kind; balances remain computed from all ledger rows |
| `item` | string | yes | |
| `extra` | object | no | Exact-match item fields, e.g. `{"vehicle_number":"TN22AB1234"}`; `{}` if none |
| `date_from`, `date_to` | `YYYY-MM-DD` | yes | Inclusive. "This month" = first of the month to `today` |
| `unpaid_only` | boolean | no | `target:"balances"`: only balance > 0; `entries`: only unpaid sales |
| `sort` | `amount_desc` or `date_desc` | yes | `null` = web default (`date_desc`) |
| `limit` | integer | yes | Max rows; `null` = all |
| `answer` | enum | no | Which sentence the web speaks ([0009](../../decisions/0009-answers-composed-in-web.md)) |

`answer` kinds: `unpaid_list` (count, then name and amount for each, spoken top 3), `people` ("who paid", "who bought": matching entries grouped by customer, amounts summed, largest first; count, then name and amount, spoken top 3), `summary` (sales and receipts in the filtered entry set, plus current positive balances for the selected customers; spoken as sold/got/pending), `latest` (the newest matching entry: date, work or item, amount), `history` (matching entries newest first, count only spoken), `total` (sum of amounts; an entries total with no kind said counts sales only), `count` (number of rows). Any question that fits none uses `count`. Zero rows: web says "No records found for that," except a `total` over an otherwise valid customer scope, which returns zero.

---

## GET /health

**Auth:** Public. **Idempotency:** Idempotent. No request body. The web calls it on open (it also wakes a sleeping Render instance).

### Response: 200 OK

```json
{ "success": true, "data": { "status": "ok", "ai": true, "model": "claude-haiku-5-5" } }
```

| Field | Type | Nullable | Notes |
| --- | --- | --- | --- |
| `status` | string | no | Always `"ok"` |
| `ai` | boolean | no | `true` when `GEMINI_API_KEY` is set (audio transcription needs Gemini). Web shows queueing of offline audio only when `true` |
| `model` | string | yes | Model used by `/understand`: `ANTHROPIC_MODEL` when `ANTHROPIC_API_KEY` is set, else `GEMINI_MODEL` when `GEMINI_API_KEY` is set, else `null` |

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
    "customers": ["Kumar", "Door 12", "Selvi"],
    "business": {
      "name": "Ganga Tea Stall",
      "trade": "tea stall",
      "default_item": null,
      "items": [
        { "name": "tea", "aliases": ["chai", "டீ"], "price": 15, "unit": "cup", "fields": [], "field_aliases": {} },
        { "name": "milk", "aliases": ["paal", "பால்"], "price": 60, "unit": "L", "fields": [], "field_aliases": {} }
      ]
    }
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
      "notes": null, "extra": {}, "unknown_terms": [], "choice_index": null, "filter": null, "confidence": 0.9
    }
  }
}
```

`used_text` (string, not nullable) is the text that was parsed: `text` when `alternatives` is absent, otherwise the chosen alternative.

`source` is `"ai"` when the AI model returned valid output within about 3 s (5 s for Claude), else `"rules"`. The model is Claude (`ANTHROPIC_MODEL`, default `claude-haiku-5-5`) when `ANTHROPIC_API_KEY` is set, else Gemini. A 503 "high demand" from Gemini gets one quick retry inside that budget. Model timeout, quota (429), 503, network error or schema mismatch is never an error: it falls back to rules. An unparseable text is `200` with `intent:"unclear"`.

### Errors

| Status | Code | Condition |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Missing or invalid field, `text` empty or over 500 chars, unknown `language`, bad date, over 200 customers, over 50 items, duplicate item names, `default_item` not an item name, a `field_aliases` value not in that item's `fields` |
| 500 | `INTERNAL_ERROR` | Unhandled |

Never 502, 503 or 413.

### Choosing an alternative

When `alternatives` is sent, every candidate (the alternatives, plus `text` with confidence 0 if it is not among them) is parsed by the rules, which is fast and needs no key, and scored:

1. `intent:"unclear"` scores lowest.
2. `entry` / `payment` with no `awaiting`: one point each for a customer and for a number (`quantity`, `amount` or a numeric `extra`); both present is complete.
3. Any other intent, or an `entry` that answers an open `awaiting` question, counts as complete.

Ties go to the higher rules `confidence` (0.9 over 0.5), then the higher recognizer `confidence`, then the earlier candidate. The chosen text then goes through the normal path (AI model, else rules) and is returned as `used_text`. Example:

```json
{ "text": "door twelve to liter", "alternatives": [{"text":"door twelve to liter","confidence":0.82},{"text":"Door 12 two litre","confidence":0.61}], "language": "en", "context": {"today":"2026-11-28","customers":["Door 12"],"business":{"name":"Annam Milk","trade":"milk","default_item":"milk","items":[{"name":"milk","aliases":["paal"],"price":60,"unit":"L","fields":[],"field_aliases":{}}]}} }
```

returns `used_text:"Door 12 two litre"` with `customer:"Door 12"`, `quantity:2`.

### Notes

- With a key, the AI model gets the whole `business` profile and the rules in [How the parser uses `business`](#how-the-parser-uses-business), with worked examples 1, 3, 18, 20-23 as few-shot examples.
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
curl -F audio=@note.webm -F 'meta={"language":"ta","screen":"home","awaiting":null,"context":{"today":"2026-11-28","customers":["Door 12"],"business":{"name":"Annam Milk","trade":"milk","default_item":"milk","items":[{"name":"milk","aliases":["paal"],"price":60,"unit":"L","fields":[],"field_aliases":{}}]}}}' $API/transcribe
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
      "notes": null, "extra": {}, "unknown_terms": [], "choice_index": null, "filter": null, "confidence": 0.9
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

## POST /speak

**Auth:** Public. **Idempotency:** Idempotent (pure). **Content-Type:** `application/json`. Added by [0016](../../decisions/0016-server-tamil-voice-piper.md). The web calls it only when the browser has no voice for the language (every app language except `en` has a server voice).

### Request

| Field | Type | Required | Validation |
| --- | --- | --- | --- |
| `text` | string | yes | 1-500 chars after trimming |
| `language` | string | yes | One of `ta te kn ml bn mr gu` |

```
curl -X POST -H 'Content-Type: application/json' -d '{"text":"வணக்கம்","language":"ta"}' $API/speak -o reply.wav
```

### Response: 200 OK

`Content-Type: audio/wav`, mono 16-bit PCM, 22050 Hz. Body is the audio, not an envelope. `Cache-Control: no-store`; the web keeps its own in-memory cache.

### Errors

| Status | Code | Condition |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `text` missing, empty or over 500 chars; `language` not one of `ta te kn ml bn mr gu` |
| 503 | `VOICE_NOT_AVAILABLE` | Voice file not on the server (local dev without the download). Web stays silent |
| 500 | `INTERNAL_ERROR` | Unhandled |

Errors use the JSON envelope. Nothing is stored or logged.

---

## Worked examples (`/understand`, today = 2026-11-28, a Saturday)

Context for each unless noted: `customers ["Kumar","Door 12","Door 5","Selvi","Ravi"]`. Businesses (written short as `name price unit [fields]`; aliases and `field_aliases` empty unless shown):

- Milk: `default_item "milk"`, items `milk 60 L []`.
- Tea: `default_item "tea"`, items `tea 15 cup []`.
- Tailor: `default_item null`, items `blouse 400 null [length, chest, waist, shoulder, sleeve]`, `field_aliases {"idupu":"waist","இடுப்பு":"waist"}`.
- Mechanic: `default_item "service"`, items `service 500 null [vehicle_number, km, work]`.
- Flower shop: `default_item null`, items `rose 300 kg []`, `jasmine 40 muzham []` (aliases `malli`, `மல்லி`), `garland 150 pc []`.

Only non-default fields are shown in `result`; the rest are `null`, `paid:false`, `extra:{}`, `unknown_terms:[]`, `choice_index:null`, `filter:null`.

| # | Brief step | Request (`text`, language, awaiting) | `result` (non-default fields) |
| --- | --- | --- | --- |
| 1 | V2 | `Door 12 rendu litre`, ta, null; milk | `intent:"entry"`, `customer:"Door 12"`, `item:"milk"`, `quantity:2`, `unit:"L"`, `date:"2026-11-28"`, `confidence:0.9` |
| 2 | V2, script | `டோர் 12 ரெண்டு லிட்டர்`, ta, null; milk | Same as 1 |
| 3 | V3 | `Selvi blouse chest 36 waist 30 Friday delivery`, en, null; tailor | `intent:"entry"`, `customer:"Selvi"`, `item:"blouse"`, `date:"2026-11-28"`, `due_date:"2026-12-04"`, `extra:{"chest":36,"waist":30}`, `confidence:0.9` (quantity null: web uses 1) |
| 4 | V3 answer | `shoulder 14`, en, `{"kind":"field","field":"shoulder"}` | `intent:"entry"`, `extra:{"shoulder":14}`, `confidence:0.9` (`date` null; web merges into the open entry) |
| 5 | V4 | `Kumar rendu tea credit`, ta, null; tea | `intent:"entry"`, `customer:"Kumar"`, `item:"tea"`, `quantity:2`, `unit:"cup"`, `date:"2026-11-28"`, `paid:false`, `confidence:0.9` (amount null; web: 2 x 15 = 30) |
| 6 | V4, script | `குமார் ரெண்டு டீ கடன்`, ta, null; tea | Same as 5 |
| 7 | V5 | `Kumar paid 180`, en, null | `intent:"payment"`, `customer:"Kumar"`, `amount:180`, `paid:true`, `date:"2026-11-28"`, `confidence:0.9` |
| 8 | V5, script | `குமார் 180 ரூபாய் கட்டினார்`, ta, null | Same as 7 |
| 9 | V6 | `Who hasn't paid this month?`, en, null, screen `ask` | `intent:"question"`, `confidence:0.9`, `filter:{"target":"balances","customer":null,"item":null,"extra":{},"date_from":"2026-11-01","date_to":"2026-11-28","unpaid_only":true,"sort":"amount_desc","limit":null,"answer":"unpaid_list"}` |
| 10 | V7 | `Last service for TN 22 AB 1234?`, en, null, screen `ask`; mechanic | `intent:"question"`, `confidence:0.9`, `filter:{"target":"entries","customer":null,"item":null,"extra":{"vehicle_number":"TN22AB1234"},"date_from":null,"date_to":null,"unpaid_only":false,"sort":"date_desc","limit":null,"answer":"latest"}` |
| 11 | V8 | `Send bills`, en, null | `intent:"bills"`, `confidence:0.9` |
| 12 | V9 | `No, three litres`, en, null | `intent:"correction"`, `quantity:3`, `unit:"L"`, `confidence:0.9` (all else null, `date` null) |
| 13 | V10 | `Undo`, en, null | `intent:"undo"`, `confidence:0.9` |
| 14 | answer | `aamaa`, ta, `{"kind":"yes_no"}` | `intent:"yes"`, `confidence:0.9` |
| 15 | answer, script | `ஆமா`, ta, `{"kind":"yes_no"}` | Same as 14 |
| 16 | similar names | `Door 18`, en, `{"kind":"choice","options":["Selvi (Door 5)","Selvi (Door 18)"]}` | `intent:"choice"`, `choice_index:1`, `confidence:0.9` |
| 17 | noise | `hmm okay then`, en, null | `intent:"unclear"`, `confidence:0.0` |
| 18 | bare amount | `குமாருக்கு 840`, ta, null; milk | `intent:"entry"`, `customer:"Kumar"`, `amount:840`, `date:"2026-11-28"`, `paid:false`, `confidence:0.9` (`item` and `quantity` null; web asks paid or credit). With a payment word (`Kumar 840 paid`) it is example 7 |
| 19 | bare number below the cheapest price | `Door 12 rendu`, ta, null; milk | `intent:"entry"`, `customer:"Door 12"`, `item:"milk"`, `quantity:2`, `unit:"L"`, `date:"2026-11-28"`, `confidence:0.9` (2 < 60, so a quantity, not rupees) |
| 20 | preset, positional | `Selvi blouse 51 52 55`, en, null; tailor | `intent:"entry"`, `customer:"Selvi"`, `item:"blouse"`, `date:"2026-11-28"`, `extra:{"length":51,"chest":52,"waist":55}`, `confidence:0.9` (the tailor's own order; quantity null) |
| 21 | preset, named + positional | `Selvi blouse 51 52 idupu 30`, ta, null; tailor | `intent:"entry"`, `customer:"Selvi"`, `item:"blouse"`, `date:"2026-11-28"`, `extra:{"length":51,"chest":52,"waist":30}`, `confidence:0.9` (named waist first, then length and chest in order) |
| 22 | preset, too many numbers | `Selvi blouse 51 52 55 14 20 60`, en, null; tailor | `intent:"entry"`, `customer:"Selvi"`, `item:"blouse"`, `date:"2026-11-28"`, `extra:{"length":51,"chest":52,"waist":55,"shoulder":14,"sleeve":20}`, `unknown_terms:["60"]`, `confidence:0.5` |
| 23 | unknown item | `Murugan two kg rose flowers 300`, en, null; tailor | `intent:"entry"`, `customer:"Murugan"`, `item:"rose flowers"`, `quantity:2`, `unit:"kg"`, `amount:300`, `date:"2026-11-28"`, `unknown_terms:["rose flowers"]`, `confidence:0.5` (never `blouse`) |
| 24 | any business | `Murugan two kg rose 600`, en, null; flower shop | `intent:"entry"`, `customer:"Murugan"`, `item:"rose"`, `quantity:2`, `unit:"kg"`, `amount:600`, `date:"2026-11-28"`, `confidence:0.5` (new customer guessed) |
| 25 | item's own unit | `Selvi moonu muzham malli`, ta, null; flower shop | `intent:"entry"`, `customer:"Selvi"`, `item:"jasmine"`, `quantity:3`, `unit:"muzham"`, `date:"2026-11-28"`, `confidence:0.9` |
| 26 | price-level number | `Kumar service TN 22 AB 1234 650`, en, null; mechanic | `intent:"entry"`, `customer:"Kumar"`, `item:"service"`, `amount:650`, `date:"2026-11-28"`, `extra:{"vehicle_number":"TN22AB1234"}`, `confidence:0.9` (650 ≥ service price 500, so rupees, not `km`) |

Example 9 returns count and amounts only after the web runs the filter on IndexedDB; the API sees no balances.
