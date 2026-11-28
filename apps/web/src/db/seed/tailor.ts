import type { SeedVendor } from "./types";

// Brief step 3: a blouse needs chest, waist and shoulder. Selvi has three past
// chest and waist values (36, 30) so "waist 13" is flagged as unusual.
const selvi = { chest: 36, waist: 30 };

export const tailor: SeedVendor = {
  vendor: {
    name: "Sri Tailors",
    trade: "tailor",
    prices: { blouse: 400, chudidar: 600, pant: 350 },
    units: { blouse: "pc", chudidar: "pc", pant: "pc" },
    requiredFields: {
      blouse: ["chest", "waist", "shoulder"],
      chudidar: ["chest", "waist", "hip"],
      pant: ["waist", "length"],
    },
    bounds: {
      quantity: [1, 10],
      chest: [26, 50],
      waist: [20, 48],
      shoulder: [11, 18],
      hip: [28, 54],
      length: [30, 46],
    },
    replyStyle: "order",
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
