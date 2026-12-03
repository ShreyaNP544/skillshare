"use client";

import { type ReactNode, useRef } from "react";
import { gsap, MOTION, prefersReducedMotion, useGSAP } from "@/lib/gsap";

/** Re-mounts on every navigation inside the app, giving each page a soft entrance. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (!ref.current || prefersReducedMotion()) return;
      gsap.from(ref.current, { autoAlpha: 0, y: 8, duration: MOTION.fast, ease: MOTION.ease, clearProps: "all" });
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className="flex flex-col gap-8">
      {children}
    </div>
  );
}
