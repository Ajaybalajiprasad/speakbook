import type { Lang } from "@/api/types";
import { db } from "./db";

export function setAppLanguage(lang: Lang) {
  return db.settings.update("app", { appLanguage: lang });
}

export function setBillLanguage(lang: Lang) {
  return db.settings.update("app", { billLanguage: lang });
}

export function setActiveVendor(vendorId: string) {
  return db.settings.update("app", { activeVendorId: vendorId });
}
