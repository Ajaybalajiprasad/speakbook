import type { SVGProps } from "react";

/** One icon family for the app: 24px grid, 2.25 stroke, round caps (see docs/web/DESIGN.md). */
function Icon(props: SVGProps<SVGSVGElement> & { d: string }) {
  const { d, ...rest } = props;
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d={d} />
    </svg>
  );
}

export const IconHome = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" {...p} />
);
export const IconUsers = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M17 4a4 4 0 010 7M22 21v-1a6 6 0 00-4-5.6"
    {...p}
  />
);
export const IconAsk = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M4 4h16v12H9l-5 4V4zM9.5 8.5a2.5 2.5 0 114 2c-.9.6-1.5 1-1.5 2M12 14.5v.01"
    {...p}
  />
);
export const IconGear = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"
    {...p}
  />
);
export const IconMic = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M12 14a3 3 0 003-3V6a3 3 0 00-6 0v5a3 3 0 003 3zM5 11a7 7 0 0014 0M12 18v4"
    {...p}
  />
);
export const IconCheck = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M4 12.5l5 5L20 6.5" {...p} />
);
export const IconUndo = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" {...p} />
);
export const IconChevron = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M9 5l7 7-7 7" {...p} />
);
export const IconBack = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M15 5l-7 7 7 7" {...p} />
);
export const IconSend = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M4 12l16-8-6 16-3-7-7-1z" {...p} />
);
/** Money out to the customer (a sale on credit): arrow up and right. */
export const IconGave = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M7 17L17 7M8 7h9v9" {...p} />
);
/** Money in from the customer (a payment): arrow down and left. */
export const IconGot = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M17 7L7 17M16 17H7V8" {...p} />
);
export const IconPhone = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"
    {...p}
  />
);
export const IconBell = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0" {...p} />
);
export const IconBill = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6" {...p} />
);
export const IconDown = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M5 9l7 7 7-7" {...p} />
);
export const IconUp = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M5 15l7-7 7 7" {...p} />
);
export const IconGlobe = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"
    {...p}
  />
);
export const IconWarn = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M12 3l10 18H2zM12 10v5M12 18v.01" {...p} />
);
export const IconMenu = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M4 6h16M4 12h16M4 18h16" {...p} />
);
export const IconPlusBox = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8"
    {...p}
  />
);
export const IconClock = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2" {...p} />
);
export const IconList = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9 8h6M9 12h6M9 16h4"
    {...p}
  />
);
export const IconCaret = (p: SVGProps<SVGSVGElement>) => (
  <Icon d="M6 9l6 6 6-6" {...p} />
);
export const IconPay = (p: SVGProps<SVGSVGElement>) => (
  <Icon
    d="M9 7a3 3 0 1 0 0 .01M3 20a6 6 0 0 1 12 0M17 4a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6"
    {...p}
  />
);
