"""Lexicon index: normalised key -> number value and categories, per request language.

English and Tamil are always loaded (speech is often mixed); the request language is added
first so its words win on a clash.
"""

import unicodedata
from functools import lru_cache

from app.rules.lexicon import en, ta
from app.rules.lexicon.others import LEXICONS
from app.rules.normalize import key

_ALL: dict[str, tuple[dict[str, float], dict[str, list[str]]]] = {
    "en": (en.NUMBERS, en.WORDS),
    "ta": (ta.NUMBERS, ta.WORDS),
    **LEXICONS,
}


_SUFFIXES = ("ukum", "kum", "ukku", "uku", "ku", "um", "ula", "la", "le", "ile", "il")

# Tamil verbs take many person/tense endings ("கொடுத்துட்டாரு", "கட்டிட்டாங்க"); a past-tense
# stem with any ending names the act. Negatives ("கொடுக்கல") use other stems and stay unmatched.
_TA_STEMS = (
    # Negative verbs ("கட்டாதவங்க" = those who did not pay) first: they share no stem with "paid".
    (("கட்டாத", "கொடுக்காத", "குடுக்காத", "தராத", "செலுத்தாத"), "kw:unpaid"),
    (("கொடுத்", "குடுத்", "கட்டின", "கட்டிட்", "கட்டுன", "செலுத்தின"), "kw:paid"),
    (("வித்த", "வித்து", "விற்ற", "வாங்கின", "வாங்கிட்", "வாங்குன", "சம்பாதி"), "query:sale"),
)


def _exact(word: str) -> str:
    return unicodedata.normalize("NFC", word.strip().lower())


class Lexicon:
    def __init__(self, languages: list[str]) -> None:
        self.numbers: dict[str, float] = {}
        self.categories: dict[str, set[str]] = {}
        # Exact spellings win over folded keys ("then" is a stopword, not "ten").
        self.exact_numbers: dict[str, float] = {}
        self.exact_categories: dict[str, set[str]] = {}
        for lang in languages:
            numbers, words = _ALL[lang]
            # English comes out of the recognizer in standard spelling, so its words match
            # exactly; folding them would turn names into keywords ("Mani" -> "many").
            folded = lang != "en"
            for word, value in numbers.items():
                if folded:
                    self.numbers.setdefault(key(word), value)
                self.exact_numbers.setdefault(_exact(word), value)
            for category, entries in words.items():
                for word in entries:
                    if folded:
                        self.categories.setdefault(key(word), set()).add(category)
                    self.exact_categories.setdefault(_exact(word), set()).add(category)
        # A number word is a number, never also a stopword or name.
        for k in self.numbers:
            self.categories.pop(k, None)
        for k in self.exact_numbers:
            self.exact_categories.pop(k, None)

    def lookup(self, raw: str) -> tuple[str, float | None, set[str]]:
        """(key, number value, categories) for one spoken token."""
        k = key(raw)
        lw = _exact(raw)
        if lw in self.exact_categories:
            return k, None, set(self.exact_categories[lw])
        if lw in self.exact_numbers:
            return k, self.exact_numbers[lw], set()
        if k in self.numbers:
            return k, self.numbers[k], set()
        if k in self.categories:
            return k, None, set(self.categories[k])
        # Tamil case endings on a keyword: "பில்லும்" (bill-also), "billukku".
        for suffix in _SUFFIXES:
            stem = k[: -len(suffix)]
            if k.endswith(suffix) and len(stem) >= 3 and stem in self.categories:
                return stem, None, set(self.categories[stem])
        for stems, category in _TA_STEMS:
            if lw.startswith(stems):
                return k, None, {category}
        return k, None, set()


@lru_cache(maxsize=8)
def for_language(language: str) -> Lexicon:
    order = [language] + [x for x in ("en", "ta") if x != language]
    return Lexicon(order)
