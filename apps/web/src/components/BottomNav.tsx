"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";
import { IconAsk, IconGear, IconHome, IconMic, IconUsers } from "./icons";
import type { Labels } from "@/i18n/types";

type NavKey = "navHome" | "navCustomers" | "navAsk" | "navSettings";
interface NavItem {
  href: string;
  key: NavKey;
  Icon: typeof IconHome;
}

const LEFT: NavItem[] = [
  { href: "/", key: "navHome", Icon: IconHome },
  { href: "/customers", key: "navCustomers", Icon: IconUsers },
];
const RIGHT: NavItem[] = [
  { href: "/ask", key: "navAsk", Icon: IconAsk },
  { href: "/settings", key: "navSettings", Icon: IconGear },
];

/** Pages that own the mic: their MicDock sits in the centre slot. */
const hasMic = (path: string) => path === "/" || path.startsWith("/ask");

/** Glass bar: two items each side of the voice orb. */
export function BottomNav() {
  const path = usePathname();
  const { t } = useApp();

  const item = ({ href, key, Icon }: NavItem) => {
    const active =
      href === "/"
        ? path === "/" || path.startsWith("/bills") || path.startsWith("/sales")
        : path.startsWith(href);
    return (
      <li key={href} className="min-w-0 overflow-hidden px-0.5">
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={`nav-item ${active ? "nav-active" : ""}`}
        >
          <span className="nav-pill">
            <Icon />
          </span>
          <span className="max-w-full px-0.5 text-center text-[12.5px] font-bold leading-tight [overflow-wrap:anywhere]">
            {t[key as keyof Labels] as string}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg shadow-[0_-8px_24px_-16px_rgb(30_27_75/0.25)]"
      style={{ height: "var(--nav-h)" }}
    >
      <ul className="mx-auto grid h-full max-w-3xl grid-cols-5">
        {LEFT.map(item)}
        <li className="relative flex justify-center" aria-hidden={hasMic(path)}>
          {!hasMic(path) && (
            <Link
              href="/"
              aria-label={t.pressAndSpeak}
              className="mic-mini absolute -top-6"
            >
              <IconMic width={28} height={28} />
            </Link>
          )}
        </li>
        {RIGHT.map(item)}
      </ul>
    </nav>
  );
}
