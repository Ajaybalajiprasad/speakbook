import type { Lang } from "@/api/types";

export const BOOST_NAMES = 3;
export const BOOST_NUMBERS = 2;
const MAX_PHRASES = 150;

const NUMBER_WORDS: Partial<Record<Lang, string[]>> = {
  en: [
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "twenty",
    "thirty",
    "forty",
    "fifty",
    "hundred",
    "thousand",
    "half",
    "rupees",
    "litre",
    "paid",
    "credit",
  ],
  ta: [
    "ஒன்று",
    "இரண்டு",
    "மூன்று",
    "நான்கு",
    "ஐந்து",
    "ஆறு",
    "ஏழு",
    "எட்டு",
    "ஒன்பது",
    "பத்து",
    "நூறு",
    "ஆயிரம்",
    "அரை",
    "ரூபாய்",
    "லிட்டர்",
    "கடன்",
  ],
};

export interface Bias {
  text: string;
  boost: number;
}

export function biasPhrases(
  names: string[],
  items: string[],
  lang: Lang,
): Bias[] {
  const seen = new Set<string>();
  const out: Bias[] = [];
  const add = (text: string, boost: number) => {
    const t = text.trim();
    if (!t || seen.has(t.toLowerCase()) || out.length >= MAX_PHRASES) return;
    seen.add(t.toLowerCase());
    out.push({ text: t, boost });
  };
  for (const n of names) add(n, BOOST_NAMES);
  for (const i of items) add(i, BOOST_NAMES);
  for (const w of NUMBER_WORDS[lang] ?? NUMBER_WORDS.en ?? [])
    add(w, BOOST_NUMBERS);
  return out;
}
