import type { ExtraValue, Lang } from "@/api/types";
import type { Vendor } from "../db";

export interface SeedCustomer {
  key: string;
  name: string;
  aliases?: string[];
  language?: Lang;
  phone?: string;
}

export interface SeedEntry {
  customer: string;
  /** Days before first open (positive), or a fixed YYYY-MM-DD date. */
  day: number | string;
  kind?: "sale" | "payment";
  item?: string;
  quantity?: number;
  amount?: number;
  paid?: boolean;
  due?: number;
  extra?: Record<string, ExtraValue>;
}

export interface SeedVendor {
  vendor: Omit<Vendor, "id">;
  customers: SeedCustomer[];
  entries: SeedEntry[];
}

/** One entry per day for the last 14 days (days 14..1 before today). */
export function daily(
  customer: string,
  item: string,
  quantity: number,
): SeedEntry[] {
  return Array.from({ length: 14 }, (_, i) => ({
    customer,
    day: 14 - i,
    item,
    quantity,
  }));
}
