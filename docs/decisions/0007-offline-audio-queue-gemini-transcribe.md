# 0007 Offline: queue recorded audio, transcribe on reconnect with Gemini

Status: accepted | Date: 2026-11-28

Context: PRD open question 3. Chrome's Web Speech API needs the network, so offline there is no transcript to queue.
Decision: when `navigator.onLine` is false at mic press, the web records with MediaRecorder (audio/webm) and stores the blob in IndexedDB with a pending badge. On the `online` event it sends each item, oldest first, to `POST /api/v1/transcribe`; the backend sends the audio to Gemini, which returns the transcript and the parsed result in one call. Without `GEMINI_API_KEY` the endpoint returns `AI_NOT_CONFIGURED` and the item is shown as "say it again".
Rejected: on-device speech-to-text such as Whisper in WASM (tens of MB download on basic phones, weak on Indian languages); queueing only a "you were offline" note (does not meet the brief).
Consequences: offline capture fully works only with a key. Queued audio is deleted once its result is applied or dismissed.
