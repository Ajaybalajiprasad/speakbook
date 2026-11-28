import { mechanic } from "./mechanic";
import { milk } from "./milk";
import { tailor } from "./tailor";
import { tea } from "./tea";
import type { SeedVendor } from "./types";

/** The demo businesses, in vendor-switch order. Pure data. */
export const SEEDS: SeedVendor[] = [milk, tailor, mechanic, tea];
