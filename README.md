# SpeakBook

SpeakBook is a speaking-practice product; see `docs/product/brief.md`.

Run:

```sh
pnpm install
uv --directory apps/api sync
pnpm dev
```

Web on :3000, API on :8000. It starts with no secret keys; `GEMINI_API_KEY` in `apps/api/.env` (see `.env.example`) is optional.
