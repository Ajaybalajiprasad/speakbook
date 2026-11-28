# 0018 Distinguish sales from payments in record queries

Status: accepted | Date: 2026-11-28

Context: a filter over all entries could sum a sale and its payment as two positive amounts when asked for sales revenue. The owner approved an optional sale/payment filter during the core-logic audit.
Decision: add nullable/optional `Filter.kind` (`sale` or `payment`) for entry queries. Explicit sales/revenue questions select sales; payment/receipt questions select payments. Omitted/null preserves all-entry queries. The client filters before sorting, limiting or aggregating; balance queries still use the complete ledger. Answers remain deterministic templates over stored matches (0009).
Rejected: making all totals sales-only, which would silently change existing generic transaction queries; counting payments as sales, which double counts revenue.
Consequences: a ₹100 sale and a ₹100 payment produce sales ₹100, receipts ₹100 and balance ₹0. No second AI answer call or server-side records are introduced.
