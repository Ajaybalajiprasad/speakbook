"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { todayIso } from "@/db/dates";
import { db } from "@/db/db";
import { useApp } from "./AppProvider";
import { IconBack, IconChevron } from "./icons";
import { Avatar } from "./EntryList";
import { Empty, Item, L, LM, Money, qtyText, Skeleton } from "./ui";

/** Today's sales: the list behind the Home tile, newest first, each row opens the customer. */
export function SalesScreen() {
  const { t, vendorId } = useApp();
  const today = todayIso();
  const data = useLiveQuery(async () => {
    const rows = (
      await db.entries
        .where("[vendorId+date]")
        .equals([vendorId, today])
        .toArray()
    )
      .filter((e) => e.kind === "sale")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const names = new Map(
      (await db.customers.bulkGet(rows.map((r) => r.customerId))).map((c) => [
        c?.id,
        c?.name ?? "",
      ]),
    );
    return rows.map((r) => ({ ...r, customer: names.get(r.customerId) ?? "" }));
  }, [vendorId, today]);
  const total = data?.reduce((s, e) => s + e.amount, 0) ?? 0;

  return (
    <main className="flex flex-col gap-4">
      <Link href="/" className="btn btn-outline self-start">
        <IconBack />
        <L k="navHome" className="items-start" small />
      </Link>
      <section className="rounded-2xl bg-surface p-4">
        <h1 className="text-xl font-bold">
          <L k="todaysSales" />
        </h1>
        <Money n={total} className="mt-1 block text-5xl font-extrabold" />
      </section>
      {!data && <Skeleton rows={3} />}
      {data && !data.length && (
        <Empty>
          <LM k="noSalesToday" className="items-center" />
        </Empty>
      )}
      {!!data?.length && (
        <ul className="card divide-y divide-line overflow-hidden">
          {data.map((e) => (
            <li key={e.id}>
              <Link
                href={`/customers/${e.customerId}`}
                className="flex items-center gap-3 px-3 py-3"
              >
                <Avatar name={e.customer} kind="sale" />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-xl font-bold">{e.customer}</p>
                  <p className="break-words text-lg text-muted [overflow-wrap:anywhere]">
                    <Item name={e.item} /> {qtyText(e.quantity, e.unit)} ·{" "}
                    {e.paid ? t.cash : t.credit}
                  </p>
                </div>
                <Money n={e.amount} className="text-2xl font-extrabold" />
                <IconChevron className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
