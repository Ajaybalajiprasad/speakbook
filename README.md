# SpeakBook

**A voice-first credit book for small vendors.**

Milk sellers, tailors, mechanics and tea stalls keep their accounts by speaking. Hold the mic, say *"Kumar rendu liter paal"*, and SpeakBook saves the sale and reads it back in the vendor's language.

**Live demo:** https://speakbook.kodliebe.me

---

## Features

- **One mic, no forms.** Sales, payments and corrections are entered by voice.
- **Indian languages.** Tamil, English, Telugu, Kannada, Malayalam, Bengali, Marathi and Gujarati.
- **Spoken replies.** Built-in Piper voices read every entry back, even when the phone has no voice for that language.
- **Records stay on the phone.** The ledger is stored on the device; the server keeps no customer data.
- **Works for any small business.** Items, prices and units come from the vendor's own setup.
- **Installable PWA.** Opens as a link in Chrome on Android; no app store needed.

## Quick start

Requires Docker.

```sh
docker compose up --build
```

| Service | URL |
| --- | --- |
| Web app | http://localhost:3000 |
| API health | http://localhost:8000/api/v1/health |

Open the web app in Chrome or Edge (speech recognition needs a Chromium browser). Four demo vendors load on first open. No `.env` file is needed. The first build downloads about 500 MB of voice models.

Optional settings are listed in `.env.example`; copy it to `.env` to change them.

## Tech stack

| Layer | Technology |
| --- | --- |
| Web | Next.js, React, TypeScript, Tailwind CSS, Dexie (IndexedDB) |
| API | FastAPI, Python 3.12, uv |
| Voice | Browser speech recognition, Piper text-to-speech |
| Deploy | Docker Compose, Render |

## Project structure

```
apps/web    Next.js PWA (screens, voice, on-device ledger)
apps/api    FastAPI service (understanding, transcription, speech)
docs        Product, architecture, API contracts and decisions
```

## Local development

```sh
pnpm install
uv --directory apps/api sync
pnpm dev
```

The web app runs on :3000 and the API on :8000. To hear server voices locally, download them once into `apps/api/voices` (the URLs are in `apps/api/Dockerfile`).

## Credits

- Tamil voice: [tinisoft/piper-ta_IN-rasa_female-medium](https://huggingface.co/tinisoft/piper-ta_IN-rasa_female-medium), CC-BY-4.0, trained on AI4Bharat's Rasa dataset ([arXiv 2407.14056](https://arxiv.org/abs/2407.14056)).
- Telugu, Kannada, Malayalam, Bengali, Marathi and Gujarati voices: [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) (see each voice's MODEL_CARD: openslr CC-BY-SA 4.0 data for kn, bn, mr, gu; IIT Madras IndicTTS data for te, ml).
- Speech engine: [Piper](https://github.com/OHF-Voice/piper1-gpl), GPL-3.0.
