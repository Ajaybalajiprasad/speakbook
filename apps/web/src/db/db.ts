import Dexie, { type EntityTable } from "dexie";
import type { Business, ExtraValue, Lang, Screen } from "@/api/types";
import { SEEDS } from "./seed/list";

export interface Settings {
  id: "app";
  appLanguage: Lang | null;
  billLanguage: Lang;
  activeVendorId: string;
  seeded: boolean;
  /** Short Web Audio tones on mic start/stop, save and error. Absent = on. */
  earcons?: boolean;
}

/**
 * A business is data: its items, prices, units and ordered field presets
 * (the `Business` wire shape, stored as is). No logic branches on `trade`.
 */
export interface Vendor extends Business {
  id: string;
  /** The owner's own name, for the Home greeting (set in onboarding; optional). */
  owner?: string;
  /** Usual range per field ("quantity", "chest") when a customer has under 3 past values. */
  bounds: Record<string, [number, number]>;
}

export interface Customer {
  id: string;
  vendorId: string;
  name: string;
  aliases: string[];
  language: Lang | null;
  phone?: string;
  balance: number;
}

export interface Entry {
  id: string;
  vendorId: string;
  customerId: string;
  kind: "sale" | "payment";
  item: string;
  quantity: number | null;
  unit: string | null;
  amount: number;
  paid: boolean;
  date: string;
  dueDate: string | null;
  notes: string | null;
  extra: Record<string, ExtraValue>;
  createdAt: string;
}

export type QueueStatus = "pending" | "retry" | "say_again";

export interface QueueItem {
  id: string;
  vendorId: string;
  audio: Blob;
  mimeType: string;
  language: Lang;
  screen: Screen;
  createdAt: string;
  status: QueueStatus;
}

export const db = new Dexie("speakbook") as Dexie & {
  settings: EntityTable<Settings, "id">;
  vendors: EntityTable<Vendor, "id">;
  customers: EntityTable<Customer, "id">;
  entries: EntityTable<Entry, "id">;
  queue: EntityTable<QueueItem, "id">;
};

db.version(1).stores({
  settings: "id",
  vendors: "id",
  customers: "id, vendorId, [vendorId+name]",
  entries:
    "id, vendorId, [vendorId+createdAt], [vendorId+customerId], [vendorId+date]",
  queue: "id, [vendorId+createdAt]",
});

/** v1 vendor rows, before items became data. */
interface VendorV1 {
  id: string;
  name: string;
  trade: string;
  prices?: Record<string, number>;
  units?: Record<string, string>;
  requiredFields?: Record<string, string[]>;
  bounds?: Record<string, [number, number]>;
  replyStyle?: string;
}

/** v1 price/unit/requiredFields maps -> `items`. "pc" was a placeholder unit, not a measure. */
export function itemsFromV1(v: VendorV1): Business["items"] {
  const names = [
    ...new Set([
      ...Object.keys(v.prices ?? {}),
      ...Object.keys(v.units ?? {}),
      ...Object.keys(v.requiredFields ?? {}),
    ]),
  ];
  return names.map((name) => {
    const unit = v.units?.[name] ?? null;
    return {
      name,
      aliases: [],
      price: v.prices?.[name] ?? null,
      unit: unit === "pc" ? null : unit,
      fields: v.requiredFields?.[name] ?? [],
      field_aliases: {},
    };
  });
}

/** v2: vendor prices/units/requiredFields/replyStyle become `items` + `default_item`. */
db.version(2)
  .stores({})
  .upgrade(async (tx) => {
    await tx
      .table("vendors")
      .toCollection()
      .modify((raw: VendorV1 & Partial<Vendor>) => {
        // Preserve the vendor's saved values; seeds only supply missing metadata.
        const seeded = SEEDS.find((sv) => sv.vendor.name === raw.name)?.vendor;
        const legacy = itemsFromV1(raw);
        const items = legacy.map((item) => {
          const metadata = seeded?.items.find((i) => i.name === item.name);
          const fields =
            raw.requiredFields?.[item.name] ?? metadata?.fields ?? [];
          return {
            ...item,
            aliases: metadata?.aliases ?? [],
            fields,
            field_aliases: Object.fromEntries(
              Object.entries(metadata?.field_aliases ?? {}).filter(([, f]) =>
                fields.includes(f),
              ),
            ),
          };
        });
        raw.items = items;
        raw.default_item = items.length === 1 ? items[0].name : null;
        raw.bounds = raw.bounds ?? seeded?.bounds ?? {};
        delete raw.prices;
        delete raw.units;
        delete raw.requiredFields;
        delete raw.replyStyle;
      });
    await tx
      .table("entries")
      .toCollection()
      .modify((e: Entry) => {
        if (e.unit === "pc") e.unit = null;
      });
  });

/** Balance effect of one entry: unpaid sales add, payments subtract. */
export function balanceDelta(e: Pick<Entry, "kind" | "paid" | "amount">) {
  if (e.kind === "payment") return -e.amount;
  return e.paid ? 0 : e.amount;
}
