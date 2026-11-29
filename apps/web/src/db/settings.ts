import type { Lang } from "@/api/types";
import { db } from "./db";

export function setAppLanguage(lang: Lang) {
  return db.transaction("rw", db.settings, async () => {
    const s = await db.settings.get("app");
    await db.settings.update(
      "app",
      s?.appLanguage == null
        ? { appLanguage: lang, billLanguage: lang }
        : { appLanguage: lang },
    );
  });
}

export function setBillLanguage(lang: Lang) {
  return db.settings.update("app", { billLanguage: lang });
}

export function setActiveVendor(vendorId: string) {
  return db.settings.update("app", { activeVendorId: vendorId });
}

export function setEarcons(on: boolean) {
  return db.settings.update("app", { earcons: on });
}
