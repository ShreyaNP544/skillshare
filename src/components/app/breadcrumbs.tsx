"use client";

import { ChevronRight, HomeLine } from "@untitledui/icons";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { ROUTES } from "@/constants/routes";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  matches: "Matches",
  explore: "Explore",
  requests: "Requests",
  availability: "Availability",
  projects: "Projects",
  new: "New",
  skills: "My skills",
  notifications: "Notifications",
  settings: "Settings",
  onboarding: "Welcome",
  admin: "Admin",
  users: "Users",
  reports: "Reports",
  audit: "Audit log",
  u: "People",
};

/** Derived from the URL: /requests/abc → Requests › Details. */
export function Breadcrumbs() {
  const parts = usePathname().split("/").filter(Boolean);
  const crumbs = parts.map((p, i) => {
    const href = `/${parts.slice(0, i + 1).join("/")}`;
    const prev = parts[i - 1];
    const label = LABELS[p] ?? (prev === "u" ? `@${decodeURIComponent(p)}` : prev === "admin" && p === "skills" ? "Skill catalogue" : "Details");
    return { href: p === "u" ? ROUTES.explore : href, label };
  });
  return (
    <ol className="flex items-center gap-1.5 text-sm" aria-label="Breadcrumb">
      <li>
        <Link href={ROUTES.dashboard} aria-label="Dashboard" className="flex rounded-md p-1 text-fg-quaternary transition-colors hover:text-fg-quaternary_hover">
          <HomeLine className="size-4" />
        </Link>
      </li>
      {crumbs.map((c, i) => (
        <Fragment key={c.href + i}>
          <ChevronRight className="size-4 text-fg-quaternary" aria-hidden="true" />
          <li>
            {i === crumbs.length - 1 ? (
              <span aria-current="page" className="rounded-md px-1.5 py-1 font-semibold text-secondary">
                {c.label}
              </span>
            ) : (
              <Link href={c.href} className="rounded-md px-1.5 py-1 font-medium text-tertiary transition-colors hover:text-secondary">
                {c.label}
              </Link>
            )}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
