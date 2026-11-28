import { daily, type SeedVendor } from "./types";

// Brief steps 2, 6, 9, 10 and the similar-names case.
// Door 12 takes 2 L. Unpaid after the payments below: Door 5 900, Selvi 400, Ravi 250.
// "Selvi" matches two customers: Door 5 (alias Selvi) and Selvi (alias Door 18).
export const milk: SeedVendor = {
  vendor: {
    name: "Annam Milk",
    trade: "milk",
    default_item: "milk",
    items: [
      {
        name: "milk",
        aliases: ["paal", "பால்"],
        price: 60,
        unit: "L",
        fields: [],
        field_aliases: {},
      },
    ],
    bounds: { quantity: [0.25, 6] },
  },
  customers: [
    { key: "d12", name: "Door 12", language: "ta", phone: "919840000012" },
    { key: "d5", name: "Door 5", aliases: ["Selvi"], language: "ta" },
    { key: "selvi", name: "Selvi", aliases: ["Door 18"], language: "ta" },
    { key: "ravi", name: "Ravi", language: "en", phone: "919840000031" },
    { key: "kumar", name: "Kumar", language: "en" },
  ],
  entries: [
    ...daily("d12", "milk", 2), // 1680
    { customer: "d12", day: 1, kind: "payment", amount: 1680 },
    ...daily("d5", "milk", 1.5), // 1260
    { customer: "d5", day: 7, kind: "payment", amount: 360 },
    ...daily("selvi", "milk", 1), // 840
    { customer: "selvi", day: 3, kind: "payment", amount: 440 },
    ...daily("ravi", "milk", 0.5), // 420
    { customer: "ravi", day: 5, kind: "payment", amount: 170 },
    ...daily("kumar", "milk", 1), // 840
    { customer: "kumar", day: 1, kind: "payment", amount: 840 },
  ],
};
