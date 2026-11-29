import type { Lang } from "@/api/types";

type Row = Record<Lang, string>;
const row = (
  ta: string,
  te: string,
  kn: string,
  ml: string,
  bn: string,
  mr: string,
  gu: string,
  en: string,
): Row => ({ ta, te, kn, ml, bn, mr, gu, en });

const ITEMS: Record<string, Row> = {
  milk: row("பால்", "పాలు", "ಹಾಲು", "പാൽ", "দুধ", "दूध", "દૂધ", "milk"),
  tea: row("தேநீர்", "టీ", "ಚಹಾ", "ചായ", "চা", "चहा", "ચા", "tea"),
  coffee: row("காபி", "కాఫీ", "ಕಾಫಿ", "കാപ്പി", "কফি", "कॉफी", "કોફી", "coffee"),
  vada: row("வடை", "వడ", "ವಡೆ", "വട", "বড়া", "वडा", "વડા", "vada"),
  blouse: row(
    "ரவிக்கை",
    "రవిక",
    "ರವಿಕೆ",
    "ബ്ലൗസ്",
    "ব্লাউজ",
    "ब्लाउज",
    "બ્લાઉઝ",
    "blouse",
  ),
  chudidar: row(
    "சுடிதார்",
    "చుడీదార్",
    "ಚೂಡಿದಾರ್",
    "ചുരിദാർ",
    "চুড়িদার",
    "चुडीदार",
    "ચૂડીદાર",
    "chudidar",
  ),
  pant: row("பேன்ட்", "ప్యాంట్", "ಪ್ಯಾಂಟ್", "പാന്റ്", "প্যান্ট", "पँट", "પેન્ટ", "pant"),
  service: row(
    "சர்வீஸ்",
    "సర్వీస్",
    "ಸರ್ವಿಸ್",
    "സർവീസ്",
    "সার্ভিস",
    "सर्व्हिस",
    "સર્વિસ",
    "service",
  ),
  puncture: row(
    "பஞ்சர்",
    "పంక్చర్",
    "ಪಂಕ್ಚರ್",
    "പഞ്ചർ",
    "পাংচার",
    "पंक्चर",
    "પંક્ચર",
    "puncture",
  ),
  "oil change": row(
    "எண்ணெய் மாற்றம்",
    "ఆయిల్ మార్పు",
    "ಆಯಿಲ್ ಬದಲಾವಣೆ",
    "ഓയിൽ മാറ്റം",
    "তেল বদল",
    "ऑइल बदल",
    "ઓઇલ બદલવું",
    "oil change",
  ),
};

export function itemName(lang: Lang, item: string): string {
  return ITEMS[item.trim().toLowerCase()]?.[lang] ?? item;
}

export const CHANGED: Row = row(
  "மாற்றப்பட்டது",
  "మార్చబడింది",
  "ಬದಲಾಯಿಸಲಾಗಿದೆ",
  "മാറ്റി",
  "বদলানো হয়েছে",
  "बदलले",
  "બદલાયું",
  "Changed",
);

export const SEND_BILLS: Row = row(
  "பில்களை அனுப்பு",
  "బిల్లులు పంపు",
  "ಬಿಲ್‌ಗಳನ್ನು ಕಳುಹಿಸಿ",
  "ബില്ലുകൾ അയയ്ക്കൂ",
  "বিল পাঠান",
  "बिले पाठवा",
  "બિલ મોકલો",
  "Send bills",
);
