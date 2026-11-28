# SpeakBook parser tests

A sentence bank and a runner that score the rule parser (`/understand`), so the pitch claim "90% of entries saved correctly" can be measured and re-run after every parser fix. It is a score, not a gate: the runner always exits 0.

## Run

From the repo root, in process (rule parser, no key, no network):

```
uv --directory apps/api run python ../../tests/run_parser.py
```

Against a running API (rules or AI, whatever it uses):

```
python3 tests/run_parser.py --url http://127.0.0.1:8000/api/v1
```

Options: `--trade milk`, `--style ta-script`, `--file tea` (a file name without `.jsonl`), `--id milk-0` (id prefix), `--top 15` (failure kinds listed), `--quiet` (tables only), `--no-write`. A filtered run does not overwrite the report.

The full run prints the report and writes `tests/results/latest.md`: overall score, the entries-and-payments score (the pitch number), trade x style table, score by intent, the most common failure kinds, and every failing case with expected and got.

## Layout

| Path | What |
| --- | --- |
| `sentences/*.jsonl` | One case per line. `milk`, `tailor`, `mechanic`, `tea` by trade; `general` for control words, numbers, noise, yes/no/choice, questions; `contract` is the 17 worked examples from the API contract |
| `contexts.json` | Request contexts (`today`, `trade`, `customers`, `items`) built from `apps/web/src/db/seed/*`. `contract_*` are the contexts of the worked examples; `empty` has no customers or items |
| `run_parser.py` | The runner |
| `results/latest.md` | Last full run |
| `sources.md` | Research notes and which spellings are unchecked |

## A case

```json
{"id": "milk-001", "trade": "milk", "style": "ta-roman", "text": "Door 12 ku rendu litre",
 "language": "ta", "screen": "home", "awaiting": null, "context_ref": "milk",
 "expect": {"intent": "entry", "customer": "Door 12", "item": "milk", "quantity": 2,
            "unit": "L", "paid": false, "date": "2026-11-28"},
 "note": "optional: assumptions and why"}
```

- `style` is `en`, `ta-script`, `ta-roman` or `mixed`. `trade` is the table row; `context_ref` picks the context in `contexts.json` (they differ in the `general` file).
- `language`, `screen` (`home` or `ask`) and `awaiting` are the request fields (see the API contract).
- Only the fields in `expect` are compared; leave out what does not matter.

### `expect` rules

- A value of `null` means the parser must return null (or absent).
- A list means any of the values: `"customer": ["Murugan", "முருகன்"]` for an unknown name.
- Strings compare case-insensitively; numbers within 1e-6.
- `extra` is a subset match (each listed key must match). Add `"extra_exact": true` to require exactly those keys.
- `filter` is a dict of the Filter fields to check; its `extra` is a subset match. A dotted key such as `"filter.answer": "latest"` also works.
- Dates are ISO strings. Today is 2026-11-28, a Saturday; a bare weekday is its next occurrence after today (Friday is 2026-12-04, Saturday is 2026-12-05).

## Add a case

1. Pick the file by trade (or `general`) and append a line. Use the next free id: `<file>-<NNN>`, three digits.
2. Write `expect` from the contract in `docs/api/endpoints/phase-1-api.md`, not from what the parser returns. If the contract does not settle it, put your assumption in `note`.
3. Run `uv --directory apps/api run python ../../tests/run_parser.py --id <your-id>`.
