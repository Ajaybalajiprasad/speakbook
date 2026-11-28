const KEY = "sb.bills";

/** Remembers that "Send bills" was said for this vendor (survives a reload of /bills). */
export function markBillsRequested(vendorId: string) {
  try {
    sessionStorage.setItem(KEY, vendorId);
  } catch {
    /* storage blocked: /bills shows its empty state */
  }
}

export function billsRequestedFor(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
