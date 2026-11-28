# 0013 A repeated sale within 2 minutes is a correction

Status: superseded by 0017 | Date: 2026-11-28

Context: vendors restate a quantity ("2 litre" then "3 litre") and expect one entry, not two.
Decision: a sale with the same customer, item and date within 2 minutes of the last one, but a different quantity, replaces that entry. A correction that names a customer changes that customer's latest entry. Both phrasings give one 3 L / Rs 180 entry in the milk flow.
Rejected: always adding a new entry (double counts balances); requiring the word "correction" (vendors do not say it).
Consequences: a genuine second delivery of a different quantity within 2 minutes is merged; the card's undo (X) is the way out.
