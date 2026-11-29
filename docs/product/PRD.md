# SpeakBook — Product Requirements Document

**Version:** 0.2 | **Status:** Approved | **Date:** 2026-11-28

Source: [brief](brief.md) (spec) and [pitch](pitch.md) draft 3 (problem, users, metrics). Hackathon submission deadline: 30 Nov 2026, 11:59 pm.

## 1. Executive summary

| Item | Value |
| --- | --- |
| What | A mobile-first web voice notebook: a vendor holds one button, says an entry, and hears it read back. |
| For | One-person or family-run small vendors in India: milk, tailoring, bike repair, tea stalls. |
| Differentiator | Speak in a regional language, English or a mix. The app adapts its columns to the trade (litres, measurements, vehicle numbers) with no setup. |
| Earns | Not needed for the hackathon; v0 is a free prototype. |

## 2. Problem statement

| Who hurts | Today | Why it fails |
| --- | --- | --- |
| Milk vendor | Marks litres in a notebook at each door | Skips entries when rushed; loses money to "we didn't take milk that day" |
| Tailor | Measurements on scraps of paper | Page lost; re-stitching for free; "same as last time" cannot be answered |
| Mechanic | Memory and paper | Cannot say what was changed last service |
| Tea stall owner | Memory | Forgets who took credit |
| Family helpers | Cannot read the owner's notebook | Cannot tell who owes what |

Hands are busy, so writing does not happen. Most of the roughly 6.3 crore MSMEs (over 99% micro) have no bookkeeping tool.

## 3. Vision

A vendor records any entry in a few seconds, in their own language, without stopping work. Every customer gets a clear date-wise bill, and a wrong number is caught by read-back, confirmation and one-word undo.

## 4. Target users

### Vendor (the only role in v0)

| Aspect | Detail |
| --- | --- |
| Goals | Record sales, credit, payments and trade details by voice; ask who owes what; send bills |
| Context | Age 25 to 60; basic Android phone; standing, riding or working with hands; noisy places |
| Language | Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Indian English; often mixed in one sentence; number words in any of them |
| Constraints | Large text and labels (own language plus English); one short spoken reply per action; result must be knowable without looking (vibration) |
| Access | One vendor per phone; no login (decision 0001) |

Customers and family helpers are beneficiaries only: they receive bills or check records through the vendor's phone. They have no screens.

## 5. User journeys

### Vendor

1. First open: choose app language (once); pick a demo vendor (milk, tailor or mechanic) and bill language in Settings.
2. Open app: hear a greeting; see sales today, total pending credit, last 5 entries.
3. Record: hold mic, say "Door 12, two litres"; hear "Door 12, two litres, saved", feel one vibration, see a card with ✓ and ✗ buttons.
4. Complete a missing field: app asks one question; vendor answers by voice; same record updates.
5. Fix a slip: say "No, three litres" or "Undo"; app confirms by voice.
6. Credit and payment: "Kumar, two teas, credit" then "Kumar paid 180"; balance shown, green at zero.
7. Ask: on Home, use the same mic to ask "Who hasn't paid this month?" or "Last service for TN 22 AB 1234?"; hear a one-sentence answer and see the list.
8. Month end: say "Send bills"; WhatsApp opens with one pre-filled bill per customer.
9. No network: the mic records audio instead; recordings wait with a pending badge and are understood when the phone is back online (needs the optional AI key; without it each waiting item asks the vendor to say it again).

## 6. Core features

Phases are in build order; each depends only on earlier ones. Brief references: V1-V10 are voice-flow steps 1-10; R = Responses; W = When things go wrong; T = Technical requirements.

### Phase 1 — Foundation

| Feature | Description |
| --- | --- |
| Setup language (T) | Picked once on first open; changeable in Settings. Supported: ta, te, kn, ml, bn, mr, gu, en. All labels in that language plus English, large text. |
| Indian locale (W accents) | Speech uses the Indian locale of the chosen language (ta-IN, te-IN, kn-IN, ml-IN, bn-IN, mr-IN, gu-IN, en-IN); never US English; falls back to en-IN. |
| Demo vendors (T) | Three vendors (milk, tailor, mechanic), each with 5 customers and 2 weeks of entries. Switchable in Settings; one active at a time; switching changes all data shown. |
| Customers and entries store (T) | Each entry is a free-form record (customer, item, quantity, unit, amount, date, due date, notes, plus trade-specific fields). Each customer holds a running balance. |
| Item prices | Each vendor has a price per item (milk per litre, tea per cup, blouse stitching). When no amount is spoken, amount = quantity × price, so "two teas" becomes 30 rupees and today's sales can be totalled. Demo vendors come with prices. |
| Settings screen (T) | App language, bill language, active demo vendor. |
| Screens shell (T) | Navigation between Home, Customers, Ask, Settings. |

### Phase 2 — Voice entry

| Feature | Description |
| --- | --- |
| Home screen (V1) | Giant round "Press and speak" mic, today's sales, last 5 entries. Greeting spoken in the user's language on open. |
| Voice input (V2, W background voices) | Hold-to-talk is the normal control. After the app speaks a follow-up question, it may listen for up to 6 seconds for the answer and stops after 1.5 seconds of silence. This state is shown on screen; there is no wake word or continuous listening. |
| Understanding (T, W mixed languages) | The API contract defines parser intents and fields. Accepts regional, English or mixed speech; number words in any supported language become digits before saving. Works without a key for the core voice flows (decision 0003). |
| Save and read-back (V2, R) | Saves, then speaks one short sentence in the user's language ("Door 12, two litres, saved"). Money spoken in rupees, shown as digits. |
| Result card (V2) | Shows customer, item, quantity, date with ✓ and ✗. Updates when a field changes. |
| Vibration (R) | Once on save, twice on error. |
| Missing trade detail (V3) | If a key field is missing ("Shoulder is missing, tell me?"), asks; the answer ("Shoulder 14") is merged into the same entry and card. |
| One clarifying question (W low confidence) | On low confidence or a missing key field, asks exactly one question ("Which customer?", "How much?") and merges the answer into the same record. |
| Unusual value check (W) | If a value is far from that customer's usual pattern (20 litres for a house that takes 2; waist 13), asks "Did you say 20 or 2?" before saving. |
| Similar names (W) | If two customers match, asks "Selvi at Door 5, or Selvi at Door 18?"; answer by voice or tap. |
| New customer (W) | Unknown name: "New customer Murugan, save?"; customer created only after "yes". |
| Correction (V9) | "No, three litres" edits the last entry; replies "Changed. Door 12, three litres." |
| Undo (V10) | "Undo" deletes the last entry; replies "Removed Door 12 entry." |
| Unclear audio (W noise) | Recording under 1 second or empty transcript: says "Didn't catch that, say it again."; saves nothing; two vibrations. |
| Spoken reply voice (T) | Speaks in the language the user spoke; where the phone lacks that voice, falls back to en-IN. |

### Phase 3 — Credit and customers

| Feature | Description |
| --- | --- |
| Credit entry (V4) | "Kumar, two teas, credit" adds the amount to Kumar's balance; replies "Kumar, 30 rupees credit. Total due 180." |
| Payment (V5) | "Kumar paid 180" reduces the balance; replies "Kumar paid 180 rupees. Balance zero." Balance turns green at zero. |
| Running balance (T) | Each customer's balance is always the sum of credits minus payments; correction and undo update it. Every entry with an amount counts as credit (milk is billed monthly, tailoring on delivery) unless the vendor says it was paid now ("cash", "paid"). |
| Pending credit total (V1) | Home shows the total pending credit across customers. |
| Customers screen (T) | List with balances. Shows the vendor's 4 most-used extra fields as columns (tailor sees measurements, milk vendor sees litres). Columns follow usage, not setup. |
| Customer history (T) | Tapping a customer shows the full entry history, newest first, with the balance. |

### Phase 4 — Ask

| Feature | Description |
| --- | --- |
| Questions (T) | The Home mic handles questions and entries. |
| Answer from records (T, R) | Question is turned into a filter over stored entries; the answer is one spoken sentence using only the matching records, with a list on screen. |
| Unpaid list (V6) | "Who hasn't paid this month?" answers with count and names with amounts, listed sorted by amount (largest first). |
| Vehicle history (V7) | "Last service for TN 22 AB 1234?" speaks the latest service (date, work, amount) and shows that vehicle's history. |
| No result (W) | Says "No records found for that."; never invents data. |

### Phase 5 — Bills

| Feature | Description |
| --- | --- |
| Send bills (V8) | "Send bills" builds one bill per customer with a balance or entries in the period, replies "Bills ready for 14 customers. Opening WhatsApp." |
| Bill content | Date-wise entries and total, written in the customer's language (set per customer, defaulting to the bill language in Settings). |
| WhatsApp share link | Opens a WhatsApp share link with the text pre-filled; the vendor taps send. Nothing is sent automatically. |

### Phase 6 — Offline

| Feature | Description |
| --- | --- |
| Offline recording (W offline) | When the phone is offline, holding the mic records audio instead of live speech recognition. The recording is kept on the phone in a queue; a "pending" badge shows the count. |
| Processing on return | When back online, queued recordings are sent in order to the backend, which turns each into text and understands it with the AI model; the app then saves the result and speaks the confirmations, asking any clarifying question per item. |
| Without an AI key | Queued items cannot be turned into text; each one is shown as "say it again" and removed after the vendor re-records or dismisses it (decision 0007). |

## 7. Business model

Not needed for the hackathon.

## 8. Success metrics (v0)

Pilot targets from the pitch (200 vendors, 3 months). The hackathon prototype is judged on the demo; these guide what the app must make measurable.

| Metric | Definition |
| --- | --- |
| Daily use | At least 60% of vendors still record by voice every working day after 8 weeks |
| Accuracy | At least 90% of entries saved with no manual fix (from corrections and undo) |
| Disputes | At least 50% fewer disputes and re-work than the month before |
| Collection | Credit pending over 30 days drops at least 30% |
| Replacement | At least half of vendors stop using paper notes |
| Demo (hackathon) | Starts without secret keys; all 10 voice-flow steps work in a 3-minute video |

## 9. Out of scope (v0)

- Accounts, login or passwords (one vendor per phone)
- Multi-device use or cloud sync
- Real payments or UPI
- GST invoices
- Native mobile app (web only)
- Continuous or hands-free listening
- Sending WhatsApp messages automatically (only a pre-filled share link)
- Customers' own screens or logins
- Loan applications (payment history is a side benefit only)

## 10. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Setup | Public repo starts without any secret key. An AI model is used when a free key is set; a rule-based reader handles the 10 voice-flow commands otherwise (decision 0003). |
| Devices | Mobile-first, basic Android phones, Chrome; large text and tap targets |
| Latency | Spoken reply starts within about 3 seconds of releasing the mic (target) |
| Accuracy safeguards | Read-back on every entry; unusual-value check; one-word undo and correction |
| Privacy | Records stay on the phone (decision 0006); the backend stores nothing. One vendor's records are never shown to another. Voice is captured during hold-to-talk or the short, visible follow-up listen; no wake word or continuous listening. Audio is kept only during processing or in the offline queue. |
| Money | Rupees only, whole-number digits shown and spoken; balance equals credits minus payments |
| Reliability | A failed save changes nothing and vibrates twice; "Never invent data" on all answers |
| Language | 8 locales; fall back to en-IN when a recognition or voice locale is missing |

## 11. Resolved questions and known limits

Owner's answers, 2026-11-28:

| # | Question | Answer |
| --- | --- | --- |
| 1 | Business model? | Not needed for the hackathon (section 7). |
| 2 | Records on the phone or on the server? | On the phone, in IndexedDB; the backend stores nothing ([decision 0006](../decisions/0006-records-on-phone-stateless-backend.md)). |
| 3 | Offline, given browser speech recognition needs network? | Record audio while offline, queue it on the phone, and have the backend transcribe it with the AI model on reconnect; without a key, queued items say "say it again" ([decision 0007](../decisions/0007-offline-audio-queue-gemini-transcribe.md)). |

Known limit: regional voices are missing on many phones; spoken replies then fall back to Indian English (en-IN), so a reply may not be in the user's language.
