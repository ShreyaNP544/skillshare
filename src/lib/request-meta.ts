import "server-only";
import { headers } from "next/headers";

export async function requestMeta() {
  const h = await headers();
  return {
    ip:
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      h.get("x-real-ip") ||
      "local",
    userAgent: h.get("user-agent"),
  };
}

/** Only same-site relative paths, so `?next=` can't be used as an open redirect. */
export const safeNextPath = (
  next: string | undefined | null,
  fallback: string,
) =>
  next &&
  next.startsWith("/") &&
  !next.startsWith("//") &&
  !next.startsWith("/\\")
    ? next
    : fallback;
