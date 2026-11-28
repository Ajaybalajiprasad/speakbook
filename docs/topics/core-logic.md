---
about: Generalized recording, clarification, edits and record-backed queries; core audit evidence.
files: [apps/api/app/rules/*.py, apps/web/src/logic/*.ts, apps/web/src/db/*.ts]
checked: 2026-11-28
---
# Generalized core logic

One business profile supplies the vocabulary, prices, units and ordered presets. The same parser, turn handler and ledger code serve every trade. The backend is stateless; customer records and entries stay in IndexedDB.

## Recording and edits

1. Parse the transcript against the active business; preserve custom names, numeric/text details and identifier strings. Resolve a spoken unknown item before applying a default item's preset. Never take an item from another trade.
2. `fields` controls positional parsing; `required_fields ?? fields` controls follow-ups in preset order. An explicit [] requires none. Resolve exactly one customer. Ask which customer/item/quantity/amount is missing, and confirm new customers before creating them.
3. Keep one open question. Merge explicit values from its answer, including spoken money; do not replace an amount with a catalog calculation. A new named customer's payment starts its own turn.
4. Confirm low confidence (<0.7) before a write. Unexplained overflow requires a named clarification; another unresolved answer cannot bypass that gate. Unresolved corrections are rejected without changing records.
5. Use quantity × price only in the priced unit. Ask a missing measured quantity instead of assuming one; an explicitly spoken sale amount may have quantity null.
6. Check unusual values against the same customer's same item (and same unit for quantities). Validate follow-ups and corrections too; each confirmed field is tracked separately.
7. Ordinary entries create separate ledger rows ([0017](../decisions/0017-explicit-corrections.md)). Only explicit corrections and answers to an open question update a row. Unknown named corrections never fall back to someone else's record; ambiguous names require selection.
8. Sale/payment writes, correction and undo update the running balance in the same transaction. A sale adds unpaid money, a payment subtracts it, and a paid sale adds no debt.

Custom extra keys participate in the four most-used customer columns even if they were not preset. Custom units survive spoken replies. Database migration preserves the vendor's stored prices, fields and bounds rather than replacing them by demo name.

## Questions

Filters execute locally on stored matches. `Filter.kind` selects sales or payments; absent/null keeps both ([0018](../decisions/0018-sales-payment-query-filter.md)). Thus a ₹100 sale plus a ₹100 payment gives sales ₹100, receipts ₹100 and balance ₹0. Generic ID/text fields can be filters; ambiguous customer names are resolved before querying. Zero matches say no records; answer templates use only results (0009).

## Queued records

Queued transcription and application use the recording's vendorId, even if the active business changes mid-request. Another business's question is not shown after a switch. Audio stays queued through an unsaved clarification and is deleted when that draft saves or is explicitly declined; unresolved audio remains available as say-again. Queue behavior was checked with mocked transcription, not real recorded audio.

## Evidence from the audit

- Existing bank: 373/373 rule cases. This is regression evidence, not unseen accuracy.
- Targeted in-process probes: digit-bearing products (`10mm bolt`), numeric/text/ID fields, leading zeros, ID followed by money/quantity, new customer beside unknown item, explicit corrections, generic ID query.
- All 87 existing paid/credit/cash aliases across the six non-Tamil regional lexicons recognized standalone Paid/Credit choices. Full new payment sentences retain customer and amount.
- Real browser + real rules API: separate sales, correction/undo balances, different-customer payment, missing item and quantity, explicit reply amount, unknown field confirmation, ID/text follow-ups, learned columns, sale/payment totals, unusual follow-up/correction, overflow clarification and rejection of unresolved answers.
- Browser: ambiguous named corrections and queries target only the selected customer; real IndexedDB v1 upgrade preserved a modified demo price, bounds and ledger.
- Required-field browser checks: original named tailor flow asks only shoulder, [] survives editor save/reopen, flags move with reordered fields, optional values retain positional parsing and omitted subsets retain legacy follow-ups.
- Queue browser checks used mocked transcription to verify vendor ownership and retention through a question.

## Required fields and remaining verification

Optional `required_fields` is implemented ([0019](../decisions/0019-required-fields.md)). Existing omitted/null profiles retain every preset as mandatory; [] disables these follow-ups. The item editor has an “Ask if missing” checkbox per field. Fresh blouse demos require chest/waist/shoulder independently of positional length/chest/waist order. Existing businesses are preserved; change their checkboxes to adopt a subset. No database version upgrade is needed.

Successful live Gemini parsing, real Android mic/audio and complete multilingual natural-language coverage remain unverified. The rule fallback is strongest in Tamil/English; the other six lexicons cover numbers and intent words, while full understanding requires AI. Honest pitch accuracy remains 92.5% on the original 40 unseen entries/payments, before tuning.
