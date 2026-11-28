# 0014 The bills intent takes an optional customer

Status: accepted | Date: 2026-11-28

Context: the tailor flow needs one customer's bill, not everyone's.
Decision: `bills` takes an optional customer; with one, only that bill is shown. Contract [phase-1-api.md](../api/endpoints/phase-1-api.md) is updated. On the result card, the check mark dismisses and the cross undoes. The bill language follows the first app-language pick.
Rejected: a separate single-bill intent (more surface for the same words).
Consequences: changing the app language later does not change the bill language; Settings does.
