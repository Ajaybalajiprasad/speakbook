"""Token normalisation shared by lexicons, customer names and item names.

Every word goes through `key()`: Tamil script is transliterated to Latin, then Latin spelling
variants are folded (th/t, d/t, oo/u, doubled letters...). Two spellings of the same spoken word
("rendu", "ரெண்டு"; "Door", "டோர்") end up with the same key. Other Indic scripts are kept as
they are, so their lexicons list native words directly.
"""

import re
import unicodedata

_TA_VOWELS = {
    "அ": "a", "ஆ": "aa", "இ": "i", "ஈ": "ii", "உ": "u", "ஊ": "uu",
    "எ": "e", "ஏ": "ee", "ஐ": "ai", "ஒ": "o", "ஓ": "oo", "ஔ": "au",
}  # fmt: skip
_TA_CONSONANTS = {
    "க": "k", "ங": "ng", "ச": "s", "ஞ": "nj", "ட": "d", "ண": "n", "த": "th", "ந": "n",
    "ப": "p", "ம": "m", "ய": "y", "ர": "r", "ல": "l", "வ": "v", "ழ": "zh", "ள": "l",
    "ற": "r", "ன": "n", "ஜ": "j", "ஷ": "sh", "ஸ": "s", "ஹ": "h",
}  # fmt: skip
_TA_SIGNS = {
    "ா": "aa", "ி": "i", "ீ": "ii", "ு": "u", "ூ": "uu", "ெ": "e", "ே": "ee",
    "ை": "ai", "ொ": "o", "ோ": "oo", "ௌ": "au",
}  # fmt: skip
_VIRAMA = "்"
_AYTHAM = "ஃ"


def is_tamil(text: str) -> bool:
    return any("஀" <= ch <= "௿" for ch in text)


def transliterate_tamil(word: str) -> str:
    word = word.replace("ற்ற", "ட்ட")  # spoken "tr": nootri, kaatru
    word = word.replace("ட்ச", "க்ஷ")  # loan "ksh": லட்சுமி = Lakshmi
    out: list[str] = []
    chars = list(word)
    i = 0
    while i < len(chars):
        ch = chars[i]
        nxt = chars[i + 1] if i + 1 < len(chars) else ""
        if ch in _TA_CONSONANTS:
            out.append(_TA_CONSONANTS[ch])
            if nxt == _VIRAMA:
                i += 2
                continue
            if nxt in _TA_SIGNS:
                out.append(_TA_SIGNS[nxt])
                i += 2
                continue
            out.append("a")
        elif ch in _TA_VOWELS:
            out.append(_TA_VOWELS[ch])
        elif ch == _AYTHAM:
            out.append("f")
        elif ch.isascii() or unicodedata.category(ch).startswith("N"):
            out.append(ch)
        i += 1
    return "".join(out)


_FOLDS = [
    ("sh", "s"), ("ch", "s"), ("zh", "l"), ("th", "t"), ("dh", "t"), ("ph", "p"),
    ("bh", "p"), ("kh", "k"), ("gh", "k"), ("w", "v"), ("ee", "i"), ("ii", "i"),
    ("oo", "u"), ("uu", "u"), ("aa", "a"), ("ou", "u"), ("y", "i"),
    ("d", "t"), ("g", "k"), ("b", "p"), ("j", "s"), ("c", "k"), ("q", "k"), ("z", "s"),
    ("x", "ks"),
]  # fmt: skip


def _fold_latin(word: str) -> str:
    for a, b in _FOLDS:
        word = word.replace(a, b)
    return re.sub(r"(.)\1+", r"\1", word)


def key(word: str) -> str:
    """Phonetic key of one token."""
    w = unicodedata.normalize("NFC", word.strip().lower())
    if is_tamil(w):
        w = transliterate_tamil(w)
    if w.isascii():
        return _fold_latin(re.sub(r"[^a-z0-9.]", "", w))
    return w


def latin(word: str) -> str:
    """Readable Latin form (only Tamil is converted); used for name comparison."""
    return transliterate_tamil(word) if is_tamil(word) else word
