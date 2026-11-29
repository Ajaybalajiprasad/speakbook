"use client";

import { useState } from "react";
import { setCustomerPhone } from "@/db/customers";
import { m } from "@/i18n/more";
import { useApp } from "./AppProvider";
import { Dictate } from "./Dictate";
import { IconPhone } from "./icons";
import { LM } from "./ui";

interface ContactsApi {
  select: (
    props: string[],
    opts?: { multiple?: boolean },
  ) => Promise<{ name?: string[]; tel?: string[] }[]>;
}

export function PhoneAdd({ customerId }: { customerId: string }) {
  const { lang } = useApp();
  const [typing, setTyping] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const picker =
    typeof navigator !== "undefined" &&
    "contacts" in navigator &&
    typeof window !== "undefined" &&
    "ContactsManager" in window;

  const pick = async () => {
    setBusy(true);
    try {
      const [c] = await (
        navigator as unknown as { contacts: ContactsApi }
      ).contacts.select(["name", "tel"], { multiple: false });
      const tel = c?.tel?.[0];
      if (tel) await setCustomerPhone(customerId, tel);
    } catch {}
    setBusy(false);
  };

  if (!picker && typing)
    return (
      <form
        className="col-span-full flex gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await setCustomerPhone(customerId, value);
          setBusy(false);
        }}
      >
        <span className="relative min-w-0 flex-1">
          <input
            type="tel"
            inputMode="tel"
            autoComplete="off"
            className="min-h-14 w-full rounded-2xl border border-line bg-bg pl-4 pr-16 text-lg focus:border-action"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="+91"
            aria-label="Phone number"
          />
          {}
          <Dictate
            lang={lang}
            onText={(s) => setValue(s.replace(/[^\d+]/g, ""))}
          />
        </span>
        <button
          type="submit"
          className="btn btn-solid"
          disabled={busy || value.replace(/\D/g, "").length < 10}
        >
          <LM k="savePhone" className="items-center" small inverse />
        </button>
      </form>
    );

  return (
    <button
      type="button"
      className="act"
      disabled={busy}
      onClick={picker ? pick : () => setTyping(true)}
    >
      <IconPhone />
      {m(lang, "addPhone")}
    </button>
  );
}
