# SpeakBook

A voice-first credit book for small vendors (milk, tailor, mechanic, tea stall). Hold the mic, say "Kumar rendu liter paal", and the sale is saved and read back in Tamil or English. See `docs/product/brief.md`.

## Run with Docker (recommended)

```sh
docker compose up --build
```

Open http://localhost:3000 in Chrome (speech recognition needs Chrome or Edge). The API is on http://localhost:8000 (`/api/v1/health`).

No `.env` file and no keys are needed. Four demo vendors load on first open. Replies in Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi and Gujarati use built-in Piper voices in the API container, so they work even when the browser has no voice for that language. The first build downloads about 500 MB of voices.

Optional settings: copy `.env.example` to `.env` and fill in the values you want.

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | empty | Optional. Better understanding of free speech; transcribes audio recorded offline. Without it the rule parser is used and offline audio shows "say it again" |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Gemini model name |
| `WEB_ORIGIN` | `http://localhost:3000,http://127.0.0.1:3000` | Origins the API accepts (CORS) |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api/v1` | API URL as the browser reaches it; baked into the web build, so rebuild after changing |
| `VOICES_DIR` | `voices` (`/app/voices` in Docker) | Folder with the Piper Tamil voice files |

## Run without Docker

```sh
pnpm install
uv --directory apps/api sync
pnpm dev
```

Web on :3000, API on :8000. For the server voices in local dev, download them once (Tamil shown; the other six URLs are in `apps/api/Dockerfile`):

```sh
mkdir -p apps/api/voices && cd apps/api/voices
curl -LO https://huggingface.co/tinisoft/piper-ta_IN-rasa_female-medium/resolve/main/ta_IN-rasa_female-medium.onnx
curl -LO https://huggingface.co/tinisoft/piper-ta_IN-rasa_female-medium/resolve/main/ta_IN-rasa_female-medium.onnx.json
```

Without them, replies are silent on browsers that lack a voice for the language (the text stays on screen).

## Credits

Tamil voice: [tinisoft/piper-ta_IN-rasa_female-medium](https://huggingface.co/tinisoft/piper-ta_IN-rasa_female-medium), CC-BY-4.0, trained on AI4Bharat's Rasa dataset ([arXiv 2407.14056](https://arxiv.org/abs/2407.14056)). Telugu, Kannada, Malayalam, Bengali, Marathi and Gujarati voices: [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) (see each voice's MODEL_CARD: openslr CC-BY-SA 4.0 data for kn, bn, mr, gu; IIT Madras IndicTTS data for te, ml). Speech engine: [Piper](https://github.com/OHF-Voice/piper1-gpl), GPL-3.0.
