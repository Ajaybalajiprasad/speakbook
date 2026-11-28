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
