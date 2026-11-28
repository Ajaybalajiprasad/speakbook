"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { db } from "@/db/db";
import { entriesOfCustomer } from "@/db/queries";
import { useApp } from "./AppProvider";
import { IconBack } from "./icons";
import {
  BalanceFigure,
  Empty,
  L,
  Money,
  qtyText,
  Item,
  shortDate,
  Skeleton,
} from "./ui";

/** One customer: balance and every entry, newest first. */
export function CustomerDetail({ id }: { id: string }) {
  const { t, lang, vendorId } = useApp();
  const data = useLiveQuery(async () => {
    const customer = await db.customers.get(id);
    if (!customer || customer.vendorId !== vendorId)
      return { customer: null, entries: [] };
    const entries = (await entriesOfCustomer(vendorId, id)).sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    );
    return { customer, entries };
  }, [id, vendorId]);

  return (
    <main className="flex flex-col gap-4">
      <Link href="/customers" className="btn btn-outline self-start">
        <IconBack />
        <L k="navCustomers" className="items-start" small />
      </Link>

      {!data && (
        <>
          <div className="skeleton h-28 rounded-2xl" />
          <Skeleton rows={4} />
        </>
      )}

      {data && !data.customer && (
        <Empty>
          <L k="notFound" className="items-center" />
          <Link href="/customers" className="btn btn-solid mt-4">
            <L k="seeAllCustomers" className="items-center" small />
          </Link>
        </Empty>
      )}

      {data?.customer && (
        <>
          <section className="rounded-2xl bg-surface p-4">
            <h1 className="break-words text-3xl font-extrabold">
              {data.customer.name}
            </h1>
            <p className="mt-2 flex items-baseline gap-3 text-xl">
              <L k={data.customer.balance < 0 ? "advance" : "balance"} />
              <BalanceFigure n={data.customer.balance} className="text-5xl" />
            </p>
          </section>

          <h2 className="text-2xl font-extrabold">
            <L k="history" />
          </h2>
          {!data.entries.length && (
            <Empty>
              <L k="noEntries" className="items-center" />
            </Empty>
          )}
          {data.entries.length > 0 && (
            <ul className="divide-y-2 divide-line rounded-2xl border-2 border-line">
              {data.entries.map((e) => (
                <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xl font-bold">
                      {e.kind === "payment" ? (
                        t.paidLabel
                      ) : (
                        <>
                          <Item name={e.item} /> {qtyText(e.quantity, e.unit)}
                        </>
                      )}
                    </p>
                    <p className="text-lg text-muted">
                      {shortDate(e.date, lang)}
                      {e.kind === "sale" && ` · ${e.paid ? t.cash : t.credit}`}
                    </p>
                    {Object.keys(e.extra).length > 0 && (
                      <p className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-xl">
                        {Object.entries(e.extra).map(([k, v]) => (
                          <span key={k} className="min-w-0">
                            <span className="mr-2 text-base text-muted">
                              {t.fields[k] ?? k.replaceAll("_", " ")}
                            </span>
                            <span className="font-bold">{v}</span>
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                  <Money
                    n={e.amount}
                    className={`text-2xl font-extrabold ${e.kind === "payment" ? "text-ok" : ""}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
