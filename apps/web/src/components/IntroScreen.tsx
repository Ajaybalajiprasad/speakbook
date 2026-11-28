"use client";

import Image from "next/image";
import Link from "next/link";
import { useEnter } from "@/motion/anim";

const ICONS = [
  ["i-sew", "Tailor"],
  ["i-shop", "Shop"],
  ["i-tools", "Mechanic"],
  ["i-tea", "Tea stall"],
  ["i-veg", "Vegetables"],
] as const;

/** SpeakBook's sound-bar mark; also used on the language screen. */
export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <span
        className="flex size-9 items-center justify-center rounded-xl text-white"
        style={{ background: "var(--voice)" }}
        aria-hidden="true"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 44 44"
          fill="currentColor"
          aria-hidden="true"
        >
          {[
            [6, 16, 12],
            [13, 11, 22],
            [20, 6, 32],
            [27, 12, 20],
            [34, 17, 10],
          ].map(([x, y, h]) => (
            <rect key={x} x={x} y={y} width="4.5" height={h} rx="2.25" />
          ))}
        </svg>
      </span>
      <span className="text-xl font-extrabold tracking-tight text-ink">
        Speak<span className="text-action">Book</span>
      </span>
    </span>
  );
}

/** First open, before the language is chosen. One screen, no scrolling; the button sits in thumb reach. */
export function IntroScreen() {
  const enter = useEnter<HTMLElement>();
  return (
    <main
      ref={enter}
      className="mx-auto flex h-dvh w-full max-w-md flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5"
    >
      <header>
        <Wordmark />
      </header>

      <div className="relative my-5 min-h-0 flex-1 overflow-hidden rounded-[2rem] bg-lav">
        <Image
          src="/art/intro/hero.webp"
          alt="A shopkeeper speaking into his phone at his stall"
          fill
          priority
          sizes="(max-width: 448px) 100vw, 400px"
          className="object-contain object-bottom px-3 pt-6"
        />
      </div>

      <section>
        <h1 className="text-[2rem] font-extrabold leading-[1.1] tracking-tight text-ink">
          Your voice.
          <br />
          Your business.
        </h1>
        <p className="mt-3 text-lg leading-snug text-muted">
          Speak in your language. SpeakBook keeps your sales, credit and orders.
        </p>
        <ul className="mt-4 flex gap-2" aria-label="For every trade">
          {ICONS.map(([src, label]) => (
            <li key={src}>
              <Image
                src={`/art/intro/${src}.webp`}
                alt={label}
                width={110}
                height={110}
                className="size-11"
              />
            </li>
          ))}
        </ul>
        <Link
          href="/onboarding/language"
          className="btn btn-solid btn-lg mt-6 w-full text-xl"
        >
          Get started
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      </section>
    </main>
  );
}
