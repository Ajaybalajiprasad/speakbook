# 0008 Gemini 3.8 Flash through google-genai, rules on failure

Status: accepted | Date: 2026-11-28

Context: 0003 makes the AI optional; the owner's zero-cost rule rules out paid providers.
Decision: with `GEMINI_API_KEY` set, the API calls `gemini-3.8-flash` (stable, free tier, audio input, structured output; checked on aistudio.google.com 2026-11-28) through the `google-genai` Python SDK with a JSON response schema. The model name is the `GEMINI_MODEL` setting. On timeout (2.5 s), quota, network or invalid JSON, `/understand` falls back to the Python rule parser and reports `source: "rules"`.
Rejected: Claude or OpenAI (no free tier); `gemini-2.5-flash` (deprecated, rerouted 1 Dec 2026); a preview model (can be withdrawn on two weeks' notice); calling Gemini from the browser (exposes the key).
