"use client";

import { type ElementType, type ReactNode, useRef } from "react";
import { gsap, MOTION, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { cx } from "@/utils/cx";

type Props = {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  /** Animate direct children one after another instead of the wrapper as a whole. */
  stagger?: boolean;
  /** Start when scrolled into view instead of on mount. */
  onScroll?: boolean;
  delay?: number;
  y?: number;
};

/**
 * Fade-and-rise entrance. Content is visible without JS (no flash of hidden content):
 * GSAP only animates *from* an offset state once it's running.
 */
export function Reveal({ children, className, as: Tag = "div", stagger, onScroll, delay = 0, y = 14 }: Props) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      if (!ref.current || prefersReducedMotion()) return;
      const targets = stagger ? Array.from(ref.current.children) : ref.current;
      gsap.from(targets, {
        autoAlpha: 0,
        y,
        duration: MOTION.base,
        ease: MOTION.ease,
        delay,
        stagger: stagger ? MOTION.stagger : 0,
        clearProps: "transform,opacity,visibility",
        scrollTrigger: onScroll ? { trigger: ref.current, start: "top 85%", once: true } : undefined,
      });
    },
    { scope: ref },
  );
  return (
    <Tag ref={ref} className={cx(className)}>
      {children}
    </Tag>
  );
}
