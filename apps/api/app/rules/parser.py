import datetime as dt
import re
from dataclasses import dataclass, field

from app.rules.lexicon import Lexicon, for_language
from app.rules.lexicon.en import NUMBERS as EN_NUMBERS
from app.rules.normalize import is_tamil, key
from app.rules.numbers import combine, parse_digits, tidy
from app.understand.schemas import (
    Business,
    ChoiceAwaiting,
    FieldAwaiting,
    Filter,
    Item,
    NumberAwaiting,
    ParsedResult,
    UnderstandRequest,
    YesNoAwaiting,
    is_id_field,
)

CLEAR = 0.9
GUESSED = 0.5

_STATES = (
    "AN AP AR AS BR CG CH DD DL DN GA GJ HP HR JH JK KA KL LA LD MH ML MN MP MZ NL OD OR PB "
    "PY RJ SK TN TR TS UK UP WB BH"
).split()

_VEHICLE = re.compile(
    r"(?<![A-Za-z0-9])([A-Za-z][\s-]?[A-Za-z])[\s-]*(\d(?:[\s-]?\d)?)[\s-]*"
    r"((?:[A-Za-z][\s-]?){0,3}?)[\s-]*(\d(?:[\s-]?\d){2,3})(?![0-9A-Za-z])"
)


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

_SUFFIXES = (
    "vukita", "ukita", "kita", "vukum", "ukum", "vuku", "uku", "ku", "vuta", "uta", "ota",
    "vum", "um", "vai", "ai", "e",
)  # fmt: skip
PLATE_FIELD = "vehicle_number"
_UNDO_PHRASE = re.compile(
    r"\b(?:take|took)\s+(?:that|it|this|the last one)?\s*out\b|\bscratch that\b"
)

_GENERIC_FIELDS = ("number", "no", "amount", "price", "rate", "quantity", "qty")


def _field_is(text: str, business: Business) -> bool:
    names = {n for i in business.items for n in [*i.fields, *i.field_aliases]}
    words = sorted({*_GENERIC_FIELDS, *(n.replace("_", " ") for n in names)}, key=len, reverse=True)
    alt = "|".join(r"\s+".join(map(re.escape, w.split())) for w in words if w.strip())
    pattern = rf"^\W*(?:the\s+)?(?:{alt})\s+(?:is|was|should be)\b"
    return bool(re.search(pattern, text, re.IGNORECASE))


@dataclass
class Tok:
    raw: str
    key: str
    cats: set[str] = field(default_factory=set)
    num: float | None = None
    digit: bool = False
    used: bool = False
    customer: str | None = None
    day: dt.date | None = None


def _ta_letters(word: str) -> list[str] | None:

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

    k = k.replace("e", "i").replace("o", "u")
    return re.sub(r"(?<=[^aiu\d])[iu](?=[^aiu\d])", "", k)


def _tok_match(tok: Tok, k: str, last: bool) -> bool:
    if tok.num is not None and k.isdigit():
        return str(tidy(tok.num)) == k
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

    names = sorted(((c, _name_keys(c)) for c in customers if c.strip()), key=lambda x: -len(x[1]))
    best: tuple[int, int, str] | None = None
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


def _plural(tk: str, k: str) -> bool:
    return tk == k or (tk.endswith("s") and tk[:-1] == k)


def _vocab(business: Business) -> list[tuple[list[str], str]]:

    out: list[tuple[list[str], str]] = []
    for it in business.items:
        for form in (it.name, *it.aliases):
            out.append((_name_keys(form), f"bitem:{it.name}"))
        for fld in it.fields:
            out.append((_name_keys(fld.replace("_", " ")), f"bfield:{fld}"))
        for alias, fld in it.field_aliases.items():
            out.append((_name_keys(alias), f"bfield:{fld}"))
    return sorted((x for x in out if x[0]), key=lambda x: -len(x[0]))


def _single_match(tok: Tok, k: str) -> bool:
    if tok.used:
        return False
    if tok.digit:
        return tok.key == k
    if _plural(tok.key, k):
        return True
    return is_tamil(tok.raw) and len(k) >= 3 and _loose(k) == _loose(tok.key)


def _mark_business(toks: list[Tok], business: Business) -> list[Tok]:

    vocab = _vocab(business)
    multi = [v for v in vocab if len(v[0]) > 1]
    out: list[Tok] = []
    i = 0
    while i < len(toks):
        for keys, cat in multi:
            part = toks[i : i + len(keys)]
            if len(part) == len(keys) and all(
                not t.used and t.key == k for t, k in zip(part, keys, strict=True)
            ):
                raw = " ".join(t.raw for t in part)
                out.append(Tok(raw, "".join(keys), {cat}))
                i += len(keys)
                break
        else:
            out.append(toks[i])
            i += 1
    item_keys = {
        it.name: {k for form in (it.name, *it.aliases) for k in [key(form.replace(" ", ""))]}
        for it in business.items
    }
    all_fields = {f for it in business.items for f in it.fields}
    for t in out:
        if t.used or any(c.startswith(("bitem:", "bfield:")) for c in t.cats):
            continue
        for keys, cat in vocab:
            if len(keys) == 1 and _single_match(t, keys[0]):
                t.cats.add(cat)
                break

        for c in list(t.cats):
            for prefix in ("item:", "work:"):
                if c.startswith(prefix) and not _pref(t.cats, "bitem:"):
                    word = c[len(prefix) :]
                    k = key(word.replace(" ", ""))
                    hit = next((n for n, ks in item_keys.items() if k in ks), None)
                    t.cats.add(f"bitem:{hit}" if hit else f"uitem:{word}")
            if c.startswith("field:") and not _pref(t.cats, "bfield:"):
                word = c[len("field:") :]
                t.cats.add(f"bfield:{word}")
                if word not in all_fields:
                    t.cats.add("ufield")
        if _pref(t.cats, "bitem:"):
            t.num = None
    return out


_HOMOPHONES = {"to": 2.0, "too": 2.0, "for": 4.0}


def _homophone_numbers(toks: list[Tok]) -> None:

    for i, t in enumerate(toks[:-1]):
        value = _HOMOPHONES.get(t.raw.lower())
        if value is None or t.used:
            continue
        nxt = toks[i + 1]
        before_item = bool(_pref(nxt.cats, "unit:")) or _is_item(nxt)
        if i > 0 and toks[i - 1].num is not None and not toks[i - 1].used:
            if value == 4.0 and _is_item(nxt):
                t.cats = {"amount_marker"}
            continue
        if before_item:
            t.num, t.cats = value, set()


def _mark_units(toks: list[Tok], business: Business) -> None:

    units = {key(it.unit): it.unit for it in business.items if it.unit}
    for t in toks:
        if t.used or t.digit or _pref(t.cats, "unit:") or _pref(t.cats, "bitem:"):
            continue
        u = units.get(t.key) or (units.get(t.key[:-1]) if t.key.endswith("s") else None)
        if u is not None:
            t.cats.add(f"unit:{u}")


def _merge_numbers(toks: list[Tok]) -> list[Tok]:

    out: list[Tok] = []
    run: list[Tok] = []

    def flush() -> None:
        if not run:
            return
        nums = [t.num for t in run if t.num is not None]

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
            continue
        flush()
        out.append(t)
    flush()
    return out


_TENS = (20, 30, 40, 50, 60, 70, 80, 90)
_WITHIN = {"in", "within", "after", "la", "le", "il", "kulla", "ல", "குள்ள", "ல்ல"}
_AGO = {"ago", "back", "before", "munnadi", "munnaadi", "munnaala", "முன்னாடி", "முன்பு"}


def _pref(cats: set[str], prefix: str) -> str | None:
    for c in sorted(cats):
        if c.startswith(prefix):
            return c[len(prefix) :]
    return None


def _has(toks: list[Tok], cat: str) -> bool:
    return any(cat in t.cats for t in toks if not t.used)


def _mark_month_dates(toks: list[Tok], today: dt.date) -> None:

    for i, t in enumerate(toks):
        month = _pref(t.cats, "month:")
        if month is None or t.used:
            continue
        for j in (i + 1, i - 1):
            n = toks[j] if 0 <= j < len(toks) else None
            if n is None or n.used or n.num is None or n.num != int(n.num):
                continue
            try:
                t.day = dt.date(today.year, int(month), int(n.num))
            except ValueError:
                continue
            n.used = True
            break


def _content(toks: list[Tok]) -> list[Tok]:
    return [t for t in toks if not t.used and "stop" not in t.cats]


def _next_weekday(today: dt.date, weekday: int) -> dt.date:
    days = (weekday - today.weekday()) % 7 or 7
    return today + dt.timedelta(days=days)


def _blank(intent: str, confidence: float = CLEAR, **kw: object) -> ParsedResult:
    return ParsedResult.model_validate({"intent": intent, "confidence": confidence, **kw})


def _unclear() -> ParsedResult:
    return _blank("unclear", 0.0)


def _match_item(tok: Tok) -> str | None:

    return _pref(tok.cats, "bitem:")


def _is_item(tok: Tok) -> bool:
    return _match_item(tok) is not None


def _door_customer(toks: list[Tok]) -> str | None:
    for i, t in enumerate(toks[:-1]):
        nxt = toks[i + 1]
        if not t.used and t.key in ("tur", "vitu", "virtu") and nxt.num is not None:
            t.used = nxt.used = True
            return f"Door {tidy(nxt.num)}"
    return None


def _guess_customer(toks: list[Tok]) -> str | None:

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


@dataclass
class Fields:
    quantity: float | None = None
    unit: str | None = None
    amount: int | None = None
    item: str | None = None
    unknown_item: str | None = None
    extra: dict[str, float | int | str] = field(default_factory=dict)
    unknown: list[str] = field(default_factory=list)
    date: dt.date | None = None
    due_date: dt.date | None = None
    paid: bool | None = None
    evidence: bool = False


def _numeric_fields(it: Item | None) -> list[str]:
    return [f for f in it.fields if not is_id_field(f)] if it is not None else []


def _extract_fields(toks: list[Tok], lex: Lexicon, req: UnderstandRequest) -> Fields:
    f = Fields()
    today = req.context.today
    business = req.context.business
    n = len(toks)

    def free_num(i: int) -> Tok | None:
        if 0 <= i < n and toks[i].num is not None and not toks[i].used:
            return toks[i]
        return None

    def add_unknown(term: str) -> None:
        if term not in f.unknown:
            f.unknown.append(term)

    for i, t in enumerate(toks):
        name = _pref(t.cats, "bfield:") if not t.used else None
        if not name:
            continue
        if is_id_field(name):
            values: list[Tok] = []
            for candidate in toks[i + 1 : i + 5]:
                if candidate.used or candidate.cats:
                    break
                if candidate.num is not None and any(v.num is not None for v in values):
                    break
                values.append(candidate)
            if not values and (prev := free_num(i - 1)) is not None:
                values = [prev]
            if values:
                f.extra[name] = "".join(v.raw for v in values).upper()
                for v in values:
                    v.used = True
                t.used, f.evidence = True, True
            continue
        num = free_num(i + 1) or free_num(i - 1)
        if num is not None and num.num is not None:
            f.extra[name] = tidy(num.num)
            num.used = t.used = True
            f.evidence = True
            continue
        words: list[Tok] = []
        for candidate in toks[i + 1 :]:
            barriers = {"kw:paid", "kw:cash", "kw:credit", "amount_marker"}
            structured = any(
                c.startswith(("bfield:", "bitem:", "unit:", "date:", "weekday:"))
                for c in candidate.cats
            )
            if (
                candidate.used
                or candidate.num is not None
                or structured
                or candidate.cats & barriers
            ):
                break
            words.append(candidate)
        if words:
            f.extra[name] = " ".join(v.raw for v in words)
            for v in words:
                v.used = True
            t.used, f.evidence = True, True

    for i, t in enumerate(toks):
        if t.used or "amount_marker" not in t.cats:
            continue
        num = free_num(i - 1) or free_num(i + 1)
        t.used = True
        if num is not None and num.num is not None and f.amount is None:
            f.amount = int(round(num.num))
            num.used = True
            f.evidence = True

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

    unknown_word = None
    for i, t in enumerate(toks):
        if t.used:
            continue
        item = _match_item(t)
        if item is None:
            if unknown_word is None and (u := _pref(t.cats, "uitem:")):
                unknown_word = (t, u)
            continue
        if f.item is None:
            f.item = item
            j = i - 1
            while j >= 0 and not toks[j].used and "stop" in toks[j].cats:
                j -= 1
            prev = free_num(j)
            run = free_num(j - 1) is not None
            if prev is not None and prev.num is not None and not run and f.quantity is None:
                f.quantity = prev.num
                prev.used = True
        t.used = True
        f.evidence = True
    if f.item is None and unknown_word is not None:
        t, word = unknown_word
        t.used = True
        f.unknown_item = word
        f.evidence = True
    for t in toks:
        if not t.used and _pref(t.cats, "uitem:"):
            t.used = True

    if f.item is None and f.unknown_item is None:
        f.unknown_item = _unknown_item_words(toks)

    if f.item is not None and any(t.customer is not None for t in toks):
        for i, t in enumerate(toks[:-1]):
            if t.used or t.cats or t.num is not None:
                continue
            num = free_num(i + 1)
            price = business.item(f.item).price  # type: ignore[union-attr]
            if num is not None and num.num is not None and (price is None or num.num < price):
                name = t.raw.lower()
                f.extra[name] = tidy(num.num)
                add_unknown(name)
                t.used = num.used = True
                f.evidence = True

    for t in toks:
        if t.used:
            continue
        wd = _pref(t.cats, "weekday:")
        if t.day is not None:
            if t.day > today:
                f.due_date = t.day
            else:
                f.date = t.day
        elif wd is not None:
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

    for t in toks:
        if t.used:
            continue
        if t.cats & {"kw:cash", "kw:paid"}:
            f.paid, t.used = True, True
        elif "kw:credit" in t.cats:
            f.paid, t.used = False, True
        elif "kw:due" in t.cats:
            t.used = True

    bare = [t for t in toks if not t.used and t.num is not None]
    spoken = business.item(f.item)
    it = spoken or (business.item(business.default_item) if f.item is None else None)
    if f.unknown_item is not None:
        it = None
    price = spoken.price if spoken is not None else None
    defined = it.fields if it is not None else [x for i in business.items for x in i.fields]
    for name in f.extra:
        if name not in defined:
            add_unknown(name)
    fields = _numeric_fields(it)
    if fields:
        if f.amount is None and price is not None:
            rupees = [t for t in bare if t.num is not None and t.num >= price]
            if rupees:
                f.amount = int(round(rupees[-1].num or 0))
                rupees[-1].used = True
                bare.remove(rupees[-1])
        if len(bare) == 1 and f.quantity is None:
            f.quantity = bare[0].num
            bare[0].used = True
            f.evidence = True
            bare = []
        free = [x for x in fields if x not in f.extra]
        for t in bare:
            t.used = True
            f.evidence = True
            if free and t.num is not None:
                f.extra[free.pop(0)] = tidy(t.num)
            else:
                add_unknown(str(tidy(t.num or 0)))
        return f

    if price is not None and f.amount is None and f.quantity is None and f.unit is None:
        if len(bare) == 1 and bare[0].num is not None and bare[0].num >= price:
            f.amount = int(round(bare[0].num))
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


def _choice(toks: list[Tok], lex: Lexicon, options: list[str]) -> ParsedResult | None:
    if [o.lower() for o in options] == ["paid", "credit"]:
        paid = _has(toks, "kw:paid") or _has(toks, "kw:cash")
        credit = _has(toks, "kw:credit")
        if paid != credit:
            return _blank("choice", choice_index=0 if paid else 1)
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

    unpaid = has("kw:unpaid") or has("kw:unpaid_verb") or neg_paid or has("kw:credit")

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
    history_day = False
    day = next((t.day for t in toks if t.day is not None), None)
    if day is not None:
        date_from = date_to = day

    if has("kw:account") and date_from is not None:
        if not (has("kw:unpaid") or has("kw:unpaid_verb") or neg_paid):
            unpaid = False
            if not (has("kw:total") or has("kw:count") or has("kw:latest")):
                history_day = True

    item = next((m for t in content if (m := _match_item(t))), None)

    latest = has("kw:latest")

    repeated_q = any(
        "kw:q" in a.cats and a.key == b.key for a, b in zip(content, content[1:], strict=False)
    )

    history = has("kw:history") or (repeated_q and not unpaid) or history_day
    total = has("kw:total")
    count = has("kw:count") and not total

    extracted = _extract_fields(toks, lex, req)
    extra: dict[str, float | int | str] = dict(extracted.extra)
    customer = customer or _guess_customer(toks)
    if vehicle:
        extra[_plate_field(req.context.business, None)] = vehicle

    who = has("kw:who")
    words = {t.raw.lower() for t in content}
    sale_q = _has(toks, "query:sale") or bool(words & {"sales", "sale", "revenue", "sold"})
    pay_q = (has("kw:paid") and not unpaid) or _has(toks, "query:payment")

    owed_word = has("kw:unpaid") or has("kw:unpaid_verb")
    both = has("kw:paid") and owed_word and not neg_paid
    book = has("kw:account") and not (owed_word or neg_paid or customer or item)
    if (both or book) and not (who or latest or history_day):
        flt = Filter(
            target="entries", kind=None, customer=customer, item=item, extra=extra,
            date_from=date_from, date_to=date_to, unpaid_only=False, sort=None, limit=None,
            answer="summary",
        )  # fmt: skip
        return _blank("question", filter=flt)
    if unpaid and not (latest or history):
        target, sort = "balances", "amount_desc"
        answer = "total" if total or customer else "unpaid_list"
    else:
        target = "entries"
        if who and (pay_q or sale_q) and not (latest or count or customer):
            sort, answer = "amount_desc", "people"
        elif latest:
            sort, answer = "date_desc", "latest"
        elif history:
            sort, answer = "date_desc", "history"
        elif total:
            sort, answer = None, "total"
        else:
            sort, answer = None, "count"

    cue = unpaid or latest or history or total or count or customer or vehicle or item
    cue = cue or date_from is not None or (who and (pay_q or sale_q))
    if not cue:
        return _unclear()
    kind = None
    if target == "entries":
        if sale_q:
            kind = "sale"
        elif pay_q or words & {"payment", "payments", "receipts"}:
            kind = "payment"
    flt = Filter(
        target=target,
        kind=kind,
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


_OPS = {"op:add": "+", "op:sub": "-", "op:mul": "*", "op:div": "/"}


_SYMBOL_OPS = re.compile(r"(?<=[\d\s])\s*([+×xX*÷/−])\s*(?=\d)")
_SYMBOL_WORD = {"+": " plus ", "×": " into ", "x": " into ", "X": " into ", "*": " into ",
                "÷": " divide ", "/": " divide ", "−": " minus ", "-": " minus "}  # fmt: skip


def _num_text(n: float) -> str:
    return str(tidy(n))


def _calc(toks: list[Tok], business: Business, customer: str | None) -> ParsedResult | None:

    if customer is not None:
        return None
    if any(c in t.cats for t in toks for c in _OPS):
        parts: list[str] = []
        for t in toks:
            op = next((_OPS[c] for c in _OPS if c in t.cats), None)
            if t.num is not None:
                if parts and parts[-1] not in "+-*/":
                    return None
                parts.append(_num_text(t.num))
            elif op and parts and parts[-1] not in "+-*/":
                parts.append(op)
        if len(parts) >= 3 and parts[-1] not in "+-*/":
            return _blank("calc", expression="".join(parts))
        return None
    if not _has(toks, "kw:total"):
        return None
    if any(t.day is not None or _pref(t.cats, "date:") for t in toks):
        return None
    nums = [(i, t) for i, t in enumerate(toks) if t.num is not None and not t.used]

    def money(i: int) -> bool:

        after = i + 1 < len(toks) and "amount_marker" in toks[i + 1].cats
        return after or (i > 0 and toks[i - 1].key == "rs")

    paid = [t.num for i, t in nums if t.num is not None and money(i)]
    qty = [t.num for i, t in nums if t.num is not None and not money(i)]
    if len(paid) == 1 and len(qty) == 2 and qty[0]:
        return _blank(
            "calc", expression=f"{_num_text(paid[0])}/{_num_text(qty[0])}*{_num_text(qty[1])}"
        )
    named = next((m for t in toks if (m := _match_item(t))), None)
    unit = any(_pref(t.cats, "unit:") for t in toks)
    if len(nums) == 1 and not paid and (named or unit):
        name = named or business.default_item
        item = next((i for i in business.items if name and i.name.lower() == name.lower()), None)
        if item is not None and item.price is not None:
            return _blank("calc", expression=f"{_num_text(qty[0])}*{item.price}")
    return None


def parse(req: UnderstandRequest) -> ParsedResult:
    lex = for_language(req.language)
    ctx = req.context
    vehicle, text = _extract_vehicle(req.text)
    text = _SYMBOL_OPS.sub(lambda m: _SYMBOL_WORD[m.group(1)], text)
    toks = _tokenize(text, lex)
    customer = _mark_customers(toks, ctx.customers)
    toks = _mark_business(toks, ctx.business)
    _mark_units(toks, ctx.business)
    _homophone_numbers(toks)
    toks = _merge_numbers(toks)
    _mark_month_dates(toks, ctx.today)

    if _has(toks, "kw:cash"):
        for t in toks:
            if "kw:did" in t.cats:
                t.cats = t.cats | {"kw:paid"}
    content = _content(toks)
    awaiting = req.awaiting

    if not content and customer is None and vehicle is None:
        return _unclear()

    if awaiting is None and vehicle is None and (sum_ := _calc(toks, ctx.business, customer)):
        return sum_

    new_entry = any(t.num is not None and not t.used for t in toks) and (
        customer is not None or _has(toks, "kw:paid") or any(_is_item(t) for t in toks)
    )
    if isinstance(awaiting, ChoiceAwaiting) and not new_entry:
        picked = _choice(toks, lex, awaiting.options)
        if picked is not None:
            return picked

    undo = _has(toks, "kw:undo") or bool(_UNDO_PHRASE.search(req.text))
    if undo and isinstance(awaiting, YesNoAwaiting):
        if all(t.cats & {"kw:undo", "kw:no"} for t in content):
            return _blank("no")
    if undo:
        return _blank("undo")

    if _has(toks, "kw:bill"):
        who = customer or _door_customer(toks)
        loose = {"kw:bill", "kw:send", "kw:q", "kw:all"}
        if all(t.used or t.cats & loose for t in _content(toks)):
            return _blank("bills", customer=who)

    lead = 0
    while lead < len(content) and content[lead].cats & {"kw:no", "kw:corr"}:
        lead += 1
    lead_no = lead > 0 and "kw:no" in content[0].cats
    asking = req.screen == "ask" or "?" in req.text or _has(toks, "kw:q") or _has(toks, "kw:who")
    corr = (
        [t for t in content if "kw:corr" in t.cats]
        if (not asking and not isinstance(awaiting, FieldAwaiting))
        else []
    )
    restate = not asking and customer is None and _field_is(req.text, ctx.business)
    if lead_no or corr or restate:
        fresh = (
            not lead_no and customer is not None and any(_is_item(t) for t in content if not t.used)
        )
        if not fresh:
            signal = content[:lead] + corr
            for t in signal:
                t.used = True
            rest = [t for t in content if not t.used]

            items_said = [t for t in rest if _is_item(t)]
            if lead_no and len(items_said) > 1 and items_said[0] is rest[0]:
                rest[0].used = True
            if rest or customer or vehicle:
                f = _extract_fields(toks, lex, req)
                if vehicle:
                    f.extra[_plate_field(ctx.business, f.item)] = vehicle
                    f.evidence = True
                if f.evidence or customer:
                    item = f.item or f.unknown_item
                    unknown = _unknown_terms(f)
                    who = customer or _guess_customer(toks)
                    return _blank(
                        "correction",
                        CLEAR if not unknown and who == customer else GUESSED,
                        customer=who,
                        item=item,
                        quantity=tidy(f.quantity) if f.quantity is not None else None,
                        unit=f.unit or _item_unit(ctx.business, f.item),
                        amount=f.amount,
                        paid=bool(f.paid),
                        date=f.date,
                        due_date=f.due_date,
                        extra=f.extra,
                        unknown_terms=unknown,
                    )
            if lead_no and not rest:
                return _blank("no")

    musing = not isinstance(awaiting, YesNoAwaiting) and _has(toks, "kw:filler")
    only_yes = bool(content) and all("kw:yes" in t.cats for t in content) and not musing
    if only_yes or (isinstance(awaiting, YesNoAwaiting) and _has(toks, "kw:yes")):
        return _blank("yes")
    if isinstance(awaiting, YesNoAwaiting) and _has(toks, "kw:no"):
        return _blank("no")

    blocking = customer is not None or _has(toks, "kw:paid")
    if isinstance(awaiting, NumberAwaiting) and not blocking:
        nums = [t for t in toks if t.num is not None and not t.used]
        structured = any(
            _is_item(t)
            or _pref(t.cats, "unit:")
            or _pref(t.cats, "bfield:")
            or "amount_marker" in t.cats
            for t in toks
        )
        if len(nums) == 1 and nums[0].num is not None and not structured:
            return _blank("entry", quantity=tidy(nums[0].num))

    if isinstance(awaiting, FieldAwaiting) and not blocking:
        name = awaiting.field
        if vehicle and is_id_field(name):
            return _blank("entry", extra={name: vehicle})
        if is_id_field(name):
            values = [t.raw for t in toks if not t.used and not t.cats]
            if values:
                return _blank("entry", extra={name: "".join(values).upper()})
        nums = [t for t in toks if not t.used and t.num is not None]
        named = any(_pref(t.cats, "bfield:") for t in toks)
        if nums and not named and not any(_is_item(t) or _pref(t.cats, "unit:") for t in toks):
            unknown = [str(tidy(t.num or 0)) for t in nums[1:]]
            return _blank(
                "entry",
                GUESSED if unknown else CLEAR,
                extra={name: tidy(nums[0].num or 0)},
                unknown_terms=unknown,
            )
        if not any(t.num is not None for t in toks) and not vehicle:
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

    sale = any(_is_item(t) for t in content) and any(t.num is not None for t in content)
    query_cue = any(_has(toks, c) for c in ("kw:latest", "kw:history")) or (
        any(_has(toks, c) for c in ("kw:total", "kw:count"))
        and not any(t.num is not None and not t.used for t in toks)
    )

    loose_num = any(t.num is not None for t in content)
    book = _has(toks, "kw:account") and customer is None and not sale and not loose_num
    is_question = (
        query_cue
        or req.screen == "ask"
        or "?" in req.text
        or _has(toks, "kw:q")
        or _has(toks, "kw:who")
        or (_has(toks, "kw:unpaid") and not sale)
        or book
    )
    if is_question:
        return _question(toks, lex, req, customer, vehicle)

    door = None if customer else _door_customer(toks)
    f = _extract_fields(toks, lex, req)
    if vehicle:
        f.extra[_plate_field(ctx.business, f.item)] = vehicle
        f.evidence = True

    spoken_item = (f.item or f.unknown_item) is not None and not _has(toks, "kw:advance")

    method_only = any("kw:cash" in t.cats for t in toks) and (
        f.amount is not None or f.quantity is not None
    )
    paid_word = _paid_word(toks, lex) or method_only
    is_payment = bool(f.paid) and paid_word and not spoken_item and f.unit is None
    guessed = None
    if customer is None and door is None and (f.evidence or is_payment):
        guessed = _guess_customer(toks)
    who = customer or door or guessed
    if not is_payment and f.item is None and f.unknown_item is None:
        f.unknown_item = _unknown_item_words(toks)
    unknown = _unknown_terms(f)
    left = _leftover(toks)
    notes = " ".join(t.raw for t in left) or None
    confidence = CLEAR if (guessed is None and notes is None and not unknown) else GUESSED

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

    said = f.item or f.unknown_item or f.quantity is not None or f.amount is not None or f.extra
    if who is None and not said:
        return _unclear()

    item = f.item or f.unknown_item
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

    cheapest = min(ctx.business.prices, default=None)
    if bare_amount and cheapest is not None and (quantity or 0) < cheapest:
        bare_amount = False
    if bare_amount:
        quantity, amount = None, int(round(quantity or 0))
    elif item is None and ctx.business.default_item is not None:
        item = ctx.business.item(ctx.business.default_item).name  # type: ignore[union-attr]
    unit = f.unit or _item_unit(ctx.business, item)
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
        unknown_terms=unknown,
    )


def _item_unit(business: Business, item: str | None) -> str | None:
    it = business.item(item)
    return it.unit if it is not None else None


def _plate_field(business: Business, item: str | None) -> str:

    it = business.item(item)
    for fields in ([it.fields] if it else []) + [i.fields for i in business.items]:
        for f in fields:
            if is_id_field(f):
                return f
    return PLATE_FIELD


def _unknown_terms(f: Fields) -> list[str]:
    return ([f.unknown_item] if f.unknown_item else []) + f.unknown


def _unknown_item_words(toks: list[Tok]) -> str | None:

    for i, t in enumerate(toks):
        if t.used or t.cats or t.num is not None:
            continue
        run = [t]
        for nxt in toks[i + 1 : i + 3]:
            if nxt.used or nxt.cats or nxt.num is not None:
                break
            run.append(nxt)
        prev = toks[i - 1] if i > 0 else None
        after_quantity = (
            prev is not None
            and prev.customer is None
            and (prev.num is not None or bool(_pref(prev.cats, "unit:")))
        )
        following = toks[i + len(run) : i + len(run) + 2]
        customer_before = i - 1
        while customer_before >= 0 and "stop" in toks[customer_before].cats:
            customer_before -= 1
        before_quantity = (
            customer_before >= 0
            and (
                toks[customer_before].customer is not None
                or (not toks[customer_before].cats and toks[customer_before].num is None)
            )
            and len(following) == 2
            and following[0].num is not None
            and bool(_pref(following[1].cats, "unit:"))
        )
        if not (after_quantity or before_quantity):
            continue
        for r in run:
            r.used = True
        return " ".join(r.raw for r in run).lower()
    return None


def _pref_all(toks: list[Tok], prefix: str) -> set[str]:
    return {c[len(prefix) :] for t in toks for c in t.cats if c.startswith(prefix)}


def _paid_word(toks: list[Tok], lex: Lexicon) -> bool:

    return any("kw:paid" in t.cats for t in toks)
