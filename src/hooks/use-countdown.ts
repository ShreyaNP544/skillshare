"use client";

import { useEffect, useState } from "react";

/** Seconds remaining, ticking down once per second. `restart(n)` starts a new countdown. */
export function useCountdown(initialSeconds = 0) {
  const [remaining, setRemaining] = useState(initialSeconds);

  useEffect(() => {
    if (remaining <= 0) return;
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining]);

  return { remaining, isRunning: remaining > 0, restart: setRemaining };
}
