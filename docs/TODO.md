# Active work

This is the only active task list. [Spec issues](decisions/spec-issues.md) holds discrepancies and evidence.

Core logic:
- [x] Audit Claude implementation against original voice flows; fix generic parser, follow-ups, explicit edits, balances, query kinds and queue ownership.
- [x] Owner approved required_fields separate from ordered presets; validate subset, preserve legacy defaults, expose editor controls and configure fresh blouse demo.

Submission and verification:
- [x] Merge verified rework to main, push both branches and restore public GitHub visibility.
- [x] Complete generic-business Gemini adapter, schema and bounded 503 retry.
- [x] Add preset/flower regression cases and verify typed flows through the real backend.
- [ ] Verify successful Gemini parsing and audio transcription after quota resets (current key returns 429); no AI accuracy score yet.
- [ ] Try on an Android phone over HTTPS: real mic, spoken replies, vibration, install sheet and offline queue. Deployment deferred by owner this session.
- [x] Verify real IndexedDB v1 upgrade with modified demo metadata and ledger fixtures; prices/bounds/records preserved.
- [ ] Demo video (3 min max), pitch deck PDF, submission by 30 Nov 2026 11:59 pm. Quote 92.5% on 40 unseen entries/payments (37/40), not the tuned regression score.
- [ ] Rotate Gemini key after the hackathon; keep it only in ignored apps/api/.env or host environment.
- [ ] Listen to the server Tamil voice (`docker compose up --build`, Tamil, desktop Chrome); swap to the male Rasa voice if it sounds better.
- [ ] Pitch deck: list third-party dependencies (Chrome Web Speech, optional Gemini, Piper GPL-3.0, voices CC-BY / CC-BY-SA / IndicTTS licence for te and ml, Render/Vercel free tiers). API image is about 1.2 GB with 7 voices.

Small UI follow-ups:
- [ ] Spoken reply could mention a price taken from the price list.
- [ ] Delivery date on customer history.
- [ ] Bill item list on /bills.
- [ ] Units on measurement columns.
