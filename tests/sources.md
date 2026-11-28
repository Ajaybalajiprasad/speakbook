# Sources and notes for the sentence bank

Research done 2026-11-28 with three web searches. The searches were thin: they confirmed the basic spoken number forms and nothing about vendor phrasing. Everything marked "own knowledge" below is not checked against a source, so a native Tamil speaker should review `tests/sentences/` before the numbers are quoted anywhere.

## What the searches gave

| Topic | Source | What it supports |
| --- | --- | --- |
| Spoken Tamil numbers 1-5 | [Basic Tamil, MSU, ch. 1.6](https://openbooks.lib.msu.edu/basictamil/chapter/chapter-1-6-numbers-in-tamil/), [ch. 2.7 spoken Tamil](https://openbooks.lib.msu.edu/basictamil/chapter/important-notes-on-spoken-tamil/) | onnu, rendu, moonu, naalu, anju |
| Spoken forms 6-10, 20, 30, 90 | [Shalu Sharma list](https://www.shalusharma.com/2019/10/tamil-numbers-1-to-100.html), [Sri Lankan blog](https://fos.cmb.ac.lk/blog/?p=6253), [Omniglot](https://omniglot.com/language/numbers/tamil.htm), [Wikipedia](https://en.wikipedia.org/wiki/Tamil_numerals) | aaru, ezhu/yelu, ettu, onbadhu/onbathu, pathu; irubadhu, muppadhu; thonnooru for 90. Spellings vary a lot between sources (onbadhu / onbathu / ombathu), so the bank mixes spellings on purpose |
| Tanglish / code mixing | [Tanglish, Wikipedia](https://en.wikipedia.org/wiki/Tanglish), [Dravidian-CodeMix corpus paper](https://arxiv.org/pdf/2006.00206) | English words are inserted into otherwise Tamil sentences (intra-sentential switching, tag switching). Both corpora are written YouTube comments, not speech. No Tamil-English speech corpus or vendor speech was found |
| Chrome ta-IN behaviour | `docs/topics/chrome-android-voice.md` (in this repo) | Chrome Android returns one utterance per hold, `maxAlternatives` unverified. No source found on how ta-IN prints numbers; the bank covers both digits and Tamil-script words |

## Not found by search (own knowledge, unchecked)

- aayiram (1000), nooru/nootri (100, 100+), arai (1/2), onnara/ondrarai (1 1/2), rendarai (2 1/2), kaal (1/4), mukkaal (3/4). The search returned nothing on them.
- Hundreds: irunooru, munnooru, naanooru, ainooru, aarunooru, ezhunooru, ettunooru (200 to 800). 900 is spoken "onbadhu nooru" here; the literary form tollaayiram is not used.
- Colloquial tens joined to units use the "-thi" form: irubathi onnu (21), muppathi aaru (36), nootri enbadhu (180). Script forms such as அறுநூத்தி / தொன்னூத்தி (with த்) are what speakers say; Chrome may print either.
- Vendor words: kadan / கடன் (credit), paakki / பாக்கி (outstanding), balance (English, used as is), kaasu / காசு (cash, money), cash / கேஷ், GPay, kuduthaanga / கொடுத்தாங்க (they gave, i.e. paid), kattinaanga / கட்டினாங்க (paid in), vaangunaanga / vaanginaanga (took, i.e. a sale), thappu (wrong), illa (no), seri (ok/yes), aiyo (oh no), venaam (not needed), azhi / நீக்கு (delete), anuppu (send), paaru / kaattu (see / show).
- Weekdays: Velli kizhamai (Friday), Thingal (Monday), Sani (Saturday), Njayiru (Sunday).
- Tailor words: idupu (waist), neelam (length), thol (shoulder), nenju / maarbu (chest); tailors mostly say the English word.
- Indian English: "two fifty" for 250, "give credit", "he paid 200", "two litre" (no plural), "Door twelve".

## Choices made in the bank

- Chrome ta-IN usually prints numbers as digits, so many cases mix digits and words; some are pure words to test the number parser.
- Where the contract does not settle an expectation, the case has a `note` starting "assumption". Money fields (`amount`, `paid`) are only asserted when the sentence says the amount or the payment plainly.
- Expectations follow `docs/api/endpoints/phase-1-api.md`, decisions 0010, 0013, 0014 and the seed's names and prices. They were not tuned to the parser's output.
