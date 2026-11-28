"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { customersOf, latestFieldValues, topFields } from "@/db/queries";
import { useApp } from "./AppProvider";
import { m } from "@/i18n/more";
import { Avatar } from "./EntryList";
import { IconCheck, IconSend } from "./icons";
import { SEND_BILLS } from "@/i18n/extra";
import { Empty, L, Money, Skeleton } from "./ui";

/** Customer list: avatar, name, the vendor's most-used field values on one line, balance. */
export function CustomersScreen() {
  const { t, lang, vendorId } = useApp();
  const router = useRouter();
  const owesOnly = useSearchParams().get("filter") === "owes";

  const data = useLiveQuery(async () => {
    const fields = await topFields(vendorId);
    const [customers, values] = await Promise.all([
      customersOf(vendorId),
      latestFieldValues(vendorId, fields),
    ]);
    customers.sort(
      (a, b) => b.balance - a.balance || a.name.localeCompare(b.name),
    );
    return { fields, customers, values };
  }, [vendorId]);

  const setFilter = (owes: boolean) =>
    router.replace(owes ? "/customers?filter=owes" : "/customers", {
      scroll: false,
    });

  const owing = data?.customers.filter((c) => c.balance > 0).length ?? 0;
  const shown = data
    ? owesOnly
      ? data.customers.filter((c) => c.balance > 0)
      : data.customers
    : [];
  const label = (f: string) => t.fields[f] ?? f.replaceAll("_", " ");
  const seg = (on: boolean) =>
    `flex min-h-11 items-center justify-center gap-2 rounded-[1.25rem] px-3 py-1 text-center text-[14px] font-bold leading-tight ${on ? "bg-bg text-action" : "text-muted"}`;

  return (
    <main className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="shrink-0 text-[1.75rem] font-extrabold leading-tight">
          {t.navCustomers}
        </h1>
        <button
          type="button"
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-full bg-action px-4 py-1.5 text-left text-[14px] font-bold leading-tight text-white"
          onClick={() => router.push("/bills")}
        >
          <IconSend width={18} height={18} className="shrink-0" />
          {SEND_BILLS[lang]}
        </button>
      </header>

      {data && data.customers.length > 0 && (
        <div className="grid grid-cols-2 gap-1 rounded-[1.5rem] bg-lav p-1">
          <button
            type="button"
            className={seg(!owesOnly)}
            aria-pressed={!owesOnly}
            onClick={() => setFilter(false)}
          >
            {t.all}
            <span className="shrink-0 rounded-full bg-[#e4defc] px-2 tabular-nums">
              {data.customers.length}
            </span>
          </button>
          <button
            type="button"
            className={seg(owesOnly)}
            aria-pressed={owesOnly}
            onClick={() => setFilter(true)}
          >
            {t.owes}
            <span className="shrink-0 rounded-full bg-[#e4defc] px-2 tabular-nums">
              {owing}
            </span>
          </button>
        </div>
      )}

      {!data && <Skeleton rows={5} />}
      {data && !data.customers.length && (
        <Empty>
          <L k="noCustomers" className="items-center" />
        </Empty>
      )}

      {data && shown.length > 0 && (
        <ul className="card divide-y divide-line overflow-hidden">
          {shown.map((c) => {
            const v = data.values.get(c.id) ?? {};
            const meta = data.fields
              .filter((f) => v[f] != null && v[f] !== "")
              .map((f) => `${label(f)} ${v[f]}`)
              .join(" · ");
            const owes = c.balance > 0;
            return (
              <li key={c.id}>
                <Link
                  href={`/customers/${c.id}`}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <Avatar name={c.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-bold leading-snug">
                      {c.name}
                    </span>
                    <span
                      className={`block truncate text-[14px] leading-snug ${meta ? "text-muted" : owes ? "text-owed" : "text-ok"}`}
                    >
                      {meta ||
                        m(
                          lang,
                          c.balance === 0
                            ? "allClear"
                            : owes
                              ? "owesYou"
                              : "youOwe",
                        )}
                    </span>
                  </span>
                  {c.balance === 0 ? (
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok">
                      <IconCheck width={16} height={16} />
                    </span>
                  ) : (
                    <Money
                      n={Math.abs(c.balance)}
                      className={`shrink-0 text-[17px] font-extrabold tabular-nums ${owes ? "text-owed" : "text-ok"}`}
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
