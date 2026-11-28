"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { db } from "@/db/db";
import { entriesOfCustomer } from "@/db/queries";
import { todayIso } from "@/db/dates";
import { REMIND_TEXT } from "@/i18n/more";
import { buildBills } from "@/logic/bills";
import { waLink } from "@/logic/waLink";
import { PhoneAdd } from "./PhoneAdd";
import { useApp } from "./AppProvider";
import { IconBack, IconBell, IconBill, IconPhone } from "./icons";
import {
  BalanceTag,
  Direction,
  LM,
  rupees,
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
  const { t, lang, vendorId, settings } = useApp();
  const data = useLiveQuery(async () => {
    const customer = await db.customers.get(id);
    if (!customer || customer.vendorId !== vendorId)
      return { customer: null, entries: [], billLink: null, remind: null };
    const entries = (await entriesOfCustomer(vendorId, id)).sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    );
    const vendor = await db.vendors.get(vendorId);
    const [bill] = await buildBills(
      vendorId,
      todayIso(),
      settings.billLanguage,
      id,
    );
    const language = customer.language ?? settings.billLanguage;
    const remind =
      customer.balance > 0
        ? waLink(
            customer.phone,
            REMIND_TEXT[language](
              vendor?.name ?? "",
              customer.name,
              rupees(customer.balance),
            ),
          )
        : null;
    return { customer, entries, billLink: bill?.link ?? null, remind };
  }, [id, vendorId, settings.billLanguage]);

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
            <div className="mt-2">
              <BalanceTag
                n={data.customer.balance}
                align="start"
                size="text-5xl"
              />
            </div>
          </section>

          <div className="btn-grid grid grid-cols-2 gap-3">
            {data.billLink && (
              <a
                href={data.billLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ok btn-act"
              >
                <IconBill />
                <LM k="billAction" className="items-center" small inverse />
              </a>
            )}
            {data.customer.phone && (
              <a
                href={`tel:+${data.customer.phone.replace(/\D/g, "")}`}
                className="btn btn-outline btn-act"
              >
                <IconPhone />
                <LM k="call" className="items-center" small />
              </a>
            )}
            {data.remind && (
              <a
                href={data.remind}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ok btn-act"
              >
                <IconBell />
                <LM k="remind" className="items-center" small inverse />
              </a>
            )}
            {!data.customer.phone && <PhoneAdd customerId={id} />}
          </div>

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
                <li key={e.id} className="flex items-start gap-3 px-3 py-3">
                  <Direction kind={e.kind} />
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
