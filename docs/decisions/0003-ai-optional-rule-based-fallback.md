# 0003 AI model optional; rule-based reader as default

Status: accepted | Date: 2026-11-28

Context: the hackathon requires code that starts with no secret keys, but the brief sends every transcript to an LLM.
Decision: no key is required to run. When a free key is set, an AI model reads transcripts and questions. Without one, a rule-based reader handles the 10 voice-flow commands.
Rejected: key required (breaks the submission rule); AI-only with a canned demo (cannot handle live speech).
