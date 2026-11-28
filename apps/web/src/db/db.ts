import Dexie, { type EntityTable } from "dexie";
import type { ExtraValue, Lang, Screen } from "@/api/types";

/** How the save reply is phrased for a vendor (brief steps 2, 3, 4). */
export type ReplyStyle = "quantity" | "order" | "money";

export interface Settings {
  id: "app";
  appLanguage: Lang | null;
  billLanguage: Lang;
  activeVendorId: string;
  seeded: boolean;
  /** Short Web Audio tones on mic start/stop, save and error. Absent = on. */
  earcons?: boolean;
}

export interface Vendor {
  id: string;
  name: string;
  trade: string;
  prices: Record<string, number>;
  units: Record<string, string>;
  requiredFields: Record<string, string[]>;
  /** Trade bounds for the unusual check when a customer has under 3 past values. */
  bounds: Record<string, [number, number]>;
  replyStyle: ReplyStyle;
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

/** Balance effect of one entry: unpaid sales add, payments subtract. */
export function balanceDelta(e: Pick<Entry, "kind" | "paid" | "amount">) {
  if (e.kind === "payment") return -e.amount;
  return e.paid ? 0 : e.amount;
}
