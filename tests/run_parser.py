#!/usr/bin/env python3
# ruff: noqa: E501
"""Score the /understand parser against tests/sentences/*.jsonl.

In process (rule parser, no key, no network):
    uv --directory apps/api run python ../../tests/run_parser.py
Over HTTP (any running API, rules or AI depending on its key):
    python3 tests/run_parser.py --url http://127.0.0.1:8000/api/v1

Only the fields listed in a case's `expect` are compared. Always exits 0 (a score, not a gate).
Writes tests/results/latest.md.
"""

import argparse
import collections
import datetime as dt
import glob
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
API_DIR = os.path.normpath(os.path.join(HERE, "..", "apps", "api"))

STYLES = ["en", "ta-script", "ta-roman", "mixed"]
SAVE_INTENTS = {"entry", "payment"}
META_KEYS = {"extra_exact"}


# ------------------------------------------------------------------ loading
def load_cases(paths: list[str]) -> list[dict]:
    cases = []
    for p in sorted(paths):
        with open(p, encoding="utf-8") as fh:
            for n, line in enumerate(fh, 1):
                line = line.strip()
                if line and not line.startswith("#"):
                    try:
                        cases.append(json.loads(line))
                    except json.JSONDecodeError as exc:
                        sys.exit(f"{p}:{n}: bad JSON: {exc}")
    return cases


def request_body(case: dict, contexts: dict) -> dict:
    return {
        "text": case["text"],
        "language": case["language"],
        "screen": case.get("screen", "home"),
        "awaiting": case.get("awaiting"),
        "context": contexts[case["context_ref"]],
    }


# ------------------------------------------------------------------ parsers
def make_inprocess():
    sys.path.insert(0, API_DIR)
    from app.rules.parser import parse  # type: ignore
    from app.understand.schemas import UnderstandRequest  # type: ignore

    def run(body: dict) -> tuple[dict, str]:
        res = parse(UnderstandRequest.model_validate(body))
        return res.model_dump(mode="json"), "rules"

    return run


def make_http(url: str):
    endpoint = url.rstrip("/") + "/understand"

    def run(body: dict) -> tuple[dict, str]:
        req = urllib.request.Request(
            endpoint,
            data=json.dumps(body).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.load(resp)["data"]
        return data["result"], data.get("source", "?")

    return run


# ------------------------------------------------------------------ comparing
def same(exp, got) -> bool:
    """Equality: any-of for a list, tolerance for numbers, casefold for strings."""
    if isinstance(exp, list):
        return any(same(e, got) for e in exp)
    if exp is None or got is None:
        return exp is None and got is None
    if isinstance(exp, bool) or isinstance(got, bool):
        return exp is got
    if isinstance(exp, (int, float)) and isinstance(got, (int, float)):
        return abs(exp - got) < 1e-6
    if isinstance(exp, str) and isinstance(got, str):
        return exp.strip().casefold() == got.strip().casefold()
    return exp == got


def compare(expect: dict, got: dict) -> list[tuple[str, object, object]]:
    """Return mismatches as (field, expected, got). Dotted keys ('filter.answer') reach into dicts."""
    bad: list[tuple[str, object, object]] = []
    exact_extra = expect.get("extra_exact", False)
    for key, exp in expect.items():
        if key in META_KEYS:
            continue
        if "." in key:
            head, tail = key.split(".", 1)
            sub = got.get(head) or {}
            val = sub.get(tail)
            if not same(exp, val):
                bad.append((key, exp, val))
        elif key == "unknown_terms":
            val = got.get(key)
            if not (
                isinstance(exp, list)
                and isinstance(val, list)
                and len(exp) == len(val)
                and all(same(e, v) for e, v in zip(exp, val, strict=True))
            ):
                bad.append((key, exp, val))
        elif key == "extra":
            val = got.get("extra") or {}
            if exact_extra:
                ok = set(val) == set(exp) and all(same(exp[k], val[k]) for k in exp)
                if not ok:
                    bad.append(("extra", exp, val))
            else:
                for k, ev in exp.items():
                    if not same(ev, val.get(k)):
                        bad.append((f"extra.{k}", ev, val.get(k)))
        elif key == "filter" and isinstance(exp, dict):
            sub = got.get("filter")
            if sub is None:
                bad.append(("filter", exp, None))
                continue
            for k, ev in exp.items():
                gv = sub.get(k)
                if k == "extra":
                    ok = all(same(v, (gv or {}).get(kk)) for kk, v in ev.items())
                else:
                    ok = same(ev, gv)
                if not ok:
                    bad.append((f"filter.{k}", ev, gv))
        else:
            val = got.get(key)
            if not same(exp, val):
                bad.append((key, exp, val))
    return bad


def kind_of(field: str, exp, got, expect: dict) -> str:
    """A short, groupable name for a failure."""
    if field == "intent":
        return f"intent {exp} -> {got}"
    base = field.split(".")[0] if field.startswith("extra") else field
    what = "missing" if got is None else ("spurious" if exp is None else "wrong value")
    return f"{base}: {what} (in {expect.get('intent', '?')})"


# ------------------------------------------------------------------ report
def pct(ok: int, n: int) -> str:
    return f"{100 * ok / n:5.1f}% ({ok}/{n})" if n else "   -  "


def show(v) -> str:
    return json.dumps(v, ensure_ascii=False)


def main() -> None:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument(
        "--url", help="API base, e.g. http://127.0.0.1:8000/api/v1 (default: in process)"
    )
    ap.add_argument("--trade", help="only this trade")
    ap.add_argument("--style", help="only this style")
    ap.add_argument("--id", help="only ids starting with this")
    ap.add_argument("--file", help="only this sentences file (name without .jsonl)")
    ap.add_argument("--top", type=int, default=15, help="failure kinds to list (default 15)")
    ap.add_argument("--quiet", action="store_true", help="print only the score tables")
    ap.add_argument("--no-write", action="store_true", help="do not write results/latest.md")
    args = ap.parse_args()

    with open(os.path.join(HERE, "contexts.json"), encoding="utf-8") as fh:
        contexts = {k: v for k, v in json.load(fh).items() if not k.startswith("_")}
    pattern = os.path.join(HERE, "sentences", (args.file or "*") + ".jsonl")
    cases = load_cases(glob.glob(pattern))
    cases = [
        c
        for c in cases
        if (not args.trade or c["trade"] == args.trade)
        and (not args.style or c["style"] == args.style)
        and (not args.id or c["id"].startswith(args.id))
    ]
    if not cases:
        sys.exit("no cases selected")

    run = make_http(args.url) if args.url else make_inprocess()
    mode = f"HTTP {args.url}" if args.url else "in process (rules)"

    results = []
    for c in cases:
        try:
            got, source = run(request_body(c, contexts))
            bad = compare(c["expect"], got)
            err = None
        except Exception as exc:  # a crash is a failure, not a stop
            got, source, bad, err = {}, "?", [("crash", None, None)], f"{type(exc).__name__}: {exc}"
        results.append({"case": c, "got": got, "source": source, "bad": bad, "err": err})

    ok_all = sum(1 for r in results if not r["bad"])
    save = [r for r in results if r["case"]["expect"].get("intent") in SAVE_INTENTS]
    ok_save = sum(1 for r in save if not r["bad"])
    intent_ok = sum(
        1 for r in results if not any(f == "intent" or f == "crash" for f, _, _ in r["bad"])
    )

    lines: list[str] = []
    out = lines.append
    out("# Parser score")
    out("")
    out(
        f"Run {dt.datetime.now().isoformat(timespec='seconds')} | mode: {mode} | cases: {len(results)}"
    )
    out("")
    out("| Metric | Score |")
    out("| --- | --- |")
    out(f"| All cases fully correct (every `expect` field) | {pct(ok_all, len(results))} |")
    out(
        f"| Entries and payments fully correct | {pct(ok_save, len(save))} |"
    )
    out(f"| Intent correct | {pct(intent_ok, len(results))} |")
    out("")

    # trade x style
    trades = sorted({r["case"]["trade"] for r in results})
    out("## Response sources")
    out("")
    out("| source | cases |")
    out("| --- | --- |")
    for source, n in sorted(collections.Counter(r["source"] for r in results).items()):
        out(f"| {source} | {n} |")
    out("")

    out("## Fully correct by trade and style")
    out("")
    out("| trade | " + " | ".join(STYLES) + " | all |")
    out("| --- |" + " --- |" * (len(STYLES) + 1))
    tot_style = collections.defaultdict(lambda: [0, 0])
    for t in trades:
        cells = []
        row_ok = row_n = 0
        for s in STYLES:
            sel = [r for r in results if r["case"]["trade"] == t and r["case"]["style"] == s]
            ok = sum(1 for r in sel if not r["bad"])
            cells.append(f"{100 * ok / len(sel):.0f}% ({ok}/{len(sel)})" if sel else "-")
            row_ok += ok
            row_n += len(sel)
            tot_style[s][0] += ok
            tot_style[s][1] += len(sel)
        out(
            f"| {t} | " + " | ".join(cells) + f" | {100 * row_ok / row_n:.0f}% ({row_ok}/{row_n}) |"
        )
    cells = [
        f"{100 * tot_style[s][0] / tot_style[s][1]:.0f}% ({tot_style[s][0]}/{tot_style[s][1]})"
        if tot_style[s][1]
        else "-"
        for s in STYLES
    ]
    out(
        "| **all** | "
        + " | ".join(cells)
        + f" | {100 * ok_all / len(results):.0f}% ({ok_all}/{len(results)}) |"
    )
    out("")

    # by expected intent
    out("## Fully correct by expected intent")
    out("")
    out("| intent | score |")
    out("| --- | --- |")
    by_intent = collections.defaultdict(lambda: [0, 0])
    for r in results:
        i = r["case"]["expect"].get("intent", "?")
        by_intent[i][1] += 1
        by_intent[i][0] += 0 if r["bad"] else 1
    for i, (ok, n) in sorted(by_intent.items()):
        out(f"| {i} | {pct(ok, n)} |")
    out("")

    # failure kinds
    kinds: dict[str, list[str]] = collections.defaultdict(list)
    for r in results:
        for f, e, g in r["bad"]:
            k = "crash" if f == "crash" else kind_of(f, e, g, r["case"]["expect"])
            kinds[k].append(r["case"]["id"])
    out(f"## Most common failure kinds (top {args.top})")
    out("")
    out("A case with two wrong fields counts once under each kind.")
    out("")
    out("| # | kind | cases | example ids |")
    out("| --- | --- | --- | --- |")
    ranked = sorted(kinds.items(), key=lambda kv: -len(kv[1]))
    for n, (k, ids) in enumerate(ranked[: args.top], 1):
        out(f"| {n} | {k} | {len(ids)} | {', '.join(ids[:4])} |")
    out("")

    # failures
    fails = [r for r in results if r["bad"]]
    out(f"## Failures ({len(fails)})")
    out("")
    for r in fails:
        c = r["case"]
        aw = f" awaiting={show(c['awaiting'])}" if c.get("awaiting") else ""
        out(
            f"- `{c['id']}` [{c['trade']}/{c['style']}/{c.get('screen', 'home')}{aw}] {show(c['text'])}"
        )
        if r["err"]:
            out(f"  - crash: {r['err']}")
        for f, e, g in r["bad"]:
            out(f"  - {f}: expected {show(e)}, got {show(g)}")
        if c.get("note"):
            out(f"  - note: {c['note']}")
    out("")

    text = "\n".join(lines)
    if args.quiet:
        print("\n".join(lines[: lines.index(f"## Failures ({len(fails)})")]))
    else:
        print(text)
    if not args.no_write and not (args.trade or args.style or args.id or args.file):
        os.makedirs(os.path.join(HERE, "results"), exist_ok=True)
        with open(os.path.join(HERE, "results", "latest.md"), "w", encoding="utf-8") as fh:
            fh.write(text + "\n")
        print(f"\nwrote {os.path.join(HERE, 'results', 'latest.md')}", file=sys.stderr)
    elif not args.no_write:
        print("\n(filtered run: results/latest.md not overwritten)", file=sys.stderr)
    sys.exit(0)


if __name__ == "__main__":
    main()
