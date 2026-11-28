"use client";

import { animate, spring, stagger } from "animejs";
import { type RefObject, useEffect, useRef } from "react";

/** Users who ask the OS for less motion get none. */
const still = () =>
  typeof matchMedia !== "undefined" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A screen's children rise in one after another, on mount and whenever `key` changes. */
export function useEnter<T extends HTMLElement>(
  key?: string,
): RefObject<T | null> {
  const ref = useRef<T>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` replays the entrance on a new step
  useEffect(() => {
    const el = ref.current;
    if (!el || still()) return;
    const a = animate(el.children, {
      opacity: [0, 1],
      y: [16, 0],
      delay: stagger(55),
      duration: 420,
      ease: "outCubic",
    });
    return () => {
      a.revert();
    };
  }, [key]);
  return ref;
}

/** A small spring pop for something that just appeared (a check badge, a result card). */
export function usePop<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || still()) return;
    const a = animate(el, {
      scale: [0.7, 1],
      opacity: [0, 1],
      ease: spring({ bounce: 0.45, duration: 420 }),
    });
    return () => {
      a.revert();
    };
  }, []);
  return ref;
}

/** idle: inviting a press; listening: held; off: busy (parsing, asking). */
export type MicMode = "idle" | "listening" | "off";

/**
 * Motion around the mic. Idle: a lavender ring pulses out slowly, inviting a
 * press. Listening: the button springs up and a pink ring breathes fast.
 * Put `micRef` on the `.mic` button and `ringRef` on the `.mic-ring` span after it.
 */
export function useMicMotion(mode: MicMode) {
  const micRef = useRef<HTMLButtonElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const mic = micRef.current;
    const ring = ringRef.current;
    if (!mic || !ring || still()) return;
    if (mode === "listening") {
      animate(mic, {
        scale: 1.06,
        ease: spring({ bounce: 0.5, duration: 350 }),
      });
      const breath = animate(ring, {
        opacity: [0.95, 0.45],
        scale: [1, 1.18],
        duration: 650,
        loop: true,
        alternate: true,
        ease: "inOutSine",
      });
      return () => {
        breath.pause();
      };
    }
    animate(mic, { scale: 1, ease: spring({ bounce: 0.3, duration: 300 }) });
    if (mode === "off") {
      animate(ring, { opacity: 0, duration: 200, ease: "outQuad" });
      return;
    }
    const pulse = animate(ring, {
      opacity: [0.9, 0],
      scale: [0.95, 1.45],
      duration: 1800,
      loop: true,
      ease: "outCubic",
    });
    return () => {
      pulse.pause();
    };
  }, [mode]);
  return { micRef, ringRef };
}

/** Voice bars: a slow sway while idle, a fast bounce while listening, still when off. */
export function useWave(mode: MicMode) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || mode === "off" || still()) return;
    const fast = mode === "listening";
    const a = animate(el.children, {
      scaleY: fast ? [0.45, 1.1] : [0.55, 0.85],
      delay: stagger(fast ? 80 : 130),
      duration: fast ? 420 : 950,
      loop: true,
      alternate: true,
      ease: "inOutSine",
    });
    return () => {
      a.revert();
    };
  }, [mode]);
  return ref;
}
