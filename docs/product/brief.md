# SpeakBook — build brief (owner's spec, verbatim)

Source of truth for the product until the PRD is approved. Context: hackathon Round 2, "Build a working voice-first prototype for India", theme Livelihoods and small business. Submit by 30 Nov 2026, 11:59 pm: public GitHub code that starts without any secret keys, a YouTube demo of up to 3 minutes, a pitch deck PDF, and an optional live link.

---

You are building a mobile-first web app prototype called SpeakBook: a voice notebook for small vendors in India. Build it exactly as described below.

## USERS AND LANGUAGES
The users are one-person or family-run small vendors across India: milk vendors, tailors, bike mechanics and tea stall owners. They are 25 to 60 years old, use basic Android phones, and are usually standing, riding or working with their hands. They speak their regional language (Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati and others) or Indian English, often mixed in one sentence, with strong regional accents. They say numbers in either language (for example Tamil "rendu" = 2, "muppathi aaru" = 36). The user picks their language once at setup. Show all labels in that language plus English, in large text. The examples below use Tamil and English; the flow must work the same in every supported language.

## VOICE FLOW (user says -> app says and shows)
1. On open: show a giant round mic button labelled "Press and speak", today's sales, total pending credit and the last 5 entries. Greet the user aloud in their language.
2. User holds the mic and says "Door 12, rendu litre." Say "Door 12, two litres, saved." Show a card: customer Door 12, item milk, quantity 2 L, date today, with ✓ and ✗ buttons. Vibrate once.
3. User says "Selvi, blouse, chest 36, waist 30, Friday delivery." Say "Selvi's blouse saved, delivery Friday. Shoulder is missing, tell me?" User says "Shoulder 14." Say "Shoulder 14 added." Update the card.
4. User says "Kumar, two teas, credit." Say "Kumar, 30 rupees credit. Total due 180."
5. User says "Kumar paid 180." Say "Kumar paid 180 rupees. Balance zero." Turn the balance green.
6. User says "Who hasn't paid this month?" Say "Three people. Door 5, 900 rupees. Selvi, 400. Ravi, 250." Show the list sorted by amount.
7. User says "Last service for TN 22 AB 1234?" Say "October 12. Oil change and brake shoe, 650 rupees." Show that vehicle's history.
8. User says "Send bills." Say "Bills ready for 14 customers. Opening WhatsApp." Build one bill per customer with date-wise entries and the total, in the customer's language, and open a WhatsApp share link with the text pre-filled.
9. User says "No, three litres." Edit the last entry and say "Changed. Door 12, three litres."
10. User says "Undo." Delete the last entry and say "Removed Door 12 entry."

## RESPONSES
- Every reply is one short spoken sentence in the user's language plus a card or list on screen.
- Always speak money in rupees and show it as digits.
- Vibrate once on save and twice on error, so the user knows the result without looking.

## WHEN THINGS GO WRONG
- Noise or unclear audio: if the recording is under 1 second or the transcript is empty, say "Didn't catch that, say it again." Save nothing.
- Background voices: the mic listens while held. After the app asks a follow-up question, it may listen for up to 6 seconds for the answer; this is shown on screen and stops after 1.5 seconds of silence. There is no wake word or continuous listening.
- Mixed languages: accept the regional language, English, or a mix in one sentence. Convert number words in any supported language to digits before saving.
- Accents: use the Indian locale for the chosen language (ta-IN, te-IN, kn-IN, ml-IN, bn-IN, mr-IN, gu-IN, en-IN). Never use US English.
- Low confidence or a missing key field: ask exactly one question, such as "Which customer?" or "How much?", then merge the answer into the same record.
- Unusual numbers: if a value is far from that customer's usual pattern (20 litres for a house that takes 2, or waist 13), ask "Did you say 20 or 2?" before saving.
- Similar names: if two customers match, ask "Selvi at Door 5, or Selvi at Door 18?" Accept the answer by voice or tap.
- Unknown customer: say "New customer Murugan, save?" and create the customer only after "yes".
- No result for a question: say "No records found for that." Never invent data.
- Offline: queue recordings, show a "pending" badge, process them when back online, then speak the confirmations.

## TECHNICAL REQUIREMENTS
- Speech to text: browser Web Speech API with the Indian locale of the chosen language, falling back to en-IN.
- Understanding: send each transcript to an LLM that returns only this JSON: {intent: "entry"|"payment"|"question"|"correction"|"undo", customer, item, quantity, unit, amount, date, due_date, notes, extra: {}}. Put trade-specific fields (chest, waist, vehicle_number and so on) in extra, with no fixed schema.
- Storage: IndexedDB. Store one schema-less document per entry and a customers collection with each customer's running balance.
- Questions: the LLM converts the question into a filter over stored entries, then writes a one-sentence answer using only the matching results.
- Speaking back: speech synthesis in the language the user spoke.
- Learning the trade: on the Customers screen, show the 4 fields this vendor uses most as columns, so a tailor sees measurements and a milk vendor sees litres.
- Screens: Home (mic and recent entries), Customers (list with balances, tap one for full history), Ask (mic for questions), Settings (app language and bill language).
- Demo data: preload three switchable demo vendors (milk vendor, tailor, mechanic), each with 5 customers and 2 weeks of entries, so the demo shows one app adapting to three trades.

---

## Known conflicts (raised 2026-11-28, to settle in PRD/TRD)
- "Starts without any secret keys" vs an LLM for every transcript. Owner default (2026-11-28): Gemini free-tier key optional; a rule-based parser handles the core commands when no key is set.
- Offline queue: Chrome's Web Speech API sends audio to Google, so offline there is no transcript to queue. A true offline queue needs recorded audio plus a server speech-to-text later.
- Spoken replies: many Android phones lack Tamil/Telugu/Kannada TTS voices; fall back to en-IN.
- Owner chose a FastAPI backend plus Next.js frontend (2026-11-28); the spec's IndexedDB storage vs server storage is a TRD decision.
