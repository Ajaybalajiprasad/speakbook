# 0006 Records stay on the phone; the backend is stateless

Status: accepted | Date: 2026-11-28

Context: PRD open question 2. No accounts and one vendor per phone (0001) leave the server no identity to store records under; the deadline is 30 Nov 2026.
Decision: all records (vendors, customers, entries, balances, settings, offline queue) live in the browser's IndexedDB through Dexie. The web owns matching, balances, checks, undo, correction and bills. The FastAPI backend (0002) stores nothing: no database, no auth; each request carries the context it needs (customer names, item prices, language).
Rejected: server database keyed by a device ID (adds a DB, hosting cost and a privacy story for no demo benefit); browser-only with no backend (the owner chose a backend, and it keeps the Gemini key off the phone).
Consequences: clearing site data or changing phones loses the records; demo vendors reseed on next open. No sync (0004).
