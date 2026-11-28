import type { SeedVendor } from "./types";

// Brief step 7: TN 22 AB 1234 last serviced 12 Oct 2026, oil change and brake shoe, 650.
export const mechanic: SeedVendor = {
  vendor: {
    name: "Speed Bike Works",
    trade: "bike mechanic",
    default_item: null,
    items: [
      {
        name: "service",
        aliases: ["servicing", "சர்வீஸ்"],
        price: 500,
        unit: null,
        fields: ["vehicle_number", "km", "work"],
        field_aliases: {
          vandi: "vehicle_number",
          number: "vehicle_number",
          kilometre: "km",
          kilometer: "km",
          velai: "work",
        },
      },
      {
        name: "puncture",
        aliases: ["panchar", "பஞ்சர்"],
        price: 100,
        unit: null,
        fields: [],
        field_aliases: {},
      },
      {
        name: "oil change",
        aliases: ["oil"],
        price: 350,
        unit: null,
        fields: [],
        field_aliases: {},
      },
    ],
    bounds: { quantity: [1, 4] },
  },
  customers: [
    { key: "arun", name: "Arun", language: "ta", phone: "919840000301" },
    { key: "babu", name: "Babu", language: "ta" },
    { key: "karthik", name: "Karthik", language: "en", phone: "919840000303" },
    { key: "senthil", name: "Senthil", language: "ta" },
    { key: "imran", name: "Imran", language: "en" },
  ],
  entries: [
    {
      customer: "arun",
      day: "2026-07-03",
      item: "service",
      amount: 900,
      paid: true,
      extra: { vehicle_number: "TN22AB1234", work: "general service" },
    },
    {
      customer: "arun",
      day: "2026-10-12",
      item: "service",
      amount: 650,
      paid: true,
      extra: {
        vehicle_number: "TN22AB1234",
        work: "oil change and brake shoe",
      },
    },
    {
      customer: "babu",
      day: 11,
      item: "service",
      amount: 500,
      extra: { vehicle_number: "TN09CD5678", work: "general service" },
    },
    {
      customer: "babu",
      day: 4,
      item: "puncture",
      paid: true,
      extra: { vehicle_number: "TN09CD5678", work: "rear puncture" },
    },
    {
      customer: "karthik",
      day: 8,
      item: "service",
      amount: 750,
      extra: { vehicle_number: "TN22X4321", work: "clutch plate" },
    },
    { customer: "karthik", day: 2, kind: "payment", amount: 750 },
    {
      customer: "senthil",
      day: 6,
      item: "puncture",
      paid: true,
      extra: { vehicle_number: "TN37BZ9090", work: "front puncture" },
    },
    {
      customer: "senthil",
      day: 1,
      item: "oil change",
      extra: { vehicle_number: "TN37BZ9090", work: "oil change" },
    },
    {
      customer: "imran",
      day: 13,
      item: "service",
      amount: 1200,
      extra: { vehicle_number: "KA05MN2468", work: "chain set" },
    },
    { customer: "imran", day: 5, kind: "payment", amount: 600 },
  ],
};
