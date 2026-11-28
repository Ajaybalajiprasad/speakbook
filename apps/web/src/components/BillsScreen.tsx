"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { todayIso } from "@/db/dates";
import { LANG_NAMES } from "@/i18n";
import { buildBills } from "@/logic/bills";
import { useApp } from "./AppProvider";
import { billsRequestedFor } from "./billsFlag";
import { Empty, L, Money, PageTitle, Skeleton } from "./ui";

/** One row per bill after "Send bills"; each WhatsApp button opens wa.me with the text filled in. */
export function BillsScreen() {
  const { settings, vendorId, t } = useApp();
  const [requested, setRequested] = useState<boolean | null>(null);
  useEffect(() => {
    setRequested(billsRequestedFor() === vendorId);
  }, [vendorId]);

  const bills = useLiveQuery(
    () =>
      requested
        ? buildBills(vendorId, todayIso(), settings.billLanguage)
        : Promise.resolve([]),
    [requested, vendorId, settings.billLanguage],
  );

  return (
    <main>
      <PageTitle k="bills" />
      {(requested === null || (requested && !bills)) && <Skeleton rows={4} />}
      {requested === false && (
        <Empty>
          <L k="noBills" className="items-center" />
          <span className="mt-2 block text-lg text-muted">{t.noBillsHint}</span>
        </Empty>
      )}
      {bills && bills.length > 0 && (
        <ul className="flex flex-col gap-3">
          {bills.map((b) => (
            <li
              key={b.customerId}
              className="card flex flex-wrap items-center gap-3 p-4"
            >
              <div className="min-w-0 flex-1 basis-40">
                <p className="break-words text-2xl font-extrabold">{b.name}</p>
                <p className="text-lg text-muted">{LANG_NAMES[b.language]}</p>
              </div>
              <Money n={b.total} className="text-3xl font-extrabold" />
              <a
                href={b.link}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ok w-full sm:w-auto"
              >
                {t.openWhatsApp}
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
