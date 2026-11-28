"""Rule-based reader for /understand (no key needed; decisions 0003 and 0010).

Pipeline: pull out a vehicle number, tokenise, normalise every token to a phonetic key, mark
context customers, merge number words into numbers, then pick the intent and fill fields.
"""

import datetime as dt
import re
from dataclasses import dataclass, field

from app.rules.lexicon import Lexicon, for_language
from app.rules.normalize import key
from app.rules.numbers import combine, parse_digits, tidy
from app.understand.schemas import (
    ChoiceAwaiting,
    FieldAwaiting,
    Filter,
    NumberAwaiting,
    ParsedResult,
    UnderstandRequest,
    YesNoAwaiting,
)

CLEAR = 0.9
GUESSED = 0.5

_STATES = (
    "AN AP AR AS BR CG CH DD DL DN GA GJ HP HR JH JK KA KL LA LD MH ML MN MP MZ NL OD OR PB "
    "PY RJ SK TN TR TS UK UP WB BH"
).split()
_VEHICLE = re.compile(
    r"(?<![A-Za-z0-9])([A-Za-z]{2})[\s-]*(\d{1,2})[\s-]*([A-Za-z]{0,3})[\s-]*(\d{3,4})(?![0-9])"
)
_TOKEN = re.compile(r"₹|\d+(?:\.\d+)?|[^\s\d,.!?;:\"'()\[\]/\-–—₹]+")
_SUFFIXES = ("ukita", "kita", "uku", "ku", "uta", "ota", "ukum", "um", "ai", "e")
_IMPLIED_UNIT = {
    "tea": "cup", "coffee": "cup", "milk": "L", "curd": "L", "rice": "kg", "sugar": "kg",
}  # fmt: skip


@dataclass
class Tok:
    raw: str
    key: str
    cats: set[str] = field(default_factory=set)
    num: float | None = None
    digit: bool = False
    used: bool = False
    customer: str | None = None


# --------------------------------------------------------------------------- tokens


def _extract_vehicle(text: str) -> tuple[str | None, str]:
    for m in _VEHICLE.finditer(text):
        if m.group(1).upper() in _STATES:
            plate = "".join(g for g in m.groups() if g).upper()
            return plate, text[: m.start()] + " " + text[m.end() :]
    return None, text


def _tokenize(text: str, lex: Lexicon) -> list[Tok]:
    text = re.sub(r"(\d),(\d{3})\b", r"\1\2", text)
    toks: list[Tok] = []
    for raw in _TOKEN.findall(text):
        if raw == "₹":
            toks.append(Tok(raw, "rs", {"amount_marker"}))
            continue
        digits = parse_digits(raw)
        if digits is not None:
            toks.append(Tok(raw, raw, num=digits, digit=True))
            continue
        k, num, cats = lex.lookup(raw)
        if not k:
            continue
        toks.append(Tok(raw, k, cats, num=num))
    return toks


def _name_keys(name: str) -> list[str]:
    out: list[str] = []
    for raw in _TOKEN.findall(name):
        d = parse_digits(raw)
        out.append(str(tidy(d)) if d is not None else key(raw))
    return [k for k in out if k]


def _tok_match(tok: Tok, k: str, last: bool) -> bool:
    tk = str(tidy(tok.num)) if tok.digit and tok.num is not None else tok.key
    if tk == k:
        return True
    if last and not tok.digit:
        return any(tk.endswith(s) and tk[: -len(s)] == k for s in _SUFFIXES)
    return False


def _mark_customers(toks: list[Tok], customers: list[str]) -> str | None:
    """Mark the first context customer spoken; returns its context spelling."""
    names = sorted(((c, _name_keys(c)) for c in customers if c.strip()), key=lambda x: -len(x[1]))
    best: tuple[int, int, str] | None = None  # (start, length, name)
    for name, keys in names:
        n = len(keys)
        if n == 0:
            continue
        for i in range(len(toks) - n + 1):
            if all(_tok_match(toks[i + j], keys[j], j == n - 1) for j in range(n)):
                if best is None or i < best[0] or (i == best[0] and n > best[1]):
                    best = (i, n, name)
                break
    if best is None:
        return None
    start, n, name = best
    for t in toks[start : start + n]:
        t.used = True
        t.customer = name
    return name


def _merge_numbers(toks: list[Tok]) -> list[Tok]:
    """Collapse runs of number words into one number token. Digits stay single."""
    out: list[Tok] = []
    run: list[Tok] = []

    def flush() -> None:
        if not run:
            return
        values = combine([t.num for t in run if t.num is not None])
        raw = " ".join(t.raw for t in run)
        for v in values:
            out.append(Tok(raw, str(tidy(v)), num=v))
        run.clear()

    for t in toks:
        if t.num is not None and not t.digit and not t.used:
            run.append(t)
            continue
        if run and t.raw.lower() in ("and", "&", "um", "a"):
            continue  # "two and a half"
        flush()
        out.append(t)
    flush()
    return out


# --------------------------------------------------------------------------- helpers


def _pref(cats: set[str], prefix: str) -> str | None:
    for c in sorted(cats):
        if c.startswith(prefix):
            return c[len(prefix) :]
    return None


def _has(toks: list[Tok], cat: str) -> bool:
    return any(cat in t.cats for t in toks if not t.used)


def _content(toks: list[Tok]) -> list[Tok]:
    return [t for t in toks if not t.used and "stop" not in t.cats]


def _next_weekday(today: dt.date, weekday: int) -> dt.date:
    days = (weekday - today.weekday()) % 7 or 7
    return today + dt.timedelta(days=days)


def _blank(intent: str, confidence: float = CLEAR, **kw: object) -> ParsedResult:
    return ParsedResult.model_validate({"intent": intent, "confidence": confidence, **kw})


def _unclear() -> ParsedResult:
    return _blank("unclear", 0.0)


def _match_item(tok: Tok, lex: Lexicon, items: dict[str, int]) -> str | None:
    canon = _pref(tok.cats, "item:")
    for name in items:
        if key(name) == tok.key:
            return name
        if canon and (name.lower() == canon or _pref(lex.lookup(name)[2], "item:") == canon):
            return name
    return canon


def _is_item(tok: Tok, lex: Lexicon, items: dict[str, int]) -> bool:
    m = _match_item(tok, lex, items)
    return bool(m) and (any(c.startswith("item:") for c in tok.cats) or m in items)


def _door_customer(toks: list[Tok]) -> str | None:
    for i, t in enumerate(toks[:-1]):
        nxt = toks[i + 1]
        if not t.used and t.key in ("tur", "vitu", "virtu") and nxt.num is not None:
            t.used = nxt.used = True
            return f"Door {tidy(nxt.num)}"
    return None


def _guess_customer(toks: list[Tok]) -> str | None:
    """Leading unknown words are taken as a new customer's name, as heard."""
    picked: list[Tok] = []
    for t in toks:
        if t.used or "stop" in t.cats:
            if picked:
                break
            continue
        if t.cats or t.num is not None or len(picked) == 2:
            break
        picked.append(t)
    if not picked:
        return None
    for t in picked:
        t.used = True
    return " ".join(t.raw if not t.raw.islower() else t.raw.capitalize() for t in picked)


# --------------------------------------------------------------------------- fields


@dataclass
class Fields:
    quantity: float | None = None
    unit: str | None = None
    amount: int | None = None
    item: str | None = None
    extra: dict[str, float | int | str] = field(default_factory=dict)
    date: dt.date | None = None
    due_date: dt.date | None = None
    paid: bool | None = None
    evidence: bool = False


def _extract_fields(toks: list[Tok], lex: Lexicon, req: UnderstandRequest) -> Fields:
    f = Fields()
    today = req.context.today
    n = len(toks)

    def free_num(i: int) -> Tok | None:
        if 0 <= i < n and toks[i].num is not None and not toks[i].used:
            return toks[i]
        return None

    # Trade fields: "chest 36", "36 chest".
    for i, t in enumerate(toks):
        name = _pref(t.cats, "field:") if not t.used else None
        if not name:
            continue
        num = free_num(i + 1) or free_num(i - 1)
        if num is not None and num.num is not None:
            f.extra[name] = tidy(num.num)
            num.used = True
            t.used = True
            f.evidence = True

    # Amounts: "180 rupees", "rs 180", "₹180".
    for i, t in enumerate(toks):
        if t.used or "amount_marker" not in t.cats:
            continue
        num = free_num(i - 1) or free_num(i + 1)
        t.used = True
        if num is not None and num.num is not None and f.amount is None:
            f.amount = int(round(num.num))
            num.used = True
            f.evidence = True

    # Quantity with unit: "rendu litre", "500 ml".
    for i, t in enumerate(toks):
        unit = _pref(t.cats, "unit:") if not t.used else None
        if not unit:
            continue
        t.used = True
        num = free_num(i - 1) or free_num(i + 1)
        scale = 1.0
        if unit in ("ml", "g"):
            unit, scale = ("L" if unit == "ml" else "kg"), 0.001
        f.unit = f.unit or unit
        f.evidence = True
        if num is not None and num.num is not None and f.quantity is None:
            f.quantity = num.num * scale
            num.used = True

    # Items.
    for t in toks:
        if t.used:
            continue
        item = _match_item(t, lex, req.context.items)
        is_item_word = any(c.startswith("item:") for c in t.cats)
        if item and (is_item_word or item in req.context.items):
            if f.item is None:
                f.item = item
            t.used = True
            f.evidence = True

    # Work done (mechanic) and vehicle are handled by the caller; work words here.
    work = [w for t in toks if not t.used and (w := _pref(t.cats, "work:"))]
    if work:
        f.extra["work"] = " ".join(dict.fromkeys(work))
        for t in toks:
            if _pref(t.cats, "work:"):
                t.used = True
        f.evidence = True

    # Dates.
    for t in toks:
        if t.used:
            continue
        wd = _pref(t.cats, "weekday:")
        if wd is not None:
            f.due_date = _next_weekday(today, int(wd))
        elif "date:tomorrow" in t.cats:
            f.due_date = today + dt.timedelta(days=1)
        elif "date:yesterday" in t.cats:
            f.date = today - dt.timedelta(days=1)
        elif "date:today" in t.cats:
            f.date = today
        else:
            continue
        t.used = True
        f.evidence = True

    # Paid now or credit.
    for t in toks:
        if t.used:
            continue
        if t.cats & {"kw:cash", "kw:paid"}:
            f.paid, t.used = True, True
        elif "kw:credit" in t.cats:
            f.paid, t.used = False, True
        elif "kw:due" in t.cats:
            t.used = True

    # Bare numbers: first is the quantity, a second one the amount.
    for t in toks:
        if t.used or t.num is None:
            continue
        if f.quantity is None:
            f.quantity = t.num
        elif f.amount is None:
            f.amount = int(round(t.num))
        else:
            continue
        t.used = True
        f.evidence = True
    return f


def _leftover(toks: list[Tok]) -> list[Tok]:
    return [t for t in toks if not t.used and not t.cats and t.num is None]


# --------------------------------------------------------------------------- intents


def _choice(toks: list[Tok], lex: Lexicon, options: list[str]) -> ParsedResult | None:
    keys = [set(_name_keys(o)) for o in options]
    common = set.intersection(*keys) if keys else set()
    spoken = {str(tidy(t.num)) if t.num is not None else t.key for t in toks}
    scores = [len(spoken & (k - common)) for k in keys]
    best = max(scores, default=0)
    if best > 0 and scores.count(best) == 1:
        return _blank("choice", choice_index=scores.index(best))
    for t in toks:
        o = _pref(t.cats, "ord:")
        if o is not None and int(o) < len(options):
            return _blank("choice", choice_index=int(o))
        if "kw:latest" in t.cats:
            return _blank("choice", choice_index=len(options) - 1)
    nums = [t.num for t in toks if t.num is not None]
    if len(nums) == 1 and nums[0] is not None and 1 <= nums[0] <= len(options):
        return _blank("choice", choice_index=int(nums[0]) - 1, confidence=GUESSED)
    return None


def _question(
    toks: list[Tok], lex: Lexicon, req: UnderstandRequest, customer: str | None,
    vehicle: str | None,
) -> ParsedResult:  # fmt: skip
    today = req.context.today
    content = _content(toks)
    has = lambda c: any(c in t.cats for t in content)  # noqa: E731
    neg_paid = has("kw:paid") and has("kw:neg")
    unpaid = has("kw:unpaid") or has("kw:unpaid_verb") or neg_paid

    # Period words.
    date_from = date_to = None
    prev = has("kw:prev")
    for i, t in enumerate(content):
        if "kw:latest" in t.cats and i + 1 < len(content):
            if content[i + 1].cats & {"kw:month", "kw:week"}:
                prev = True
                t.cats = t.cats - {"kw:latest"}
    if has("kw:month"):
        first = today.replace(day=1)
        if prev:
            end = first - dt.timedelta(days=1)
            date_from, date_to = end.replace(day=1), end
        else:
            date_from, date_to = first, today
    elif has("kw:week"):
        monday = today - dt.timedelta(days=today.weekday())
        if prev:
            date_from, date_to = monday - dt.timedelta(days=7), monday - dt.timedelta(days=1)
        else:
            date_from, date_to = monday, today
    elif has("date:today"):
        date_from = date_to = today
    elif has("date:yesterday"):
        date_from = date_to = today - dt.timedelta(days=1)

    item = None
    for t in content:
        m = _match_item(t, lex, req.context.items)
        if m and (any(c.startswith("item:") for c in t.cats) or m in req.context.items):
            item = m
            break

    latest = has("kw:latest")
    history = has("kw:history")
    total = has("kw:total")
    count = has("kw:count") and not total

    extra: dict[str, float | int | str] = {}
    if vehicle:
        extra["vehicle_number"] = vehicle

    if unpaid and not (latest or history):
        target, sort, answer = "balances", "amount_desc", "total" if total else "unpaid_list"
    else:
        target = "entries"
        if latest:
            sort, answer = "date_desc", "latest"
        elif history:
            sort, answer = "date_desc", "history"
        elif total:
            sort, answer = None, "total"
        else:
            sort, answer = None, "count"

    cue = unpaid or latest or history or total or count or customer or vehicle or item
    cue = cue or date_from is not None
    if not cue and not has("kw:q"):
        return _unclear()
    flt = Filter(
        target=target,
        customer=customer,
        item=item,
        extra=extra,
        date_from=date_from,
        date_to=date_to,
        unpaid_only=unpaid,
        sort=sort,
        limit=None,
        answer=answer,
    )
    return _blank("question", CLEAR if cue else GUESSED, filter=flt)


def parse(req: UnderstandRequest) -> ParsedResult:
    lex = for_language(req.language)
    ctx = req.context
    vehicle, text = _extract_vehicle(req.text)
    toks = _tokenize(text, lex)
    customer = _mark_customers(toks, ctx.customers)
    toks = _merge_numbers(toks)
    content = _content(toks)
    awaiting = req.awaiting

    if not content and customer is None and vehicle is None:
        return _unclear()

    # Answer to "which one?".
    if isinstance(awaiting, ChoiceAwaiting):
        picked = _choice(toks, lex, awaiting.options)
        if picked is not None:
            return picked

    if _has(toks, "kw:undo"):
        return _blank("undo")

    if _has(toks, "kw:bill"):
        # "send bill", "show the bills", "bill anuppu", "send bill to Door 12", "Door 12 bill".
        # Any other word ("unpaid", an amount, an item) means it is not a bill request.
        who = customer or _door_customer(toks)
        loose = {"kw:bill", "kw:send", "kw:q"}
        if all(t.used or t.cats & loose for t in _content(toks)):
            return _blank("bills", customer=who)

    # Corrections: a leading "no"/"illa", or a correction word anywhere ("sorry", "actually",
    # "was", "change", "make it", "maathu", "thappu"), followed by a new value. A bare "no"
    # answers a yes/no question.
    lead = 0
    while lead < len(content) and content[lead].cats & {"kw:no", "kw:corr"}:
        lead += 1
    lead_no = lead > 0 and "kw:no" in content[0].cats
    asking = req.screen == "ask" or "?" in req.text or _has(toks, "kw:q")
    corr = [t for t in content if "kw:corr" in t.cats] if not asking else []
    if lead_no or corr:
        fresh = (
            not lead_no
            and customer is not None
            and any(_is_item(t, lex, ctx.items) for t in content if not t.used)
        )
        if not fresh:
            signal = content[:lead] + corr
            for t in signal:
                t.used = True
            rest = [t for t in content if not t.used]
            if rest or customer:
                f = _extract_fields(toks, lex, req)
                if f.evidence or customer:
                    return _blank(
                        "correction",
                        customer=customer,
                        item=f.item,
                        quantity=tidy(f.quantity) if f.quantity is not None else None,
                        unit=f.unit,
                        amount=f.amount,
                        paid=bool(f.paid),
                        date=f.date,
                        due_date=f.due_date,
                        extra=f.extra,
                    )
            if lead_no and not rest:
                return _blank("no")

    only_yes = bool(content) and all("kw:yes" in t.cats for t in content)
    if only_yes or (isinstance(awaiting, YesNoAwaiting) and _has(toks, "kw:yes")):
        return _blank("yes")
    if isinstance(awaiting, YesNoAwaiting) and _has(toks, "kw:no"):
        return _blank("no")

    blocking = customer is not None or _has(toks, "kw:paid")
    if isinstance(awaiting, NumberAwaiting) and not blocking:
        nums = [t for t in toks if t.num is not None and not t.used]
        if nums and nums[0].num is not None:
            return _blank("entry", quantity=tidy(nums[0].num))

    if isinstance(awaiting, FieldAwaiting) and not blocking:
        f = _extract_fields(toks, lex, req)
        extra = dict(f.extra)
        name = awaiting.field
        if name not in extra:
            if f.quantity is not None:
                extra[name] = tidy(f.quantity)
            elif f.amount is not None:
                extra[name] = f.amount
            else:
                words = " ".join(t.raw for t in _leftover(toks))
                if words:
                    extra[name] = words
        if extra:
            return _blank("entry", extra=extra)

    is_question = (
        req.screen == "ask" or "?" in req.text or _has(toks, "kw:q") or _has(toks, "kw:unpaid")
    )
    if is_question:
        return _question(toks, lex, req, customer, vehicle)

    door = None if customer else _door_customer(toks)
    f = _extract_fields(toks, lex, req)
    if vehicle:
        f.extra["vehicle_number"] = vehicle
        f.evidence = True

    spoken_item = f.item is not None
    is_payment = bool(f.paid) and _paid_word(toks, lex) and not spoken_item and f.unit is None
    guessed = None
    if customer is None and door is None and (f.evidence or is_payment):
        guessed = _guess_customer(toks)
    who = customer or door or guessed
    left = _leftover(toks)
    notes = " ".join(t.raw for t in left) or None
    confidence = CLEAR if (guessed is None and notes is None) else GUESSED

    if is_payment:
        amount = (
            f.amount
            if f.amount is not None
            else (int(round(f.quantity)) if f.quantity is not None else None)
        )
        if amount is None and who is None:
            return _unclear()
        if amount is None or who is None:
            confidence = GUESSED
        return _blank(
            "payment",
            confidence,
            customer=who,
            amount=amount,
            paid=True,
            date=f.date or ctx.today,
            notes=notes,
        )

    if not f.evidence and who is None:
        return _unclear()

    item = f.item
    if item is None and len(ctx.items) == 1:
        item = next(iter(ctx.items))
    unit = f.unit
    if unit is None and item is not None:
        canon = _pref(lex.lookup(item)[2], "item:") or item
        unit = _IMPLIED_UNIT.get(canon)
    if not f.evidence:
        confidence = GUESSED
    return _blank(
        "entry",
        confidence,
        customer=who,
        item=item,
        quantity=tidy(f.quantity) if f.quantity is not None else None,
        unit=unit,
        amount=f.amount,
        paid=bool(f.paid),
        date=f.date or ctx.today,
        due_date=f.due_date,
        notes=notes,
        extra=f.extra,
    )


def _paid_word(toks: list[Tok], lex: Lexicon) -> bool:
    """True when a "paid" verb (not just "cash") was spoken."""
    return any("kw:paid" in t.cats for t in toks)
