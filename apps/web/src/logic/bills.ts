import type { Lang } from "@/api/types";
import { monthStart } from "@/db/dates";
import { db } from "@/db/db";
import { customersOf, entriesOf } from "@/db/queries";
import { strings } from "@/i18n";
import { waLink } from "./waLink";

export interface Bill {
  customerId: string;
  name: string;
  language: Lang;
  total: number;
  text: string;
  link: string;
}

const ONLY_KEY = "sb.bills.only";

/** "Door 12 bill": /bills shows only this customer. null (or cleared) shows everyone. */
export function setBillsOnly(customerId: string | null) {
  try {
    if (customerId) sessionStorage.setItem(ONLY_KEY, customerId);
    else sessionStorage.removeItem(ONLY_KEY);
  } catch {
    /* storage blocked: /bills lists everyone */
  }
}

function billsOnly(): string | null {
  try {
    return sessionStorage.getItem(ONLY_KEY);
  } catch {
    return null;
  }
}

/** One bill per customer with a balance or entries this month. */
export async function buildBills(
  vendorId: string,
  today: string,
  billLanguage: Lang,
  only: string | null = billsOnly(),
): Promise<Bill[]> {
  const vendor = await db.vendors.get(vendorId);
  if (!vendor) return [];
  const from = monthStart(today);
  const entries = (await entriesOf(vendorId)).filter(
    (e) => e.date >= from && e.date <= today,
  );
  const bills: Bill[] = [];
  for (const c of await customersOf(vendorId)) {
    const mine = entries
      .filter((e) => e.customerId === c.id)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.createdAt.localeCompare(b.createdAt),
      );
    if (only ? c.id !== only : !mine.length && c.balance === 0) continue;
    const language = c.language ?? billLanguage;
    const text = strings(language).bill({
      vendor: vendor.name,
      customer: c.name,
      lines: mine.map((e) => ({
        date: e.date,
        item: e.item,
        quantity: e.quantity,
        unit: e.unit,
        amount: e.amount,
        kind: e.kind,
        paid: e.paid,
      })),
      total: c.balance,
    });
    bills.push({
      customerId: c.id,
      name: c.name,
      language,
      total: c.balance,
      text,
      link: waLink(c.phone, text),
    });
  }
  return bills;
}
