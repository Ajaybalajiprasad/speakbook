import type { SeedVendor } from "./types";

// Brief step 3: the tailor's own measurement order per item; "Selvi blouse
// 51 52 55" fills length, chest, waist in that order. Selvi has three past
// chest and waist values (36, 30) so "waist 13" is flagged as unusual.
const selvi = { chest: 36, waist: 30 };

// Spoken words (romanised Tamil and script) for each measurement.
const measureAliases = {
  neelam: "length",
  நீளம்: "length",
  maarbu: "chest",
  மார்பு: "chest",
  idupu: "waist",
  idup: "waist",
  இடுப்பு: "waist",
  tholpattai: "shoulder",
  thol: "shoulder",
  தோள்: "shoulder",
  kai: "sleeve",
  கை: "sleeve",
  hip: "hip",
};

export const tailor: SeedVendor = {
  vendor: {
    name: "Sri Tailors",
    trade: "tailor",
    default_item: null,
    items: [
      {
        name: "blouse",
        aliases: ["ravikkai", "ரவிக்கை"],
        price: 400,
        unit: null,
        fields: ["length", "chest", "waist", "shoulder", "sleeve"],
        required_fields: ["chest", "waist", "shoulder"],
        field_aliases: measureAliases,
      },
      {
        name: "chudidar",
        aliases: ["churidar", "சுடிதார்"],
        price: 600,
        unit: null,
        fields: ["length", "chest", "waist", "hip", "sleeve"],
        field_aliases: measureAliases,
      },
      {
        name: "pant",
        aliases: ["pants", "பேண்ட்"],
        price: 350,
        unit: null,
        fields: ["waist", "length", "hip"],
        field_aliases: measureAliases,
      },
    ],
    // Field ranges differ by item (a blouse length is not a pant length), so
    // measurements are checked only against the customer's own past values.
    bounds: { quantity: [1, 10] },
  },
  customers: [
    { key: "selvi", name: "Selvi", language: "ta", phone: "919840000201" },
    { key: "meena", name: "Meena", language: "ta" },
    { key: "lakshmi", name: "Lakshmi", language: "en", phone: "919840000203" },
    { key: "priya", name: "Priya", language: "en" },
    { key: "ramesh", name: "Ramesh", language: "ta" },
  ],
  entries: [
    {
      customer: "selvi",
      day: 13,
      item: "blouse",
      paid: true,
      due: 9,
      extra: { ...selvi, shoulder: 14 },
    },
    {
      customer: "selvi",
      day: 8,
      item: "blouse",
      due: 4,
      extra: { ...selvi, shoulder: 14 },
    },
    {
      customer: "selvi",
      day: 3,
      item: "chudidar",
      due: -2,
      extra: { ...selvi, hip: 38 },
    },
    {
      customer: "meena",
      day: 12,
      item: "blouse",
      paid: true,
      due: 8,
      extra: { chest: 34, waist: 28, shoulder: 13.5 },
    },
    {
      customer: "lakshmi",
      day: 10,
      item: "chudidar",
      due: 5,
      extra: { chest: 38, waist: 32, hip: 40 },
    },
    { customer: "lakshmi", day: 2, kind: "payment", amount: 300 },
    {
      customer: "priya",
      day: 6,
      item: "blouse",
      due: -3,
      extra: { chest: 32, waist: 26, shoulder: 13 },
    },
    {
      customer: "ramesh",
      day: 9,
      item: "pant",
      paid: true,
      due: 5,
      extra: { waist: 34, length: 40 },
    },
    {
      customer: "ramesh",
      day: 1,
      item: "pant",
      due: -4,
      extra: { waist: 34, length: 40 },
    },
  ],
};
