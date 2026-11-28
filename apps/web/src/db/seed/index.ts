import { addDays, todayIso } from "../dates";
import {
  balanceDelta,
  type Customer,
  db,
  type Entry,
  type Vendor,
} from "../db";
import { SEEDS } from "./list";

let running: Promise<void> | null = null;

/** The seeded demo shop for a trade (else the first demo), found by its seed name and trade. */
export async function demoVendorFor(trade: string | undefined) {
  await ensureSeeded();
  const seed = (SEEDS.find((s) => s.vendor.trade === trade) ?? SEEDS[0]).vendor;
  return db.vendors
    .filter((v) => v.name === seed.name && v.trade === seed.trade)
    .first();
}

/** Writes the demo vendors once (settings.seeded); safe to call on every open. */
export function ensureSeeded(): Promise<void> {
  running ??= seed();
  return running;
}

async function seed() {
  await db.transaction(
    "rw",
    [db.settings, db.vendors, db.customers, db.entries],
    async () => {
      const s = await db.settings.get("app");
      if (s?.seeded) return;
      const today = todayIso();
      const vendors: Vendor[] = [];
      const customers: Customer[] = [];
      const entries: Entry[] = [];
      for (const sv of SEEDS) {
        const vendor: Vendor = { id: crypto.randomUUID(), ...sv.vendor };
        vendors.push(vendor);
        const ids = new Map<string, Customer>();
        for (const sc of sv.customers) {
          const c: Customer = {
            id: crypto.randomUUID(),
            vendorId: vendor.id,
            name: sc.name,
            aliases: sc.aliases ?? [],
            language: sc.language ?? null,
            phone: sc.phone,
            balance: 0,
          };
          ids.set(sc.key, c);
          customers.push(c);
        }
        sv.entries.forEach((se, i) => {
          const c = ids.get(se.customer);
          if (!c) throw new Error(`Seed: unknown customer ${se.customer}`);
          const date =
            typeof se.day === "string" ? se.day : addDays(today, -se.day);
          const kind = se.kind ?? "sale";
          const item = kind === "payment" ? "payment" : (se.item ?? "");
          const quantity = kind === "payment" ? null : (se.quantity ?? 1);
          const it = vendor.items.find((x) => x.name === item);
          const price = it?.price ?? 0;
          const amount = se.amount ?? Math.round((quantity ?? 1) * price);
          const e: Entry = {
            id: crypto.randomUUID(),
            vendorId: vendor.id,
            customerId: c.id,
            kind,
            item,
            quantity,
            unit: kind === "payment" ? null : (it?.unit ?? null),
            amount,
            paid: kind === "payment" ? true : (se.paid ?? false),
            date,
            dueDate: se.due == null ? null : addDays(date, se.due),
            notes: null,
            extra: se.extra ?? {},
            createdAt: new Date(
              Date.parse(`${date}T07:00:00+05:30`) + i * 60_000,
            ).toISOString(),
          };
          c.balance += balanceDelta(e);
          entries.push(e);
        });
      }
      await db.vendors.bulkAdd(vendors);
      await db.customers.bulkAdd(customers);
      await db.entries.bulkAdd(entries);
      await db.settings.put({
        id: "app",
        appLanguage: s?.appLanguage ?? null,
        billLanguage: s?.billLanguage ?? "en",
        activeVendorId: vendors[0].id,
        seeded: true,
      });
    },
  );
}
