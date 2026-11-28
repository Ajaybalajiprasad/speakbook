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

/**
 * Labels added in the polish round. Kept in one table (language per column)
 * so a new label is one row; each reads native first, English under it.
 */
export const MORE = {
  noisy: row(
    "சத்தம் அதிகம், அருகில் வந்து பேசுங்கள்",
    "శబ్దం ఎక్కువ, దగ్గరగా వచ్చి మాట్లాడండి",
    "ಗದ್ದಲ ಹೆಚ್ಚು, ಹತ್ತಿರ ಬಂದು ಮಾತನಾಡಿ",
    "ശബ്ദം കൂടുതലാണ്, അടുത്തു വന്ന് സംസാരിക്കൂ",
    "আওয়াজ বেশি, কাছে এসে বলুন",
    "आवाज खूप आहे, जवळ येऊन बोला",
    "અવાજ વધારે છે, નજીક આવીને બોલો",
    "Too noisy, come closer",
  ),
  heard: row(
    "கேட்டது",
    "విన్నది",
    "ಕೇಳಿದ್ದು",
    "കേട്ടത്",
    "শুনেছি",
    "ऐकले",
    "સાંભળ્યું",
    "Heard",
  ),
  gave: row(
    "கொடுத்தது",
    "ఇచ్చారు",
    "ಕೊಟ್ಟದ್ದು",
    "കൊടുത്തു",
    "দিয়েছি",
    "दिले",
    "આપ્યું",
    "Gave",
  ),
  got: row(
    "வந்தது",
    "వచ్చింది",
    "ಬಂದದ್ದು",
    "കിട്ടി",
    "পেয়েছি",
    "मिळाले",
    "મળ્યું",
    "Got",
  ),
  owesYou: row(
    "தர வேண்டும்",
    "ఇవ్వాలి",
    "ಕೊಡಬೇಕು",
    "തരാനുണ്ട്",
    "দেবে",
    "देणे आहे",
    "આપવાના છે",
    "owes you",
  ),
  youOwe: row(
    "நீங்கள் தர வேண்டும்",
    "మీరు ఇవ్వాలి",
    "ನೀವು ಕೊಡಬೇಕು",
    "നിങ്ങൾ തരണം",
    "আপনি দেবেন",
    "तुम्ही द्यायचे",
    "તમારે આપવાના",
    "you owe",
  ),
  allClear: row(
    "கணக்கு சரி",
    "లెక్క సరి",
    "ಲೆಕ್ಕ ಸರಿ",
    "കണക്ക് തീർന്നു",
    "হিসাব মিটেছে",
    "हिशोब पूर्ण",
    "હિસાબ પૂરો",
    "All clear",
  ),
  billAction: row("பில்", "బిల్లు", "ಬಿಲ್", "ബിൽ", "বিল", "बिल", "બિલ", "Bill"),
  call: row("அழை", "కాల్", "ಕರೆ", "വിളിക്കൂ", "ফোন", "फोन", "ફોન", "Call"),
  remind: row(
    "நினைவூட்டு",
    "గుర్తుచేయి",
    "ನೆನಪಿಸಿ",
    "ഓർമ്മിപ്പിക്കൂ",
    "মনে করান",
    "आठवण द्या",
    "યાદ અપાવો",
    "Remind",
  ),
  showLines: row(
    "விவரம் பார்",
    "వివరాలు చూడండి",
    "ವಿವರ ನೋಡಿ",
    "വിവരം കാണുക",
    "বিস্তারিত দেখুন",
    "तपशील पहा",
    "વિગત જુઓ",
    "Show lines",
  ),
  hideLines: row(
    "மூடு",
    "మూసివేయి",
    "ಮುಚ್ಚಿ",
    "അടയ്ക്കൂ",
    "বন্ধ করুন",
    "बंद करा",
    "બંધ કરો",
    "Hide",
  ),
  sent: row(
    "அனுப்பியது",
    "పంపారు",
    "ಕಳುಹಿಸಲಾಗಿದೆ",
    "അയച്ചു",
    "পাঠানো হয়েছে",
    "पाठवले",
    "મોકલ્યું",
    "Sent",
  ),
  beeps: row(
    "பீப் ஒலி",
    "బీప్ శబ్దాలు",
    "ಬೀಪ್ ಶಬ್ದ",
    "ബീപ്പ് ശബ്ദം",
    "বিপ শব্দ",
    "बीप आवाज",
    "બીપ અવાજ",
    "Beeps",
  ),
  on: row("ஆன்", "ఆన్", "ಆನ್", "ഓൺ", "চালু", "चालू", "ચાલુ", "On"),
  off: row("ஆஃப்", "ఆఫ్", "ಆಫ್", "ഓഫ്", "বন্ধ", "बंद", "બંધ", "Off"),
  tryAsking: row(
    "இப்படிக் கேளுங்கள்",
    "ఇలా అడగండి",
    "ಹೀಗೆ ಕೇಳಿ",
    "ഇങ്ങനെ ചോദിക്കൂ",
    "এভাবে জিজ্ঞাসা করুন",
    "असे विचारा",
    "આમ પૂછો",
    "Try asking",
  ),
  addPhone: row(
    "எண் சேர்",
    "నంబర్ జోడించు",
    "ನಂಬರ್ ಸೇರಿಸಿ",
    "നമ്പർ ചേർക്കൂ",
    "নম্বর যোগ করুন",
    "नंबर जोडा",
    "નંબર ઉમેરો",
    "Add phone",
  ),
  phoneNumber: row(
    "தொலைபேசி எண்",
    "ఫోన్ నంబర్",
    "ಫೋನ್ ನಂಬರ್",
    "ഫോൺ നമ്പർ",
    "ফোন নম্বর",
    "फोन नंबर",
    "ફોન નંબર",
    "Phone number",
  ),
  savePhone: row(
    "சேமி",
    "సేవ్ చేయి",
    "ಉಳಿಸಿ",
    "സേവ് ചെയ്യൂ",
    "সংরক্ষণ",
    "जतन करा",
    "સાચવો",
    "Save",
  ),
  ok: row("சரி", "సరే", "ಸರಿ", "ശരി", "ঠিক আছে", "ठीक", "બરાબર", "OK"),
  noSalesToday: row(
    "இன்று விற்பனை இல்லை",
    "ఈ రోజు అమ్మకాలు లేవు",
    "ಇಂದು ಮಾರಾಟ ಇಲ್ಲ",
    "ഇന്ന് വിൽപ്പന ഇല്ല",
    "আজ বিক্রি নেই",
    "आज विक्री नाही",
    "આજે વેચાણ નથી",
    "No sales today",
  ),
} satisfies Record<string, Row>;

export type MoreKey = keyof typeof MORE;

/** The reminder text sent from a customer's page: shop, name, balance. */
export const REMIND_TEXT: Record<
  Lang,
  (shop: string, name: string, amount: string) => string
> = {
  ta: (s, n, a) => `${s}: ${n}, உங்கள் பாக்கி ${a}. தயவுசெய்து செலுத்தவும். நன்றி.`,
  te: (s, n, a) => `${s}: ${n}, మీ బాకీ ${a}. దయచేసి చెల్లించండి. ధన్యవాదాలు.`,
  kn: (s, n, a) => `${s}: ${n}, ನಿಮ್ಮ ಬಾಕಿ ${a}. ದಯವಿಟ್ಟು ಪಾವತಿಸಿ. ಧನ್ಯವಾದ.`,
  ml: (s, n, a) => `${s}: ${n}, നിങ്ങളുടെ ബാക്കി ${a}. ദയവായി അടയ്ക്കുക. നന്ദി.`,
  bn: (s, n, a) => `${s}: ${n}, আপনার বাকি ${a}। অনুগ্রহ করে মিটিয়ে দিন। ধন্যবাদ।`,
  mr: (s, n, a) => `${s}: ${n}, तुमची बाकी ${a}. कृपया भरा. धन्यवाद.`,
  gu: (s, n, a) => `${s}: ${n}, તમારી બાકી ${a}. કૃપા કરીને ચૂકવો. આભાર.`,
  en: (s, n, a) =>
    `${s}: Hi ${n}, your balance is ${a}. Please pay when you can. Thank you.`,
};

/** Extra example questions for the Ask chips (Tamil and English are checked against the parser). */
export const EXAMPLES: Partial<Record<Lang, string[]>> = {
  ta: ["இன்று மொத்தம் எவ்வளவு?"],
  en: ["What is the total pending?"],
};

export const m = (lang: Lang, k: MoreKey) => MORE[k][lang];

/** "Too noisy, come closer" in the given language (for the spoken reply too). */
export const noisyText = (lang: Lang) => MORE.noisy[lang];
