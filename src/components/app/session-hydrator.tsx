"use client";

import { useEffect } from "react";
import { type ClientUser, type NotificationPreview, useSessionStore } from "@/stores/session-store";

/** Pushes the server-verified session and badge counts into the client store on every server render. */
export function SessionHydrator(props: { user: ClientUser | null; unread: number; incoming: number; preview: NotificationPreview[] }) {
  const setSession = useSessionStore((s) => s.setSession);
  const key = JSON.stringify(props);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` captures every prop by value
  useEffect(() => {
    setSession(props);
  }, [key, setSession]);
  return null;
}
