import Image from "next/image";

// Picture only: the vendor's free-text trade picks an illustration, no logic depends on it.
const ART: [RegExp, string][] = [
  [/milk|paal|dairy|பால்/i, "milk"],
  [/tailor|stitch|boutique|தையல்/i, "tailor"],
  [/mechanic|bike|garage|repair|service/i, "mechanic"],
  [/tea|coffee|chai|டீ/i, "tea"],
  [/veg|fruit|flower|பூ|காய்/i, "veg"],
  [/barber|salon|hair/i, "barber"],
];

export function artFor(trade: string | undefined) {
  return ART.find(([re]) => re.test(trade ?? ""))?.[1] ?? "shop";
}

/** The trade illustration (public/art/*.webp, cropped from the owner's set). */
export function TradeArt({
  trade,
  className = "",
  priority = false,
}: {
  trade: string | undefined;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={`/art/${artFor(trade)}.webp`}
      alt=""
      width={560}
      height={450}
      priority={priority}
      className={`h-auto select-none ${className}`}
      draggable={false}
    />
  );
}
