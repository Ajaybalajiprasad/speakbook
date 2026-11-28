import type { MoreKey } from "@/i18n/more";

/** Onboarding trade cards (shared by the client steps and the server route pages). */
export interface Trade {
  /** URL id (`/onboarding/ta/setup?trade=tailor`). */
  id: string;
  k: MoreKey;
  trade: string;
  /** Picture for the setup screen (public/art). */
  art: string;
}
export const TRADES: (Trade & { icon: string })[] = [
  {
    id: "tailor",
    k: "tradeTailor",
    icon: "sew",
    trade: "tailor",
    art: "intro/setup-tailor",
  },
  {
    id: "kirana",
    k: "tradeShop",
    icon: "shop",
    trade: "kirana shop",
    art: "shop",
  },
  {
    id: "mechanic",
    k: "tradeMechanic",
    icon: "tools",
    trade: "bike mechanic",
    art: "mechanic",
  },
  { id: "tea", k: "tradeTea", icon: "tea", trade: "tea stall", art: "tea" },
  { id: "veg", k: "tradeVeg", icon: "veg", trade: "vegetables", art: "veg" },
  {
    id: "barber",
    k: "tradeBarber",
    icon: "barber",
    trade: "barber",
    art: "barber",
  },
];
/** Behind "Other business". */
export const MORE_TRADES: Trade[] = [
  { id: "milk", k: "tradeMilk", trade: "milk", art: "milk" },
  { id: "food", k: "tradeFood", trade: "food", art: "shop" },
  { id: "mobile", k: "tradeMobile", trade: "mobile repair", art: "shop" },
  { id: "beauty", k: "tradeBeauty", trade: "beauty parlour", art: "shop" },
  { id: "other", k: "tradeElse", trade: "", art: "shop" },
];

/** The trade for a URL id, or undefined. */
export const tradeById = (id: string | undefined) =>
  [...TRADES, ...MORE_TRADES].find((t) => t.id === id);
