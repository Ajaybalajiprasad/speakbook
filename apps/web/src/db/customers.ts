import { db } from "./db";

function normalisePhone(raw: string): string {
  const plus = raw.trim().startsWith("+");
  const digits = raw.replace(/\D/g, "");
  if (plus) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return digits;
}

export async function setCustomerPhone(
  customerId: string,
  phone: string,
): Promise<void> {
  const value = normalisePhone(phone);
  await db.customers.update(customerId, {
    phone: value.replace(/\D/g, "").length >= 10 ? value : undefined,
  });
}
