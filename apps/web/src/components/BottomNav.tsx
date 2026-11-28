"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { m } from "@/i18n/more";
import { useApp } from "./AppProvider";
import { IconGear, IconHome, IconList, IconUsers } from "./icons";

/** Floating rounded bar: Home, Customers, Entries, Settings. Ask lives on Home's quick actions. */
export function BottomNav() {
  const path = usePathname();
  const { t, lang } = useApp();
  const items = [
    {
      href: "/",
      label: t.navHome,
      Icon: IconHome,
      active:
        path === "/" || path.startsWith("/bills") || path.startsWith("/ask"),
    },
    {
      href: "/customers",
      label: t.navCustomers,
      Icon: IconUsers,
      active: path.startsWith("/customers"),
    },
    {
      href: "/sales",
      label: m(lang, "navEntries"),
      Icon: IconList,
      active: path.startsWith("/sales") || path.startsWith("/entry"),
    },
    {
      href: "/settings",
      label: t.navSettings,
      Icon: IconGear,
      active: path.startsWith("/settings") || path.startsWith("/business"),
    },
  ];
  return (
    <nav
      className="fixed inset-x-3 bottom-3 z-30 mx-auto max-w-3xl rounded-[1.75rem] border border-line bg-bg shadow-[0_12px_32px_-12px_rgb(30_27_75/0.3)]"
      style={{ height: "calc(var(--nav-h) - 20px)" }}
    >
      <ul className="grid h-full grid-cols-4 p-1.5">
        {items.map(({ href, label, Icon, active }) => (
          <li key={href} className="min-w-0">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-full flex-col items-center justify-center gap-1 rounded-[1.35rem] px-1 ${active ? "bg-lav text-action" : "text-muted"}`}
            >
              <Icon width={26} height={26} />
              <span className="max-w-full text-center text-[12.5px] font-bold leading-tight [overflow-wrap:anywhere]">
                {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
