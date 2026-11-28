"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { db } from "@/db/db";
import { entriesOfCustomer } from "@/db/queries";
import { todayIso } from "@/db/dates";
import { m, REMIND_TEXT } from "@/i18n/more";
import { buildBills } from "@/logic/bills";
import { waLink } from "@/logic/waLink";
import { PhoneAdd } from "./PhoneAdd";
import { useApp } from "./AppProvider";
import {
  IconBell,
  IconBill,
  IconCheck,
  IconGave,
  IconGot,
  IconPhone,
} from "./icons";
import { PageHeader } from "./PageHeader";
import {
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

  const c = data?.customer;
  const owes = (c?.balance ?? 0) > 0;
  const clear = c?.balance === 0;

  return (
    <main className="flex flex-col gap-4">
      <PageHeader
        back={{ href: "/customers", label: t.navCustomers }}
        title={c?.name ?? ""}
        sub={c?.phone ? `+${c.phone}` : undefined}
      />

      {!data && (
        <>
          <div className="skeleton h-28 rounded-3xl" />
          <Skeleton rows={4} />
        </>
      )}

      {data && !c && (
        <Empty>
          <L k="notFound" className="items-center" />
          <Link href="/customers" className="btn btn-solid mt-4">
            <L k="seeAllCustomers" className="items-center" small />
          </Link>
        </Empty>
      )}

      {c && data && (
        <>
          <section
            className={`flex items-center justify-between gap-3 rounded-3xl px-5 py-4 ${clear ? "bg-ok-soft" : owes ? "bg-owed-soft" : "bg-lav"}`}
          >
            <span
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[16px] font-bold ${owes ? "text-owed" : "text-ok"}`}
            >
              {clear ? (
                <IconCheck width={20} height={20} />
              ) : owes ? (
                <IconGave width={18} height={18} />
              ) : (
                <IconGot width={18} height={18} />
              )}
              {m(lang, clear ? "allClear" : owes ? "owesYou" : "youOwe")}
            </span>
            {!clear && (
              <Money
                n={Math.abs(c.balance)}
                className={`text-[2rem] font-extrabold leading-none tabular-nums ${owes ? "text-owed" : "text-ok"}`}
              />
            )}
          </section>

          <div className="grid grid-cols-3 gap-2">
            {data.billLink && (
              <a
                href={data.billLink}
                target="_blank"
                rel="noopener noreferrer"
                className="act"
              >
                <IconBill width={24} height={24} />
                {m(lang, "billAction")}
              </a>
            )}
            {c.phone && (
              <a href={`tel:+${c.phone.replace(/\D/g, "")}`} className="act">
                <IconPhone width={24} height={24} />
                {m(lang, "call")}
              </a>
            )}
            {data.remind && (
              <a
                href={data.remind}
                target="_blank"
                rel="noopener noreferrer"
                className="act"
              >
                <IconBell width={24} height={24} />
                {m(lang, "remind")}
              </a>
            )}
            {!c.phone && <PhoneAdd customerId={id} />}
          </div>

          <h2 className="px-1 text-[17px] font-extrabold">{t.history}</h2>
          {!data.entries.length && (
            <Empty>
              <L k="noEntries" className="items-center" />
            </Empty>
          )}
          {data.entries.length > 0 && (
            <ul className="card divide-y divide-line overflow-hidden">
              {data.entries.map((e) => {
                const sale = e.kind === "sale";
                const extra = Object.entries(e.extra);
                return (
                  <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                    <span
                      className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${sale ? "bg-surface text-ink" : "bg-ok-soft text-ok"}`}
                      title={m("en", sale ? "gave" : "got")}
                    >
                      {sale ? (
                        <IconGave width={16} height={16} />
                      ) : (
                        <IconGot width={16} height={16} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-bold leading-snug">
                        {sale ? (
                          <>
                            <Item name={e.item} /> {qtyText(e.quantity, e.unit)}
                          </>
                        ) : (
                          t.paidLabel
                        )}
                      </p>
                      <p className="text-[14px] leading-snug text-muted">
                        {shortDate(e.date, lang)}
                        {sale && (
                          <span
                            className={`font-bold ${e.paid ? "text-ok" : "text-owed"}`}
                          >
                            {" · "}
                            {e.paid ? t.cash : t.credit}
                          </span>
                        )}
                      </p>
                      {extra.length > 0 && (
                        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[14px]">
                          {extra.map(([k, v]) => (
                            <span key={k}>
                              <span className="text-muted">
                                {t.fields[k] ?? k.replaceAll("_", " ")}
                              </span>{" "}
                              <span className="font-bold">{v}</span>
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                    <Money
                      n={e.amount}
                      className={`shrink-0 text-[17px] font-extrabold tabular-nums ${sale ? "" : "text-ok"}`}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
