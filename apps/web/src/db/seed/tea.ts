import type { SeedVendor } from "./types";

// Brief steps 4 and 5: Kumar owes 150 (five credits of two teas), tea is 15.
export const tea: SeedVendor = {
  vendor: {
    name: "Ganga Tea Stall",
    trade: "tea stall",
    default_item: null,
    // No unit: a counted item replies with the amount and balance, not "2 cups".
    items: [
      {
        name: "tea",
        aliases: ["chai", "டீ"],
        price: 15,
        unit: null,
        fields: [],
        field_aliases: {},
      },
      {
        name: "coffee",
        aliases: ["kaapi", "காபி"],
        price: 20,
        unit: null,
        fields: [],
        field_aliases: {},
      },
      {
        name: "vada",
        aliases: ["vadai", "வடை"],
        price: 10,
        unit: null,
        fields: [],
        field_aliases: {},
      },
    ],
    bounds: { quantity: [1, 10] },
  },
  customers: [
    { key: "kumar", name: "Kumar", language: "ta", phone: "919840000101" },
    { key: "ganesh", name: "Ganesh", language: "ta" },
    { key: "raja", name: "Raja", language: "en", phone: "919840000103" },
    { key: "anbu", name: "Anbu", language: "ta" },
    { key: "vijay", name: "Vijay", language: "en" },
  ],
  entries: [
    ...[13, 10, 7, 4, 2].map((day) => ({
      customer: "kumar",
      day,
      item: "tea",
      quantity: 2,
    })),
    ...[14, 12, 11, 9, 6, 5, 3, 1].map((day) => ({
      customer: "ganesh",
      day,
      item: "tea",
      quantity: 1,
      paid: true,
    })),
    { customer: "raja", day: 12, item: "coffee", quantity: 2 },
    { customer: "raja", day: 12, item: "vada", quantity: 2 },
    { customer: "raja", day: 8, item: "coffee", quantity: 1 },
    { customer: "raja", day: 6, kind: "payment", amount: 80 },
    { customer: "anbu", day: 9, item: "tea", quantity: 3, paid: true },
    { customer: "anbu", day: 2, item: "coffee", quantity: 1, paid: true },
    { customer: "vijay", day: 11, item: "tea", quantity: 1 },
    { customer: "vijay", day: 7, item: "tea", quantity: 2 },
    { customer: "vijay", day: 3, item: "vada", quantity: 2 },
    { customer: "vijay", day: 2, kind: "payment", amount: 20 },
  ],
};
