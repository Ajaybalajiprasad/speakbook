# 0011 Build order: one backend phase, two web phases

Status: accepted | Date: 2026-11-28

Context: [0005](0005-six-phase-build-order.md) planned six sprints, each with a contract, backend and UI. The API has three small endpoints and the web owns all logic, so six backend sprints would be empty.
Decision (owner, 2026-11-28, "build it"): one backend phase builds `/health`, `/understand` and `/transcribe` from one contract file. The web has W1 (core: store, seed, voice, apply logic) and W2 (screens). The six PRD phases stay the feature grouping in the PRD only.
Rejected: keeping six sprints (empty backend phases, more pauses than a 30 Nov deadline allows).
Consequences: [build order](../architecture/build-order.md) replaces the per-phase sprints; the owner's per-stage review pauses are skipped until the app works.
