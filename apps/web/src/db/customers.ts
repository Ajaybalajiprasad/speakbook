import { db } from "./db";

/** Keeps digits and a leading +; an Indian 10-digit number gets +91. */
function normalisePhone(raw: string): string {
  const plus = raw.trim().startsWith("+");
  const digits = raw.replace(/\D/g, "");
  if (plus) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return digits;
}

/** Saves a customer's phone number; an empty value removes it. */
export async function setCustomerPhone(
  customerId: string,
  phone: string,
): Promise<void> {
  const value = normalisePhone(phone);
  await db.customers.update(customerId, {
    phone: value.replace(/\D/g, "").length >= 10 ? value : undefined,
  });
}
