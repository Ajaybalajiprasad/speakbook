"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { customersOf, latestFieldValues, topFields } from "@/db/queries";
import { useApp } from "./AppProvider";
import { IconChevron, IconSend } from "./icons";
import { markBillsRequested } from "./billsFlag";
import { SEND_BILLS } from "@/i18n/extra";
import { BalanceTag, Empty, L, Skeleton } from "./ui";

/** Customer list with balance and the vendor's 4 most-used fields as columns. */
export function CustomersScreen() {
  const { t, en, lang, vendorId } = useApp();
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
  const cols = data?.fields.length ?? 0;
  const label = (f: string) => t.fields[f] ?? f.replaceAll("_", " ");
  const labelEn = (f: string) => en.fields[f] ?? f.replaceAll("_", " ");

  return (
    <main>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
        <h1 className="text-3xl font-extrabold">
          <L k="navCustomers" />
        </h1>
        <button
          type="button"
          className="btn btn-solid"
          onClick={() => {
            // Same hand-off as saying "send bills" on Home: /bills builds the rows.
            markBillsRequested(vendorId);
            router.push("/bills");
          }}
        >
          <IconSend className="shrink-0" />
          <span className="flex flex-col items-start text-left leading-tight">
            <span>{SEND_BILLS[lang]}</span>
            {lang !== "en" && (
              <span className="text-[13px] font-normal text-white">
                {SEND_BILLS.en}
              </span>
            )}
          </span>
        </button>
      </div>

      {data && data.customers.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            className={`btn flex-col gap-0 px-2 ${owesOnly ? "btn-outline" : "btn-on"}`}
            aria-pressed={!owesOnly}
            onClick={() => setFilter(false)}
          >
            <L k="all" className="items-center" small inverse={!owesOnly} />
            <span className="text-2xl">{data.customers.length}</span>
          </button>
          <button
            type="button"
            className={`btn flex-col gap-0 px-2 ${owesOnly ? "btn-on" : "btn-outline"}`}
            aria-pressed={owesOnly}
            onClick={() => setFilter(true)}
          >
            <L k="owes" className="items-center" small inverse={owesOnly} />
            <span className="text-2xl">{owing}</span>
          </button>
        </div>
      )}

      {!data && <Skeleton rows={5} />}
      {data && !data.customers.length && (
        <Empty>
          <L k="noCustomers" className="items-center" />
        </Empty>
      )}

      {data && cols > 0 && shown.length > 0 && (
        <div
          className="mb-2 hidden gap-x-3 px-[18px] text-[15px] font-bold text-muted md:grid"
          style={{ gridTemplateColumns: `${columns(cols)} 24px` }}
        >
          <span />
          {data.fields.map((f) => (
            <span key={f} className="leading-tight">
              {label(f)}
              {lang !== "en" && (
                <span className="block text-[13px] font-normal">
                  {labelEn(f)}
                </span>
              )}
            </span>
          ))}
          <span className="text-right">
            <L k="balance" className="items-end" small />
          </span>
          <span className="w-6" />
        </div>
      )}

      {data && (
        <ul className="flex flex-col gap-3">
          {shown.map((c) => (
            <li key={c.id}>
              <Link
                href={`/customers/${c.id}`}
                className="card grid min-h-[var(--tap)] grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 p-4 md:[grid-template-columns:var(--cols)]"
                style={
                  { "--cols": `${columns(cols)} 24px` } as React.CSSProperties
                }
              >
                <span className="order-1 min-w-0 break-words text-2xl font-extrabold md:order-none">
                  {c.name}
                </span>
                <IconChevron className="order-1 text-muted md:hidden" />
                <span className="order-2 col-span-2 md:hidden">
                  <BalanceTag row n={c.balance} size="text-3xl" />
                </span>
                <span className="order-2 hidden md:order-1 md:block">
                  <BalanceTag n={c.balance} size="text-2xl" />
                </span>
                {cols > 0 && (
                  <span className="order-3 col-span-2 grid grid-cols-2 gap-x-4 gap-y-1 md:contents">
                    {data.fields.map((f) => (
                      <span key={f} className="min-w-0 text-xl md:text-lg">
                        <span className="mr-2 text-base text-muted md:hidden">
                          {label(f)}
                        </span>
                        <span className="font-bold">
                          {data.values.get(c.id)?.[f] ?? "–"}
                        </span>
                      </span>
                    ))}
                  </span>
                )}
                <IconChevron className="hidden text-muted md:order-2 md:block" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function columns(n: number) {
  return `minmax(0,1.5fr) repeat(${n}, minmax(0,1fr)) 7.5rem`;
}
