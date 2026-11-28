import type { Business, BusinessItem, ExtraValue } from "@/api/types";
import { db, type Vendor } from "@/db/db";
import { setActiveVendor } from "@/db/settings";
import { norm } from "./match";

/** The item named or aliased by `heard` (case and spacing ignored), if any. */
export function findItem(
  b: Pick<Business, "items">,
  heard: string | null | undefined,
): BusinessItem | undefined {
  const h = norm(heard ?? "");
  if (!h) return undefined;
  return b.items.find((i) => [i.name, ...i.aliases].some((n) => norm(n) === h));
}

/** A code-like value ("TN22AB1234"): one word mixing letters and digits. */
export const isCode = (v: string) =>
  !/\s/.test(v) && /\d/.test(v) && /[^\d.]/.test(v);

/**
 * Cleans spoken field values for an item: alias keys become the canonical
 * field ("neelam" -> "length"), and a short spaced code ("tn 22 ab 1234")
 * is joined and upper-cased. Empty values are dropped.
 */
export function cleanExtra(
  extra: Record<string, ExtraValue> | null | undefined,
  item?: BusinessItem,
): Record<string, ExtraValue> {
  const out: Record<string, ExtraValue> = {};
  for (const [k, v] of Object.entries(extra ?? {})) {
    if (v == null || v === "") continue;
    const key = item?.field_aliases[norm(k)] ?? k;
    if (typeof v === "string") {
      const joined = v.replace(/\s+/g, "");
      const short = v
        .trim()
        .split(/\s+/)
        .every((t) => t.length <= 4);
      out[key] = short && isCode(joined) ? joined.toUpperCase() : v.trim();
    } else out[key] = v;
  }
  return out;
}

/**
 * `context.business` for /understand and /transcribe, kept inside the
 * contract's limits so a long or stale list never makes the request fail:
 * 50 items, 10 aliases, 12 fields, 40 field aliases that name one of the
 * item's own fields, and a `default_item` that names an item.
 */
export function businessOf(v: Business): Business {
  const cut = (s: string, n: number) => s.trim().slice(0, n);
  const seen = new Set<string>();
  const items = v.items
    .filter((i) => {
      const k = norm(i.name);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 50)
    .map((i) => {
      const fields = i.fields.slice(0, 12).map((f) => cut(f, 40));
      return {
        name: cut(i.name, 40),
        aliases: i.aliases.slice(0, 10).map((a) => cut(a, 40)),
        price: i.price,
        unit: i.unit ? cut(i.unit, 20) : null,
        fields,
        required_fields:
          i.required_fields == null
            ? null
            : [...new Set(i.required_fields.map((f) => cut(f, 40)))].filter(
                (f) => fields.includes(f),
              ),
        field_aliases: Object.fromEntries(
          Object.entries(i.field_aliases)
            .filter(([a, f]) => a.trim() && fields.includes(f))
            .slice(0, 40)
            .map(([a, f]) => [cut(a, 40), f]),
        ),
      };
    });
  const def = findItem({ items }, v.default_item);
  return {
    name: cut(v.name, 80),
    trade: cut(v.trade, 60),
    default_item:
      def && norm(def.name) === norm(v.default_item ?? "") ? def.name : null,
    items,
  };
}

/** Fills defaults and trims; the name is lower-cased like spoken items. */
export function toItem(
  input: Partial<BusinessItem> & { name: string },
): BusinessItem {
  const clean = (xs: string[] | undefined) => [
    ...new Set((xs ?? []).map((x) => x.trim()).filter(Boolean)),
  ];
  const fieldKey = (f: string) => f.trim().toLowerCase().replace(/\s+/g, "_");
  const fields = [...new Set(clean(input.fields).map(fieldKey))];
  return {
    name: input.name.trim().toLowerCase(),
    aliases: clean(input.aliases),
    price:
      input.price == null || Number.isNaN(input.price)
        ? null
        : Math.round(input.price),
    unit: input.unit?.trim() || null,
    fields,
    required_fields:
      input.required_fields == null
        ? null
        : [...new Set(clean(input.required_fields).map(fieldKey))].filter((f) =>
            fields.includes(f),
          ),
    field_aliases: Object.fromEntries(
      Object.entries(input.field_aliases ?? {})
        .map(([k, v]) => [norm(k), v.trim().toLowerCase().replace(/\s+/g, "_")])
        .filter(([k, v]) => k && v),
    ),
  };
}

async function vendorOrThrow(vendorId: string): Promise<Vendor> {
  const v = await db.vendors.get(vendorId);
  if (!v) throw new Error(`Unknown vendor ${vendorId}`);
  return v;
}

/** Adds an item; an existing item of the same name is replaced. Returns the stored item. */
export async function addItem(
  vendorId: string,
  item: Partial<BusinessItem> & { name: string },
): Promise<BusinessItem> {
  const it = toItem(item);
  if (!it.name) throw new Error("Item name is empty");
  await db.transaction("rw", db.vendors, async () => {
    const v = await vendorOrThrow(vendorId);
    const items = v.items.filter((i) => norm(i.name) !== norm(it.name));
    await db.vendors.update(vendorId, { items: [...items, it] });
  });
  return it;
}

/**
 * Changes one item by its current name (a `name` in the patch renames it;
 * the default item follows a rename). Returns the stored item.
 */
export async function updateItem(
  vendorId: string,
  name: string,
  patch: Partial<BusinessItem>,
): Promise<BusinessItem> {
  let out: BusinessItem | undefined;
  await db.transaction("rw", db.vendors, async () => {
    const v = await vendorOrThrow(vendorId);
    const i = v.items.findIndex((x) => norm(x.name) === norm(name));
    if (i < 0) throw new Error(`Unknown item ${name}`);
    out = toItem({
      ...v.items[i],
      ...patch,
      name: patch.name ?? v.items[i].name,
    });
    const items = [...v.items];
    items[i] = out;
    const renamed =
      v.default_item && norm(v.default_item) === norm(name)
        ? out.name
        : v.default_item;
    await db.vendors.update(vendorId, { items, default_item: renamed });
  });
  return out as BusinessItem;
}

export async function setBusinessName(vendorId: string, name: string) {
  const n = name.trim();
  if (!n) throw new Error("Business name is empty");
  await db.vendors.update(vendorId, { name: n });
}

/** The item used when none is spoken; null clears it. */
export async function setDefaultItem(vendorId: string, item: string | null) {
  await db.vendors.update(vendorId, { default_item: item });
}

/**
 * A brand-new business from data alone, made the active vendor (pass
 * `activate: false` to keep the current one). Returns the stored vendor.
 */
export async function createVendor(
  business: Partial<Business> & { name: string },
  opts: { activate?: boolean; bounds?: Vendor["bounds"] } = {},
): Promise<Vendor> {
  const items = (business.items ?? []).map(toItem);
  const v: Vendor = {
    id: crypto.randomUUID(),
    name: business.name.trim(),
    trade: business.trade?.trim() ?? "",
    default_item:
      business.default_item ?? (items.length === 1 ? items[0].name : null),
    items,
    bounds: opts.bounds ?? {},
  };
  await db.vendors.add(v);
  if (opts.activate !== false) await setActiveVendor(v.id);
  return v;
}

// Dev only: the business functions on `window.speakbook` for console checks.
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production")
  (window as unknown as { speakbook: object }).speakbook = {
    createVendor,
    addItem,
    updateItem,
    setBusinessName,
    setDefaultItem,
  };
