"use client";

import { useEffect, useRef } from "react";

/** Debounces a callback (e.g. search-as-you-type → URL update). */
export function useDebouncedCallback<A extends unknown[]>(
  fn: (...args: A) => void,
  delay = 350,
) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  return (...args: A) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => latest.current(...args), delay);
  };
}
