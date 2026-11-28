# Web agent guide

Read the [root guide](../../AGENTS.md), the [page map](../../docs/web/PAGES.md), the web section of the [TRD](../../docs/architecture/TRD.md) and the API contract for the phase you are building ([index](../../docs/api/README.md)).

Pages are derived from the contract: every request goes through a typed module per API resource in `src/api/`, whose types mirror the contract's response `data`. Unwrap the envelope there; pages never call `fetch` directly. Each page implements the loading, empty, error and success states listed in the page map. Use the `design` skill for interface work and look at each route once at desktop and narrow widths; the manager then runs the `user-tester` agent.

No unit, integration or end-to-end tests unless the owner asks. Check a page by using it.

From the root: `pnpm dev:web`, `pnpm --filter ./apps/web lint`, `pnpm --filter ./apps/web typecheck`, `pnpm build:web`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
