# Current handoff

Date: 2026-11-28
Track: full
Stage: 4/5 built; now "test hard and improve" round (owner, 2026-11-28): sentence bank in tests/, voice-loop upgrade (interim words, alternatives), PWA, reference-app study, persona runs
Gate: in progress. Not deploying until owner says "deploy". Browser facts: docs/topics/chrome-android-voice.md

Built, all committed through f98ce22: backend (`/health`, `/understand`, `/transcribe`; rule parser full for Tamil and English, keywords only for the 6 others; optional Gemini `gemini-3.8-flash`), web W1 core and W2 screens. Decisions: [0012](../decisions/0012-four-demo-vendors.md), [0013](../decisions/0013-repeat-sale-is-correction.md), [0014](../decisions/0014-bills-optional-customer.md).

Checked 2026-11-28 by persona testers in a browser with typed input (`?type=1`): milk vendor flow (Tamil, save, correction in both phrasings gives one 3 L / Rs 180 entry, unpaid list, bills) and tailor flow (vendor switch, blouse then shoulder follow-up, measurement columns, single-customer bill).

Not checked: real mic and speech recognition, spoken replies, vibration, offline audio queue, the Gemini key path, the 6 non-Tamil languages visually, an Android phone.

Next: owner work in the [TODO](../TODO.md); submission is due 30 Nov 2026 11:59 pm. Spec gaps in [spec issues](../decisions/spec-issues.md).
