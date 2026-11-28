# API agent guide

Read the [root guide](../../AGENTS.md), the [TRD](../../docs/architecture/TRD.md) (envelopes, auth, pagination, IDs, errors, data model) and the contract for the phase you are building ([index](../../docs/api/README.md)). The contract is the source of truth: if code and contract must differ, change the contract first and say so.

FastAPI, Pydantic v2, Python 3.12, async I/O. Stateless: no database, no auth, no repositories (TRD section 3). Layout: `app/main.py` (app, CORS, access log, `/health`, routers); `app/core/config.py` (settings: `GEMINI_API_KEY`, `GEMINI_MODEL`, `WEB_ORIGIN`); `app/shared/envelope.py` (`ok()`, `AppError`, error handlers, 422 -> 400 remap); `app/understand/{router,schemas,service}.py` (service tries Gemini, then rules); `app/rules/{parser,numbers,normalize}.py` and `app/rules/lexicon/{en,ta,others}.py` (key-less parser; Tamil and English full, the other six number words and keywords only, decision 0010); `app/ai/gemini.py` (`google-genai` client, prompt, output schema, timeouts); `app/transcribe/router.py` (multipart audio -> Gemini). Routers stay thin; every route returns the TRD's success or error envelope. Never log request text, names or audio.

No unit, integration or end-to-end tests unless the owner asks. Check each endpoint with one real `curl` request for the success case and the main error case, compared with the contract.

Run tools through uv in this directory (`uv run ruff check .`, `uv run pyright`) or the root `pnpm` scripts.
