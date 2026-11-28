# 0016 Server Tamil voice with Piper; Docker Compose runs both apps

Status: accepted | Date: 2026-11-28

Context: desktop Chrome has no Tamil `speechSynthesis` voice, so Tamil replies fell back to English (TRD known limit). Judges will not install a voice. The Round 2 rules ask for `docker compose up` with no keys, and for as few API keys as possible.
Decision: `POST /api/v1/speak` turns reply text into WAV with Piper (`piper-tts`, ONNX on CPU, no key) and the voice `ta_IN-rasa_female-medium` (CC-BY-4.0, AI4Bharat Rasa data, 64 MB, downloaded into the API image at build time). The web uses the browser's own voice when the device has one for the language, else the server voice for `ta`, else the English fallback as before. A root `docker-compose.yml` builds and runs the web (:3000) and the API (:8000) with no `.env`.
Rejected: Gemini or Google Cloud text to speech (needs a key and quota); Meta MMS Tamil (`mms-tts-tam`, non-commercial licence, PyTorch); eSpeak NG alone (robotic); Google Translate's unofficial voice URL (against its terms).
Consequences: the API image grows by about 64 MB plus onnxruntime. A reply needs the API reachable; offline or with no voice file the Tamil reply is silent (the text stays on screen). Only Tamil has a server voice; other languages keep the browser voice or English. The voice's licence asks for attribution (README). `piper-tts` 1.8 is GPL-3.0-or-later: fine for an open-source repo and for serving speech, but a closed commercial build that ships the image must review it (deck: third-party risks).
