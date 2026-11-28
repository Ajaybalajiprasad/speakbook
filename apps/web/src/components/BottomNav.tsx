"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";
import { IconAsk, IconGear, IconHome, IconUsers } from "./icons";
import type { Labels } from "@/i18n/types";

const ITEMS: {
  href: string;
  key: "navHome" | "navCustomers" | "navAsk" | "navSettings";
  Icon: typeof IconHome;
}[] = [
  { href: "/", key: "navHome", Icon: IconHome },
  { href: "/customers", key: "navCustomers", Icon: IconUsers },
  { href: "/ask", key: "navAsk", Icon: IconAsk },
  { href: "/settings", key: "navSettings", Icon: IconGear },
];

export function BottomNav() {
  const path = usePathname();
  const { t, en, lang } = useApp();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-bg"
      style={{ height: "var(--nav-h)" }}
    >
      <ul className="mx-auto grid h-full max-w-3xl grid-cols-4">
        {ITEMS.map(({ href, key, Icon }) => {
          const active =
            href === "/"
              ? path === "/" ||
                path.startsWith("/bills") ||
                path.startsWith("/sales")
              : path.startsWith(href);
          return (
            <li key={href} className="min-w-0 overflow-hidden px-0.5">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`nav-item ${active ? "nav-active" : ""}`}
              >
                <Icon />
                <span className="max-w-full text-center px-0.5 text-[12.5px] font-bold leading-tight [overflow-wrap:anywhere]">
                  {t[key as keyof Labels] as string}
                </span>
                {lang !== "en" && (
                  <span className="text-[12px] leading-none opacity-80">
                    {en[key as keyof Labels] as string}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
