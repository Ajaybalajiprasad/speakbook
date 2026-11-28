# 0017 Ordinary entries add; explicit corrections edit

Status: accepted | Date: 2026-11-28

Context: the two-minute rule in 0013 replaced genuine second sales and could bypass unusual-value checks. The owner chose “Ordinary entries add; explicit corrections edit” during the core-logic audit.
Decision: every ordinary entry creates a separate ledger row. Only an explicit correction intent or an answer to the app's open question updates a row. A named correction resolves exactly one customer or asks which one; an unknown customer never falls back to someone else's latest entry. Changed quantities and fields pass the same unusual-value checks as new entries, before mutation.
Rejected: the automatic two-minute overwrite, because elapsed time cannot distinguish another sale from a correction.
Consequences: “Kumar two teas” followed by “Kumar three teas” records five teas across two rows. “No, four teas” updates the second row to four; undo then removes that row and recomputes the balance. This supersedes 0013.
