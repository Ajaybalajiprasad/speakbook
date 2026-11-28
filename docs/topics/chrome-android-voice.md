# Chrome Android voice and device APIs (researched 2026-11-28, Chrome 159)

Not on Android stable: on-device recognition, `phrases` biasing, built-in AI (Prompt/Translator/Language Detector), Badging. Available: interimResults, maxAlternatives + confidence, Vibration, Wake Lock, Web Share, Contact Picker, PWA install, Background Sync, storage.persist, Web Audio.

# SpeakBook browser capability research (2026-11-28)

Method: Chrome Android stable is **159** (159.0.8154.33, chromiumdash fetch_releases, Stable/Android, ~23 Nov 2026). Support data is from MDN browser-compat-data v8.1.11 (published 2026-11-26, unpkg.com/@mdn/browser-compat-data), plus the MDN, developer.chrome.com and blink-dev pages cited. Not tested on a real device.

## 1. Web Speech recognition
| Feature | Chrome Android stable? | Shape / limits | SpeakBook idea |
|---|---|---|---|
| SpeechRecognition (online) | Yes. `webkit` prefix since 33; unprefixed from 139 | Audio goes to a server, so no offline recognition. [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API) | Keep. Queue MediaRecorder audio when offline. |
| maxAlternatives | Yes, since 33 | `recognition.maxAlternatives=N`; `result[i].transcript` and `.confidence`. `confidence` is listed for Android since 33 ([BCD](https://unpkg.com/@mdn/browser-compat-data/data.json)). I found no source on how many alternatives Android returns or whether confidence is meaningful. **Guess**: usually 1-5 alternatives, and confidence is often 0 or 0.9+ on the top result. | Set it to 5. Pick the alternative that parses as a number or amount, and flag low confidence. Test on a device first. |
| interimResults | Yes, since 33 | `true` gives live partial results. | Show a live transcript while the mic is held, so it feels fast. Cheap. |
| continuous | No. Listed as having no effect on Android ([crbug 41297427](https://crbug.com/41297427)) | Android ends the session at the first pause. | Stay with one utterance per hold. Restart in `onend` only while the button is held. |
| processLocally, available(), install() | **No on Android.** Desktop Chrome 139+ only. The `quality` option is also not on Android ([blink-dev intent](https://groups.google.com/a/chromium.org/g/blink-dev/c/P8P-x7AnC6I): "Android & ChromeOS currently do not support on-device Web Speech") | `SpeechRecognition.available({langs,processLocally})` returns unavailable/available/downloadable/downloading. `install()` returns a boolean. Pack size is ~60 MB on desktop. | Do not build on this. Feature-detect only. |
| phrases / SpeechRecognitionPhrase (biasing) | **No on Android.** Desktop Chrome 142+ ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API)) | `new SpeechRecognitionPhrase("text", boost 0-10)`. | Feature-detect it. Add item names and number words when it arrives. |
| Quirks | Anecdotal ([SO mirrors](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/42134899/webkitspeechrecognition-on-android-chrome)) | The session ends after about 1-2 s of silence, with a `no-speech` error. Restarting in `onend` makes the start beep repeat. `nomatch` is unreliable. Start needs a user gesture and HTTPS. **Guess**: the mic prompt repeats on http and persists on https. | Use HTTPS only. Show "didn't hear you, hold and speak" on `no-speech`. |

## 2. speechSynthesis
| Item | Status | Notes | Idea |
|---|---|---|---|
| speechSynthesis, utterance rate/pitch | Yes, since 33 (BCD) | Uses the device TTS engine. Voices vary by device ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API)). | Keep the read-back. |
| getVoices / voiceschanged | Yes | The first `getVoices()` call can return an empty list, so wait for `voiceschanged`. Readium says Android Chrome returns an unfiltered list of languages/regions rather than what is installed ([readium.org](https://readium.org/speech/docs/WebSpeech.html)). | Set `utterance.lang` explicitly. Do not rely on the list. |
| Indian voices (ta-IN, hi-IN and so on) | **Unverified.** I found no primary source listing which voices Android Chrome has for ta-IN, te-IN, kn-IN, ml-IN, bn-IN, mr-IN or gu-IN. **Guess**: the Google TTS engine usually has them, and some need a language download in Android settings. | | On first run, play a test utterance in the vendor's language. If it is silent, show "install Tamil voice" help. |
| Long utterances cut off at about 15 s | Reported for desktop Google voices. The pause/resume workaround breaks Android ([github](https://github.com/phetsims/utterance-queue/issues/60)). | | Read back in short chunks. |
| User gesture | Needed in practice for the first speak (reported). | | Speak right after the mic release. |

## 3. Chrome built-in AI
| API | Android stable? | Notes |
|---|---|---|
| Prompt API, Summarizer, Writer, Rewriter, Proofreader | **No** ([developer.chrome.com/docs/ai/get-started](https://developer.chrome.com/docs/ai/get-started): not yet supported on Android, models "aren't available on mobile") | Desktop only. Needs 22 GB of storage. The model languages are English, Spanish, Japanese, German and French. |
| Translator, Language Detector | **No** ("don't work on mobile", [Translator doc](https://developer.chrome.com/docs/ai/translator-api)) | The list includes ta, te, kn, mr and hi, but desktop only. BCD shows `false` for Android. |

SpeakBook idea: none usable now. Use server-side Gemini instead.

## 4. Other device APIs (Chrome Android)
| API | Available? | Shape / limits | Idea |
|---|---|---|---|
| Vibration | Yes, since 32 | `navigator.vibrate([ms,...])`. Needs a user gesture since 60 ([BCD](https://unpkg.com/@mdn/browser-compat-data/data.json)). | Vary the pattern for saved, error and low-confidence. |
| Screen Wake Lock | Yes, since 84 | `navigator.wakeLock.request('screen')`. It is released when the tab is hidden. | Hold the screen on during a billing session. |
| Web Share | Yes, since 61; canShare since 75 | `navigator.share({text})` opens the system share sheet, but the user still picks the WhatsApp chat. wa.me can pre-target a number. | Use wa.me when the customer's number is known. Offer share as a fallback. |
| Contact Picker | Yes, since 80 ([developer.chrome.com](https://developer.chrome.com/docs/capabilities/web-apis/contact-picker)) | `navigator.contacts.select(['name','tel'],{multiple:false})`. Needs HTTPS and a gesture. The user picks each time. Marked experimental. | Pick a customer, then `wa.me/<tel>`. |
| Service worker, PWA install | Yes. `beforeinstallprompt` since 44 (BCD). It is non-standard. | A custom install button. A service worker gives an offline app shell. | Make it installable, with an app shell that works offline. |
| Background Sync | Yes, `SyncManager` since 49 (BCD) | `reg.sync.register('tag')`. Periodic sync since 80 is experimental. | Upload queued audio when the network returns. |
| storage.persist | Yes, since 55 | `navigator.storage.persist()`. Chrome grants it by engagement heuristics. | Request it so IndexedDB notes are not evicted. |
| Web Audio AnalyserNode | Yes, since 18 | `getUserMedia` into an analyser gives RMS level. | A "too noisy / too quiet" bar. Short earcon beeps from an oscillator. |
| Badging API | **No on Android** (BCD `false`) | | Skip. |
| getUserMedia noiseSuppression, echoCancellation, autoGainControl | Constraints are standard. I did not verify Android specifics. | `{audio:{noiseSuppression:true,echoCancellation:true}}` applies to MediaRecorder only, not to the Web Speech recognizer. | Use them for the recorded audio sent to Gemini. |
| Permissions API (microphone) | Yes, since 43 | `navigator.permissions.query({name:'microphone'})`. | Show a mic-blocked help screen before the user taps. |

## 5. STT alternatives
- Gemini audio input ([aistudio.google.com/docs/audio](https://aistudio.google.com/docs/audio)): WebM, Opus, MP3, WAV and others are accepted. 32 tokens per second. The request limit is 20 MB inline. The page does not list languages or accuracy. It suggests Cloud Speech-to-Text for real-time use.
- **Discrepancy**: the fetched page showed model names `gemini-4-hydrogen` and `gemini-3.5-transcribe`, not your `gemini-3.8-flash`. The fetch went through a summarizer, so verify the model ID in the docs before coding. I am not recommending older models.
- Tamil accuracy evidence: I found **no** head-to-head of Gemini against Chrome's recognizer on Tamil. Related data: an AI4Bharat/Josh Talks benchmark ([Analytics India Mag](https://analyticsindiamag.com/ai-news/ai4bharat-josh-talks-benchmark-flags-55-error-rate-for-openai-in-indian-speech)) says Gemini is "competitive" with Indian systems. The SraVaani paper ([arXiv 2608.08235](https://arxiv.org/pdf/2608.08235)) reports Gemini 3 Flash at 23-25% WER on Assamese and Bengali. Tamil WER was not visible. Sarvam reports about 19% WER on IndicVoices, ahead of Gemini 3 Pro ([sarvam.ai](https://sarvam.ai/blogs/sarvam-audio)). Those are vendor numbers.
- **Guess**: Gemini will beat Chrome on mixed Tamil/English and spoken numbers because a prompt can say "transcribe digits, amounts in rupees". Measure it with 20 recorded vendor phrases.

## Top 10 upgrades (impact / effort)
1. Live transcript with interimResults. Checked (BCD 33). Low effort.
2. maxAlternatives=5, then choose the one that parses as a number. Inferred. The Android alternatives count is unverified.
3. Gemini re-transcribe fallback on low confidence or parse failure, using the recorded WebM. Checked (formats and limits), but accuracy gain is Guessed.
4. Contact Picker, then wa.me with the number. Checked (since 80).
5. PWA install plus app shell. Checked.
6. Vibration patterns for saved / error. Checked.
7. storage.persist(). Checked.
8. Wake Lock during billing. Checked.
9. Web Audio level meter for noise warnings. Checked (AnalyserNode). The thresholds are a guess.
10. Background Sync of queued audio. Checked (SyncManager 49). The offline flow needs a server.

Do not plan on: on-device recognition, phrases biasing, built-in AI, Badging. None is on Android stable 159.
