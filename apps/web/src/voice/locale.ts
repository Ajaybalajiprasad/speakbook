import type { Lang } from "@/api/types";

export function locale(lang: Lang) {
  return `${lang}-IN`;
}

export const FALLBACK_LOCALE = "en-IN";
