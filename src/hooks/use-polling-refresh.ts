"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-fetches the current server-rendered page every `ms` while the tab is visible (e.g. chat). */
export function usePollingRefresh(ms = 10_000, enabled = true) {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, ms);
    return () => clearInterval(id);
  }, [ms, enabled, router]);
}
