# Holdout parser score

60 new sentences written without looking at the parser (`tests/sentences/holdout.jsonl`). Run 2026-11-28, rule parser in process: `uv --directory apps/api run python ../../tests/run_parser.py --file holdout`. Scores below are fully-correct (every `expect` field).

| Metric | Score |
| --- | --- |
| Overall | 93.3% (56/60) |
| Entries and payments (pitch number) | 92.5% (37/40) |
| Entries only | 90.0% (27/30) |
| Payments only | 100.0% (10/10) |
| Intent correct | 100.0% (60/60) |

## By style

| style | all | entries and payments |
| --- | --- | --- |
| en | 86.7% (13/15) | 80.0% (8/10) |
| ta-script | 93.3% (14/15) | 100.0% (10/10) |
| ta-roman | 100.0% (15/15) | 100.0% (11/11) |
| mixed | 93.3% (14/15) | 88.9% (8/9) |

## Quirk vs clean

| group | all | entries and payments |
| --- | --- | --- |
| quirk | 70.0% (7/10) | 70.0% (7/10) |
| clean | 98.0% (49/50) | 100.0% (30/30) |

## By trade

| trade | all |
| --- | --- |
| milk | 80.0% (12/15) |
| tailor | 100.0% (15/15) |
| mechanic | 100.0% (15/15) |
| tea | 93.3% (14/15) |

## Failures (4), by cause

Cause A: recognizer number words 'to' / 'for' are not read as 2 / 4 (quantity null). 3 cases, all quirk.

- `holdout-milk-05` [milk/mixed] "Door 18 ku to litre": quantity expected 2, got null
- `holdout-milk-06` [milk/en] "door twelve for litter": quantity expected 4, got null
- `holdout-tea-02` [tea/en] "Raja for tea": quantity expected 4, got null

Cause B: Tamil-script question phrase for "who has not paid" is not recognised as unpaid balances. 1 case.

- `holdout-milk-11` [milk/ta-script/ask] "யார் யார் பணம் தரவில்லை": filter.unpaid_only expected true, got false; filter.target expected "balances", got "entries"

## Caveats

- 60 cases, so one case is 1.7 points; the 40 entries and payments carry a 95% interval of roughly 80 to 98% (Wilson, 37/40).
- Expectations were written from the contract only. Money fields are asserted only for payments and for amounts stated plainly (mechanic-04, -06).
- The 'to' / 'for' quirk cases are my guess at Chrome output; the Tamil question phrase is one of many ways to say it.
