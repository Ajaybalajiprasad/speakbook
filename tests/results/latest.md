# Parser score

Run 2026-11-28T19:51:15 | mode: in process (rules) | cases: 282

| Metric | Score |
| --- | --- |
| All cases fully correct (every `expect` field) |  79.8% (225/282) |
| Entries and payments fully correct (pitch: 90% saved correctly) |  79.6% (133/167) |
| Intent correct |  93.3% (263/282) |

## Fully correct by trade and style

| trade | en | ta-script | ta-roman | mixed | all |
| --- | --- | --- | --- | --- | --- |
| general | 84% (21/25) | 90% (9/10) | 86% (6/7) | 92% (11/12) | 87% (47/54) |
| mechanic | 64% (14/22) | 0% (0/4) | 50% (4/8) | 40% (2/5) | 51% (20/39) |
| milk | 94% (31/33) | 100% (11/11) | 76% (13/17) | 82% (9/11) | 89% (64/72) |
| tailor | 90% (18/20) | 43% (3/7) | 86% (6/7) | 62% (5/8) | 76% (32/42) |
| tea | 87% (20/23) | 71% (10/14) | 90% (19/21) | 76% (13/17) | 83% (62/75) |
| **all** | 85% (104/123) | 72% (33/46) | 80% (48/60) | 75% (40/53) | 80% (225/282) |

## Fully correct by expected intent

| intent | score |
| --- | --- |
| bills |  78.6% (11/14) |
| choice | 100.0% (11/11) |
| correction |  65.2% (15/23) |
| entry |  79.0% (98/124) |
| no |  80.0% (4/5) |
| payment |  81.4% (35/43) |
| question |  77.4% (24/31) |
| unclear |  80.0% (8/10) |
| undo |  91.7% (11/12) |
| yes |  88.9% (8/9) |

## Most common failure kinds (top 15)

A case with two wrong fields counts once under each kind.

| # | kind | cases | example ids |
| --- | --- | --- | --- |
| 1 | item: missing (in entry) | 8 | mechanic-003, mechanic-012, mechanic-015, mechanic-016 |
| 2 | quantity: spurious (in entry) | 7 | mechanic-004, mechanic-008, mechanic-010, mechanic-012 |
| 3 | customer: wrong value (in entry) | 7 | milk-011, milk-019, tailor-017, tailor-018 |
| 4 | amount: missing (in entry) | 5 | mechanic-004, mechanic-010, mechanic-012, mechanic-019 |
| 5 | amount: missing (in payment) | 4 | general-008, milk-062, tailor-009, tea-049 |
| 6 | intent entry -> correction | 4 | mechanic-003, mechanic-012, mechanic-021, mechanic-025 |
| 7 | date: missing (in entry) | 4 | mechanic-003, mechanic-012, mechanic-021, tea-025 |
| 8 | extra: missing (in entry) | 4 | mechanic-003, mechanic-008, mechanic-012, mechanic-018 |
| 9 | filter.answer: wrong value (in question) | 4 | mechanic-035, tailor-035, tailor-041, tailor-044 |
| 10 | quantity: missing (in entry) | 4 | milk-011, milk-019, milk-027, tea-025 |
| 11 | unit: missing (in entry) | 4 | tea-004, tea-015, tea-025, tea-030 |
| 12 | amount: wrong value (in payment) | 3 | general-022, mechanic-040, mechanic-042 |
| 13 | intent bills -> unclear | 3 | general-140, milk-081, tailor-047 |
| 14 | intent correction -> entry | 3 | general-168, general-170, mechanic-048 |
| 15 | intent payment -> entry | 3 | milk-062, tailor-009, tea-049 |

## Failures (57)

- `contract-017` [milk/en/home] "hmm okay then"
  - intent: expected "unclear", got "yes"
  - note: worked example 17
- `general-008` [tea/mixed/home] "Kumar pathombadhu rupees paid"
  - amount: expected 19, got null
  - note: amount 19 in words
- `general-022` [tea/ta-script/home] "குமார் எழுநூற்றி ஐம்பது ரூபாய் கொடுத்தாங்க"
  - amount: expected 750, got 50
  - note: amount 750 in words
- `general-055` [general/mixed/home awaiting={"kind": "yes_no"}] "haan"
  - intent: expected "yes", got "unclear"
  - note: answer to yes/no (new-customer save?)
- `general-060` [general/en/home awaiting={"kind": "yes_no"}] "cancel"
  - intent: expected "no", got "undo"
- `general-115` [general/ta-roman/home] "enna"
  - intent: expected "unclear", got "question"
  - note: noise or chatter; nothing to save
- `general-125` [general/en/home] "take that out"
  - intent: expected "undo", got "unclear"
- `general-140` [general/ta-script/home] "எல்லா பில்லும் அனுப்பு"
  - intent: expected "bills", got "unclear"
- `general-168` [general/en/home] "correction: 2 litres"
  - intent: expected "correction", got "entry"
  - note: correction phrasing
- `general-170` [general/en/home] "it should be 120 rupees"
  - intent: expected "correction", got "entry"
  - note: correction phrasing
- `mechanic-003` [mechanic/en/home] "Karthik oil change KA 05 MN 2468 350 rupees cash"
  - intent: expected "entry", got "correction"
  - item: expected "oil change", got null
  - date: expected "2026-11-28", got null
  - extra.vehicle_number: expected "KA05MN2468", got null
- `mechanic-004` [mechanic/en/home] "Imran service TN 37 BZ 9090 clutch plate 750 credit"
  - quantity: expected null, got 750
  - amount: expected 750, got null
- `mechanic-008` [mechanic/en/home] "T N 22 A B 1 2 3 4 Arun service"
  - quantity: expected null, got 22
  - extra.vehicle_number: expected "TN22AB1234", got null
  - note: plate read letter by letter and digit by digit
- `mechanic-010` [mechanic/ta-roman/home] "Arun TN 22 AB 1234 service aaru nooru anjubadhu rupai"
  - quantity: expected null, got 600
  - amount: expected 650, got null
  - note: 650 as aaru nooru anjubadhu
- `mechanic-012` [mechanic/ta-roman/home] "Senthil oil change munnooru anjubadhu TN 22 X 4321"
  - intent: expected "entry", got "correction"
  - item: expected "oil change", got null
  - quantity: expected null, got 300
  - date: expected "2026-11-28", got null
  - amount: expected 350, got null
  - extra.vehicle_number: expected "TN22X4321", got null
- `mechanic-015` [mechanic/ta-script/home] "அருண் சர்வீஸ் TN 22 AB 1234 அறுநூத்தி ஐம்பது ரூபாய்"
  - item: expected "service", got null
  - amount: expected 650, got 50
  - note: Chrome writes colloquial அறுநூத்தி
- `mechanic-016` [mechanic/ta-script/home] "பாபு பஞ்சர் நூறு ரூபாய்"
  - item: expected "puncture", got null
- `mechanic-018` [mechanic/ta-script/home] "இம்ரான் சர்வீஸ் டிஎன் 37 பிஇசட் 9090"
  - item: expected "service", got null
  - quantity: expected null, got 37
  - extra.vehicle_number: expected "TN37BZ9090", got null
  - note: plate in Tamil letters: hard, Chrome often gives Latin letters
- `mechanic-019` [mechanic/mixed/home] "Arun ku service TN 22 AB 1234 aaru nooru ambadhu"
  - quantity: expected null, got 650
  - amount: expected 650, got null
- `mechanic-021` [mechanic/mixed/home] "karthik ஓட oil change cash 350"
  - intent: expected "entry", got "correction"
  - item: expected "oil change", got null
  - quantity: expected null, got 350
  - date: expected "2026-11-28", got null
  - amount: expected 350, got null
- `mechanic-024` [mechanic/mixed/home awaiting={"kind": "field", "field": "vehicle_number"}] "vandi number TN 37 BZ 9090"
  - extra: expected {"vehicle_number": "TN37BZ9090"}, got {"vehicle_number": "vandi"}
- `mechanic-025` [mechanic/en/home awaiting={"kind": "field", "field": "work"}] "oil change and brake shoe"
  - intent: expected "entry", got "correction"
  - extra.work: expected "oil change and brake shoe", got "oil change brake"
- `mechanic-031` [mechanic/en/ask] "How many services this month?"
  - filter.item: expected "service", got null
- `mechanic-035` [mechanic/ta-script/ask] "TN 09 CD 5678 வண்டி வரலாறு"
  - filter.answer: expected "history", got "count"
- `mechanic-040` [mechanic/en/home] "Karthik paid seven fifty"
  - amount: expected 750, got 50
- `mechanic-042` [mechanic/ta-roman/home] "Babu ezhunooru anjubadhu kattinaan"
  - amount: expected 750, got 700
- `mechanic-047` [mechanic/en/home] "Not puncture, service"
  - item: expected "service", got "puncture"
- `mechanic-048` [mechanic/en/home] "Vehicle number is TN 22 AB 1235"
  - intent: expected "correction", got "entry"
  - note: no explicit 'no': assumption correction
- `mechanic-049` [mechanic/ta-roman/home] "illa munnooru anjubadhu rupai"
  - amount: expected 350, got null
- `milk-011` [milk/en/home] "Door twelve two litre"
  - customer: expected "Door 12", got "Door 14"
  - quantity: expected 2, got null
  - note: spoken 'twelve' for the door number
- `milk-019` [milk/ta-roman/home] "Door pannendu rendu litre"
  - customer: expected "Door 12", got "Door 14"
  - quantity: expected 2, got null
  - note: door number as a Tamil number word
- `milk-027` [milk/ta-roman/home] "Door 12 mukkaal litre"
  - quantity: expected 0.75, got null
  - note: mukkaal = three quarters
- `milk-046` [milk/ta-roman/home] "Mani anju litre"
  - customer: expected ["Mani"], got null
- `milk-062` [milk/mixed/home] "Door 5 moonu nooru GPay panninaanga"
  - intent: expected "payment", got "entry"
  - amount: expected 300, got null
- `milk-068` [milk/ta-roman/ask] "Ravi ku evlo kadan"
  - filter.target: expected "balances", got "entries"
  - note: assumption: answer total
- `milk-081` [milk/mixed/home] "எல்லாருக்கும் bill"
  - intent: expected "bills", got "unclear"
- `tailor-009` [tailor/en/home] "Lakshmi blouse stitching advance paid 200"
  - intent: expected "payment", got "entry"
  - amount: expected 200, got null
  - note: assumption: advance paid = payment, item not recorded
- `tailor-017` [tailor/ta-script/home] "பிரியா பேன்ட் வெயிஸ்ட் 30 லெந்த் 40"
  - customer: expected "Priya", got "பிரியா"
  - note: 'பிரியா' for Priya, 'பேன்ட்' for pant
- `tailor-018` [tailor/ta-script/home] "லட்சுமி ரெண்டு ப்ளவுஸ்"
  - customer: expected "Lakshmi", got "லட்சுமி"
- `tailor-021` [tailor/mixed/home] "ரமேஷ் pant waist 32 length 41 sunday delivery"
  - customer: expected "Ramesh", got "ரமேஷ்"
- `tailor-022` [tailor/mixed/home] "Priya blouse rendu, chest 34, naalu naal la delivery"
  - due_date: expected "2026-12-02", got null
  - note: 'naalu naal la' = in four days -> 2026-12-02; hard
- `tailor-035` [tailor/en/ask] "Selvi's measurements?"
  - filter.answer: expected "latest", got "count"
  - note: assumption: latest entry for the customer
- `tailor-041` [tailor/ta-roman/ask] "Priya kadan irukka"
  - filter.target: expected "balances", got "entries"
  - filter.answer: expected "total", got "count"
  - note: assumption: answer total
- `tailor-044` [tailor/mixed/ask] "last month enna enna stitch pannom"
  - filter.answer: expected "history", got "count"
- `tailor-047` [tailor/ta-script/home] "லட்சுமிக்கு பில் அனுப்பு"
  - intent: expected "bills", got "unclear"
  - customer: expected "Lakshmi", got null
- `tailor-051` [tailor/ta-script/home] "பிரியா 350 ரூபாய் கொடுத்தாங்க"
  - customer: expected "Priya", got "பிரியா"
- `tea-004` [tea/en/home] "Anbu four vada"
  - unit: expected "pc", got null
  - note: assumption: vada implies pc (the context has no unit table)
- `tea-015` [tea/ta-roman/home] "Anbu naalu vadai"
  - item: expected "vada", got null
  - unit: expected "pc", got null
  - note: 'vadai' spelling for vada
- `tea-025` [tea/ta-script/home] "விஜய் இரண்டு டீ பாக்கி"
  - intent: expected "entry", got "question"
  - customer: expected "Vijay", got null
  - item: expected "tea", got null
  - quantity: expected 2, got null
  - unit: expected "cup", got null
  - date: expected "2026-11-28", got null
- `tea-030` [tea/mixed/home] "விஜய் 2 vada"
  - unit: expected "pc", got null
  - note: assumption: vada implies pc (the context has no unit table)
- `tea-049` [tea/mixed/home] "Raja GPay panninaan 80"
  - intent: expected "payment", got "entry"
  - amount: expected 80, got null
- `tea-053` [tea/en/ask] "How many teas did Ganesh have this month?"
  - filter.item: expected "tea", got null
- `tea-065` [tea/en/home] "No, three teas"
  - unit: expected "cup", got null
- `tea-067` [tea/ta-roman/home] "illa naalu tea"
  - unit: expected "cup", got null
- `tea-069` [tea/mixed/home] "aiyo wrong, anju tea"
  - unit: expected "cup", got null
- `tea-076` [tea/ta-script/home] "கணேஷ் நாலு டீ"
  - customer: expected "Ganesh", got "கணேஷ்"
  - note: quantity word for 4
- `tea-078` [tea/ta-script/home] "கணேஷ் ஆறு டீ"
  - customer: expected "Ganesh", got "கணேஷ்"
  - note: quantity word for 6

