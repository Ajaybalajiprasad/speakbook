# 0010 Rule parser: full coverage for Tamil and English, keywords only for the rest

Status: accepted | Date: 2026-11-28

Context: TRD section 13 asked the key-less rule parser to cover the 10 brief voice-flow commands in all 8 languages. That is 80 phrasings in script and romanised forms, too much for a prototype due 30 Nov 2026.
Decision (owner, 2026-11-28): the rule parser fully covers Tamil and English (native script and romanised, all 10 voice-flow commands). Telugu, Kannada, Malayalam, Bengali, Marathi and Gujarati get number words and intent keywords only. With `GEMINI_API_KEY` all 8 languages work fully.
Rejected: all 8 languages by rules (time); rules for Tamil only (the demo needs English too).
Consequences: without a key, the six other languages can mishandle customer, item and trade-field phrases; the web still answers "Didn't catch that" on `unclear`. Demo in those languages needs the key.
