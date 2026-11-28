# Document map and ownership

Documents marked "stage N" are created at that stage of the `project-flow` skill; link them here once they exist.

| Location | Owner / purpose |
| --- | --- |
| [Brief](product/brief.md) and [pitch](product/pitch.md) | Owner's build brief (source of truth until the PRD is approved) and pitch |
| [PRD](product/PRD.md) (stage 1) | Product intent: users, journeys, features by phase, scope, metrics |
| [TRD](architecture/TRD.md) (stage 2) | Architecture, stack, API conventions (envelopes, errors), IndexedDB data model, web architecture |
| [API contracts](api/README.md) (stage 3) | The source of truth for HTTP behaviour, one file per phase in `api/endpoints/` |
| [Build order](architecture/build-order.md) (stage 3) | Phase sequence with backend and UI exit criteria |
| [Page map](web/PAGES.md) (stage 3) | Page map: route, access, endpoints, states |
| [Decisions](decisions/INDEX.md) and [spec issues](decisions/spec-issues.md) | Settled choices; unresolved conflicts between documents |
| [Current handoff](handoff/current.md) | Current stage, state and evidence |
| [TODO](TODO.md) | Single active work list |
| [Core logic](topics/core-logic.md) | Shared business pipeline, invariants and verification evidence |

Update the owned document when behaviour changes. A change to API behaviour updates the contract before the code.
