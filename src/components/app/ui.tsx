import type { FC, ReactNode } from "react";
import { Avatar } from "@/components/base/avatar/avatar";
import { BadgeWithDot } from "@/components/base/badges/badges";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { STATUS_COLOR, STATUS_LABEL } from "@/constants/requests";
import { LEVEL_LABEL, LEVEL_RANK } from "@/constants/skills";
import type { RequestStatus, SkillLevel } from "@/generated/prisma/enums";
import { cx } from "@/utils/cx";
import { initials } from "@/utils/string";

/** Small presentational building blocks shared across pages (server- and client-safe). */

type IconType = FC<{ className?: string }>;

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 flex-col gap-1.5">
        {eyebrow && <p className="text-sm font-semibold text-brand-secondary">{eyebrow}</p>}
        <h1 className="text-display-xs font-semibold tracking-tight text-primary md:text-display-sm">{title}</h1>
        {description && <p className="max-w-2xl text-md text-tertiary">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
  icon,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  icon?: IconType;
}) {
  return (
    <section className={cx("flex flex-col rounded-2xl bg-primary shadow-xs ring-1 ring-secondary", className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-4 px-5 pt-5 md:px-6">
          <div className="flex min-w-0 items-start gap-3">
            {icon && <FeaturedIcon icon={icon} color="gray" theme="modern" size="md" />}
            <div className="flex min-w-0 flex-col gap-0.5">
              {title && <h2 className="text-md font-semibold text-primary">{title}</h2>}
              {description && <p className="text-sm text-tertiary">{description}</p>}
            </div>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </header>
      )}
      <div className={cx("flex-1 p-5 md:p-6", (title || actions) && "pt-4 md:pt-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function UserAvatar({ name, src, size = "md", className }: { name: string; src?: string | null; size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl"; className?: string }) {
  return <Avatar size={size} src={src ?? undefined} alt={name} initials={initials(name)} className={className} />;
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <BadgeWithDot type="modern" size="sm" color={STATUS_COLOR[status]}>
      {STATUS_LABEL[status]}
    </BadgeWithDot>
  );
}

/** Four small bars: a quiet way to show Beginner → Expert without a rainbow of badges. */
export function LevelMeter({ level, className }: { level: SkillLevel; className?: string }) {
  const rank = LEVEL_RANK[level];
  return (
    <span className={cx("inline-flex items-end gap-[2px]", className)} role="img" aria-label={LEVEL_LABEL[level]} title={LEVEL_LABEL[level]}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={cx("w-[3px] rounded-full", i <= rank ? "bg-fg-brand-primary" : "bg-quaternary")} style={{ height: 4 + i * 2 }} />
      ))}
    </span>
  );
}

export function SkillBadge({ name, level, pending, size = "md" }: { name: string; level?: SkillLevel; pending?: boolean; size?: "sm" | "md" }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-lg bg-primary font-medium whitespace-nowrap text-secondary shadow-xs ring-1 ring-primary ring-inset",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
      )}
    >
      {name}
      {level && <LevelMeter level={level} />}
      {pending && <span className="text-xs text-warning-primary">pending</span>}
    </span>
  );
}

export function Stars({ value, count, size = "sm" }: { value: number | null; count?: number; size?: "sm" | "md" }) {
  if (value === null) return <span className={cx("text-tertiary", size === "sm" ? "text-sm" : "text-md")}>New</span>;
  return (
    <span className={cx("inline-flex items-center gap-1 font-semibold text-secondary tabular-nums", size === "sm" ? "text-sm" : "text-md")}>
      <svg viewBox="0 0 20 20" className={size === "sm" ? "size-4" : "size-5"} aria-hidden="true">
        <path d="M10 1.5l2.6 5.3 5.9.9-4.25 4.1 1 5.85L10 14.9l-5.25 2.75 1-5.85L1.5 7.7l5.9-.9L10 1.5z" fill="#FDB022" />
      </svg>
      {value.toFixed(1)}
      {count !== undefined && <span className="font-normal text-tertiary">({count})</span>}
    </span>
  );
}

export function MetricCard({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon: IconType }) {
  return (
    <div className="flex flex-col gap-5 rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-tertiary">{label}</span>
        <FeaturedIcon icon={icon} color="gray" theme="modern" size="sm" />
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-display-sm font-semibold tracking-tight text-primary tabular-nums">{value}</span>
        {hint && <span className="text-sm text-tertiary">{hint}</span>}
      </div>
    </div>
  );
}

/** Back-compat alias used by admin pages. */
export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary">
      <span className="text-sm font-medium text-tertiary">{label}</span>
      <span className="text-display-sm font-semibold tracking-tight text-primary tabular-nums">{value}</span>
      {hint && <span className="text-sm text-tertiary">{hint}</span>}
    </div>
  );
}

export function EmptyNote({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: IconType }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl bg-secondary_alt px-6 py-10 text-center">
      {icon && <FeaturedIcon icon={icon} color="gray" theme="modern" size="md" />}
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-primary">{title}</p>
        {description && <p className="mx-auto max-w-xs text-sm text-tertiary">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/** Calendar tile: "DEC / 03". */
export function DateBlock({ date, className }: { date: Date | string; className?: string }) {
  const d = new Date(date);
  return (
    <span className={cx("flex w-12 shrink-0 flex-col overflow-hidden rounded-lg text-center ring-1 ring-secondary", className)}>
      <span className="bg-secondary py-0.5 text-[10px] font-semibold tracking-wider text-tertiary uppercase">{d.toLocaleString("en-US", { month: "short" })}</span>
      <span className="bg-primary py-1 text-lg leading-6 font-semibold text-primary tabular-nums">{d.getDate()}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-lg bg-tertiary", className)} />;
}

/** Generic Suspense fallback for a page body. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}
