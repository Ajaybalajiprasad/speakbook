# Parser score

Run 2026-11-28T20:38:33 | mode: HTTP http://127.0.0.1:8000/api/v1 | cases: 373

| Metric | Score |
| --- | --- |
| All cases fully correct (every `expect` field) | 100.0% (373/373) |
| Entries and payments fully correct | 100.0% (238/238) |
| Intent correct | 100.0% (373/373) |

## Response sources

| source | cases |
| --- | --- |
| rules | 373 |

## Fully correct by trade and style

| trade | en | ta-script | ta-roman | mixed | all |
| --- | --- | --- | --- | --- | --- |
| flower | 100% (9/9) | - | 100% (4/4) | - | 100% (13/13) |
| general | 100% (25/25) | 100% (10/10) | 100% (7/7) | 100% (12/12) | 100% (54/54) |
| mechanic | 100% (25/25) | 100% (8/8) | 100% (13/13) | 100% (8/8) | 100% (54/54) |
| milk | 100% (38/38) | 100% (14/14) | 100% (21/21) | 100% (14/14) | 100% (87/87) |
| tailor | 100% (38/38) | 100% (12/12) | 100% (14/14) | 100% (11/11) | 100% (75/75) |
| tea | 100% (26/26) | 100% (18/18) | 100% (23/23) | 100% (23/23) | 100% (90/90) |
| **all** | 100% (161/161) | 100% (62/62) | 100% (82/82) | 100% (68/68) | 100% (373/373) |

## Fully correct by expected intent

| intent | score |
| --- | --- |
| bills | 100.0% (17/17) |
| choice | 100.0% (12/12) |
| correction | 100.0% (28/28) |
| entry | 100.0% (184/184) |
| no | 100.0% (6/6) |
| payment | 100.0% (54/54) |
| question | 100.0% (37/37) |
| unclear | 100.0% (10/10) |
| undo | 100.0% (15/15) |
| yes | 100.0% (10/10) |

## Most common failure kinds (top 15)

A case with two wrong fields counts once under each kind.

| # | kind | cases | example ids |
| --- | --- | --- | --- |


Live Gemini returned 429 quota errors; all responses used rules. This run verifies HTTP fallback, not AI accuracy.
