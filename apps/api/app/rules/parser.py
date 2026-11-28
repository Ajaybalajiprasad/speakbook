"""Rule-based reader for /understand (no key needed; decisions 0003 and 0010).

Pipeline: pull out a vehicle number, tokenise, normalise every token to a phonetic key, mark
context customers, merge number words into numbers, then pick the intent and fill fields.
"""

import datetime as dt
import re
from dataclasses import dataclass, field

from app.rules.lexicon import Lexicon, for_language
from app.rules.lexicon.en import NUMBERS as EN_NUMBERS
from app.rules.normalize import is_tamil, key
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
# Letters and digits may come one by one ("T N 22 A B 1 2 3 4").
_VEHICLE = re.compile(
    r"(?<![A-Za-z0-9])([A-Za-z][\s-]?[A-Za-z])[\s-]*(\d(?:[\s-]?\d)?)[\s-]*"
    r"((?:[A-Za-z][\s-]?){0,3}?)[\s-]*(\d(?:[\s-]?\d){2,3})(?![0-9A-Za-z])"
)
# English letter names in Tamil script (plates read aloud: "டிஎன் 37 பிஇசட் 9090"). டி and
# பி are D/T and B/P; the state code decides, otherwise the first spelling wins.
_TA_LETTERS = {
    "ஏ": "A", "பி": "BP", "பீ": "PB", "சி": "C", "சீ": "C", "டி": "TD", "டீ": "TD", "ஈ": "E",
    "இ": "E", "எஃப்": "F", "ஜி": "G", "ஜீ": "G", "ஹெச்": "H", "எச்": "H", "ஐ": "I", "ஜே": "J",
    "கே": "K", "எல்": "L", "எம்": "M", "என்": "N", "ஓ": "O", "க்யூ": "Q", "ஆர்": "R",
    "எஸ்": "S", "யூ": "U", "வி": "V", "வீ": "V", "டபிள்யூ": "W", "எக்ஸ்": "X", "ஒய்": "Y",
    "இசட்": "Z", "ஜெட்": "Z", "செட்": "Z", "சட்": "Z",
}  # fmt: skip
_TA_LETTER_NAMES = sorted(_TA_LETTERS, key=len, reverse=True)
_TA_WORD = re.compile(r"[\u0B80-\u0BFF]+")
_TOKEN = re.compile(r"₹|\d+(?:\.\d+)?|[^\s\d,.!?;:\"'()\[\]/\-–—₹]+")
# Case endings on a name, longest first; "v" is the glide after a vowel (Priya-vukku).
_SUFFIXES = (
    "vukita", "ukita", "kita", "vukum", "ukum", "vuku", "uku", "ku", "vuta", "uta", "ota",
    "vum", "um", "vai", "ai", "e",
)  # fmt: skip
_IMPLIED_UNIT = {
    "tea": "cup", "coffee": "cup", "milk": "L", "curd": "L", "rice": "kg", "sugar": "kg",
    "vada": "pc", "idli": "pc", "dosa": "pc", "samosa": "pc", "bun": "pc", "biscuit": "pc",
    "egg": "pc",
}  # fmt: skip
_UNDO_PHRASE = re.compile(
    r"\b(?:take|took)\s+(?:that|it|this|the last one)?\s*out\b|\bscratch that\b"
)
# "vehicle number is ...", "amount should be ...": restating one field of the last entry.
_FIELD_IS = re.compile(
    r"^\W*(?:the\s+)?(?:vehicle|vandi|bike|car|scooter)?\s*(?:number|no|amount|price|rate|"
    r"quantity|qty|chest|waist|shoulder|length|hip|sleeve|neck)\s+(?:is|was|should be)\b",
    re.IGNORECASE,
)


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


def _ta_letters(word: str) -> list[str] | None:
    """Letter options of a Tamil-script word made only of letter names, else None."""
    out: list[str] = []
    i = 0
    while i < len(word):
        name = next((n for n in _TA_LETTER_NAMES if word.startswith(n, i)), None)
        if name is None:
            return None
        out.append(_TA_LETTERS[name])
        i += len(name)
    return out if 0 < len(out) <= 3 else None


def _latin_plate_letters(text: str) -> str:
    """Rewrite Tamil letter-name words that sit next to digits as Latin letters."""

    def sub(m: re.Match[str]) -> str:
        opts = _ta_letters(m.group(0))
        if opts is None:
            return m.group(0)
        if len(opts) == 2:
            for a in opts[0]:
                for b in opts[1]:
                    if a + b in _STATES:
                        return a + b
        return "".join(o[0] for o in opts)

    return _TA_WORD.sub(sub, text)


def _extract_vehicle(text: str) -> tuple[str | None, str]:
    for source in (text, _latin_plate_letters(text)):
        for m in _VEHICLE.finditer(source):
            if re.sub(r"[\s-]", "", m.group(1)).upper() in _STATES:
                plate = re.sub(r"[\s-]", "", "".join(g for g in m.groups() if g)).upper()
                return plate, source[: m.start()] + " " + source[m.end() :]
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


def _loose(k: str) -> str:
    """Name key that ignores vowel length and the vowel Tamil script puts inside consonant
    clusters: பிரியா (piriyaa) = Priya, ரமேஷ் (rameesh) = Ramesh, லட்சுமி = Lakshmi."""
    k = k.replace("e", "i").replace("o", "u")
    return re.sub(r"(?<=[^aiu\d])[iu](?=[^aiu\d])", "", k)


def _tok_match(tok: Tok, k: str, last: bool) -> bool:
    if tok.num is not None and k.isdigit():
        return str(tidy(tok.num)) == k  # "Door twelve", "Door pannendu" = Door 12
    tk = str(tidy(tok.num)) if tok.digit and tok.num is not None else tok.key
    if tk == k:
        return True
    if tok.digit:
        return False
    stems = [tk] + ([tk[: -len(s)] for s in _SUFFIXES if tk.endswith(s)] if last else [])
    if k in stems:
        return True
    if is_tamil(tok.raw) and len(k) >= 3:
        return _loose(k) in {_loose(x) for x in stems}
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


def _merge_items(toks: list[Tok], lex: Lexicon, items: dict[str, int]) -> list[Tok]:
    """Join a multi-word context item ("oil change", "brake shoe") into one item token, and
    keep "change" after a job word ("oil change") from reading as a correction."""
    spans = [(name, _name_keys(name)) for name in items]
    spans = sorted((x for x in spans if len(x[1]) > 1), key=lambda x: -len(x[1]))
    out: list[Tok] = []
    i = 0
    while i < len(toks):
        for name, keys in spans:
            part = toks[i : i + len(keys)]
            if len(part) == len(keys) and all(
                not t.used and t.key == k for t, k in zip(part, keys, strict=True)
            ):
                raw = " ".join(t.raw for t in part)
                out.append(Tok(raw, key(name.replace(" ", "")), {f"item:{name}"}))
                i += len(keys)
                break
        else:
            t = toks[i]
            prev = out[-1] if out else None
            job = prev is not None and any(c.startswith("work:") for c in prev.cats)
            if job and t.raw.lower() == "change" and prev is not None:
                prev.raw += " change"
                t.cats = {"stop"}
            out.append(t)
            i += 1
    return out


_HOMOPHONES = {"to": 2.0, "too": 2.0, "for": 4.0}


def _homophone_numbers(toks: list[Tok], lex: Lexicon, items: dict[str, int]) -> None:
    """The recognizer writes "two" as "to" and "four" as "for": "Door 18 ku to litre", "Raja
    for tea". Only directly before a unit or an item, and not after a number ("50 for tea"),
    so "send bill to Door 12" keeps its "to"."""
    for i, t in enumerate(toks[:-1]):
        value = _HOMOPHONES.get(t.raw.lower())
        if value is None or t.used:
            continue
        nxt = toks[i + 1]
        before_item = bool(_pref(nxt.cats, "unit:")) or _is_item(nxt, lex, items)
        if i > 0 and toks[i - 1].num is not None and not toks[i - 1].used:
            if value == 4.0 and _is_item(nxt, lex, items):
                t.cats = {"amount_marker"}  # "paid 50 for tea": 50 is the price
            continue
        if before_item:
            t.num, t.cats = value, set()


def _merge_numbers(toks: list[Tok]) -> list[Tok]:
    """Collapse runs of number words into one number token. Digits stay single."""
    out: list[Tok] = []
    run: list[Tok] = []

    def flush() -> None:
        if not run:
            return
        nums = [t.num for t in run if t.num is not None]
        # English prices said in pairs: "seven fifty" = 750, "one twenty five" = 125.
        english = all(t.raw.lower() in EN_NUMBERS for t in run)
        if english and len(nums) >= 2 and 1 <= nums[0] <= 9 and nums[1] in _TENS:
            if 100 not in nums and 1000 not in nums:
                nums = [nums[0] * 100, *nums[1:]]
        values = combine(nums)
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


_TENS = (20, 30, 40, 50, 60, 70, 80, 90)
_WITHIN = {"in", "within", "after", "la", "le", "il", "kulla", "ல", "குள்ள", "ல்ல"}
_AGO = {"ago", "back", "before", "munnadi", "munnaadi", "munnaala", "முன்னாடி", "முன்பு"}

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
    job = _pref(tok.cats, "work:")  # சர்வீஸ், பஞ்சர் when the vendor sells them as items
    for name in items:
        k = key(name.replace(" ", ""))
        if k == tok.key or (tok.key.endswith("s") and tok.key[:-1] == k):  # "teas"
            return name
        if canon and (name.lower() == canon or _pref(lex.lookup(name)[2], "item:") == canon):
            return name
        if job and name.lower() == job:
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

    # "naalu naal la delivery", "in 4 days": due that many days from today. Needs a "within"
    # word or a delivery word, so "rendu naal paal" (two days' milk) stays a quantity.
    due_cue = any("kw:due" in t.cats for t in toks)
    for i, t in enumerate(toks):
        if t.used or "date:days" not in t.cats:
            continue
        before = toks[i - 2].raw.lower() if i >= 2 else ""
        after = toks[i + 1].raw.lower() if i + 1 < n else ""
        if after in _AGO or not (due_cue or before in _WITHIN or after in _WITHIN):
            continue
        num = free_num(i - 1)
        if num is not None and num.num is not None and 0 < num.num <= 60:
            f.due_date = today + dt.timedelta(days=int(num.num))
            num.used = t.used = True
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

    # Bare numbers: first is the quantity, a second one the amount. A job (service, oil
    # change) is not counted, so a lone number with it is the price ("rendu tyre" stays a count:
    # no job costs under 20 rupees).
    bare = [t for t in toks if not t.used and t.num is not None]
    job = req.context.trade == "mechanic" or "work" in f.extra
    price = bare[0].num if len(bare) == 1 else None
    if job and f.unit is None and f.amount is None and price is not None and price >= 20:
        f.amount = int(round(price))
        bare[0].used = True
        f.evidence = True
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
    # "Ravi ku evlo kadan", "Priya kadan irukka": credit asked about = what is owed.
    unpaid = has("kw:unpaid") or has("kw:unpaid_verb") or neg_paid or has("kw:credit")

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
    # "enna enna", "what all": a list of what was done.
    repeated_q = any(
        "kw:q" in a.cats and a.key == b.key for a, b in zip(content, content[1:], strict=False)
    )
    history = has("kw:history") or (repeated_q and not unpaid)  # "yaar yaar baaki" = who owes
    total = has("kw:total")
    count = has("kw:count") and not total

    extra: dict[str, float | int | str] = {}
    if vehicle:
        extra["vehicle_number"] = vehicle

    if unpaid and not (latest or history):
        # One named customer's balance is a sum, not a list.
        target, sort = "balances", "amount_desc"
        answer = "total" if total or customer else "unpaid_list"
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
    if not cue:
        return _unclear()  # a bare "enna?" / "what?" asks nothing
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
    return _blank("question", filter=flt)


def parse(req: UnderstandRequest) -> ParsedResult:
    lex = for_language(req.language)
    ctx = req.context
    vehicle, text = _extract_vehicle(req.text)
    toks = _tokenize(text, lex)
    customer = _mark_customers(toks, ctx.customers)
    toks = _merge_items(toks, lex, ctx.items)
    _homophone_numbers(toks, lex, ctx.items)
    toks = _merge_numbers(toks)
    # "GPay panninaanga", "cash pannitaar": a pay method with "did" is a payment verb.
    if _has(toks, "kw:cash"):
        for t in toks:
            if "kw:did" in t.cats:
                t.cats = t.cats | {"kw:paid"}
    content = _content(toks)
    awaiting = req.awaiting

    if not content and customer is None and vehicle is None:
        return _unclear()

    # Answer to "which one?".
    if isinstance(awaiting, ChoiceAwaiting):
        picked = _choice(toks, lex, awaiting.options)
        if picked is not None:
            return picked

    undo = _has(toks, "kw:undo") or bool(_UNDO_PHRASE.search(req.text))
    if undo and isinstance(awaiting, YesNoAwaiting):
        if all(t.cats & {"kw:undo", "kw:no"} for t in content):
            return _blank("no")  # "cancel" answers "save this?"
    if undo:
        return _blank("undo")

    if _has(toks, "kw:bill"):
        # "send bill", "show the bills", "bill anuppu", "send bill to Door 12", "Door 12 bill".
        # Any other word ("unpaid", an amount, an item) means it is not a bill request.
        who = customer or _door_customer(toks)
        loose = {"kw:bill", "kw:send", "kw:q", "kw:all"}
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
    restate = not asking and customer is None and bool(_FIELD_IS.search(req.text))
    if lead_no or corr or restate:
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
            # "Not puncture, service": the item right after the "not" is the old value.
            items_said = [t for t in rest if _is_item(t, lex, ctx.items)]
            if lead_no and len(items_said) > 1 and items_said[0] is rest[0]:
                rest[0].used = True
            if rest or customer or vehicle:
                f = _extract_fields(toks, lex, req)
                if vehicle:
                    f.extra["vehicle_number"] = vehicle
                    f.evidence = True
                if f.evidence or customer:
                    return _blank(
                        "correction",
                        customer=customer,
                        item=f.item,
                        quantity=tidy(f.quantity) if f.quantity is not None else None,
                        unit=f.unit or _implied_unit(f.item, lex),
                        amount=f.amount,
                        paid=bool(f.paid),
                        date=f.date,
                        due_date=f.due_date,
                        extra=f.extra,
                    )
            if lead_no and not rest:
                return _blank("no")

    # "hmm okay then" with nothing asked is thinking aloud, not an answer.
    musing = not isinstance(awaiting, YesNoAwaiting) and _has(toks, "kw:filler")
    only_yes = bool(content) and all("kw:yes" in t.cats for t in content) and not musing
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
        name = awaiting.field
        if vehicle and name == "vehicle_number":
            return _blank("entry", extra={name: vehicle})
        if not any(t.num is not None for t in toks) and not vehicle:
            # A worded answer ("oil change and brake shoe") is kept as said.
            words = [t for t in _TOKEN.findall(req.text) if t != "₹"]
            while words and "stop" in lex.lookup(words[0])[2]:
                words.pop(0)
            while words and "stop" in lex.lookup(words[-1])[2]:
                words.pop()
            if words and name not in _pref_all(toks, "field:"):
                return _blank("entry", extra={name: " ".join(words)})
        f = _extract_fields(toks, lex, req)
        extra = dict(f.extra)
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

    # "Vijay rendu tea baaki" is a credit sale; "baaki" alone asks who owes.
    sale = any(_is_item(t, lex, ctx.items) for t in content) and any(
        t.num is not None for t in content
    )
    is_question = (
        req.screen == "ask"
        or "?" in req.text
        or _has(toks, "kw:q")
        or (_has(toks, "kw:unpaid") and not sale)
    )
    if is_question:
        return _question(toks, lex, req, customer, vehicle)

    door = None if customer else _door_customer(toks)
    f = _extract_fields(toks, lex, req)
    if vehicle:
        f.extra["vehicle_number"] = vehicle
        f.evidence = True

    spoken_item = f.item is not None and not _has(toks, "kw:advance")  # "blouse advance paid"
    # "Ganesh 50 rupai GPay": a pay method with money and nothing bought is a payment.
    method_only = any("kw:cash" in t.cats for t in toks) and (
        f.amount is not None or f.quantity is not None
    )
    paid_word = _paid_word(toks, lex) or method_only
    is_payment = bool(f.paid) and paid_word and not spoken_item and f.unit is None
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
    quantity, amount = f.quantity, f.amount
    bare_amount = (
        who is not None
        and item is None
        and f.unit is None
        and amount is None
        and quantity is not None
        and not f.extra
        and not _has(toks, "kw:advance")
    )
    # Rupees only from the cheapest item's price up: "Door 12 rendu" (milk 60) is 2 L.
    cheapest = min(ctx.items.values(), default=None)
    if bare_amount and cheapest is not None and (quantity or 0) < cheapest:
        bare_amount = False
    if bare_amount:
        # "Kumar 840": a sum of money, not a count; the web asks paid or credit.
        quantity, amount = None, int(round(quantity or 0))
    elif item is None and len(ctx.items) == 1:
        item = next(iter(ctx.items))
    unit = f.unit or _implied_unit(item, lex)
    if not f.evidence:
        confidence = GUESSED
    return _blank(
        "entry",
        confidence,
        customer=who,
        item=item,
        quantity=tidy(quantity) if quantity is not None else None,
        unit=unit,
        amount=amount,
        paid=bool(f.paid) and not bare_amount,
        date=f.date or ctx.today,
        due_date=f.due_date,
        notes=notes,
        extra=f.extra,
    )


def _implied_unit(item: str | None, lex: Lexicon) -> str | None:
    if item is None:
        return None
    return _IMPLIED_UNIT.get(_pref(lex.lookup(item)[2], "item:") or item)


def _pref_all(toks: list[Tok], prefix: str) -> set[str]:
    return {c[len(prefix) :] for t in toks for c in t.cats if c.startswith(prefix)}


def _paid_word(toks: list[Tok], lex: Lexicon) -> bool:
    """True when a "paid" verb (not just "cash") was spoken."""
    return any("kw:paid" in t.cats for t in toks)
