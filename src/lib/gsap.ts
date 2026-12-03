"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Shared easing/timing so every animation in the app feels like the same hand made it. */
export const MOTION = {
  ease: "power3.out",
  easeInOut: "power2.inOut",
  fast: 0.35,
  base: 0.6,
  slow: 0.9,
  stagger: 0.06,
} as const;

export const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export { gsap, ScrollTrigger, useGSAP };
