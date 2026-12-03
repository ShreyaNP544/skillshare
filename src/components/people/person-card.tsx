import { ArrowUpRight, Calendar } from "@untitledui/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { SkillBadge, Stars, UserAvatar } from "@/components/app/ui";
import { ROUTES } from "@/constants/routes";
import type { SkillLevel } from "@/generated/prisma/enums";
import { cx } from "@/utils/cx";
import { formatDate, formatTime } from "@/utils/date";

export type PersonCardData = {
  name: string;
  username: string;
  avatarUrl: string | null;
  department: string | null;
  year: number | null;
  skills: { name: string; level?: SkillLevel }[];
  rating: number | null;
  ratingCount: number;
  nextSlot: Date | null;
};

/** Search/match result card. Deliberately has no contact details. The whole card opens the profile. */
export function PersonCard({ p, highlight, footer, badge }: { p: PersonCardData; highlight?: ReactNode; footer?: ReactNode; badge?: ReactNode }) {
  const shown = p.skills.slice(0, 3);
  const more = p.skills.length - shown.length;
  return (
    <article className="group relative flex h-full flex-col rounded-2xl bg-primary shadow-xs ring-1 ring-secondary transition-all duration-300 ease-premium hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex flex-1 flex-col gap-5 p-5">
        <div className="flex items-start gap-3.5">
          <UserAvatar name={p.name} src={p.avatarUrl} size="lg" />
          <div className="min-w-0 flex-1 pt-0.5">
            <h3 className="truncate text-md font-semibold text-primary">
              <Link href={ROUTES.profile(p.username)} className="outline-hidden after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-brand">
                {p.name}
              </Link>
            </h3>
            <p className="truncate text-sm text-tertiary">{[p.department, p.year ? `Year ${p.year}` : null].filter(Boolean).join(" · ") || `@${p.username}`}</p>
          </div>
          {badge ?? <ArrowUpRight className="size-5 shrink-0 text-fg-quaternary opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />}
        </div>
        {highlight}
        <div className="flex flex-wrap gap-1.5">
          {shown.map((s) => (
            <SkillBadge key={s.name} name={s.name} level={s.level} size="sm" />
          ))}
          {more > 0 && <span className="self-center px-1 text-xs font-medium text-tertiary">+{more} more</span>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-secondary px-5 py-3.5">
        <Stars value={p.rating} count={p.ratingCount} />
        <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", p.nextSlot ? "bg-brand-primary_alt text-brand-secondary" : "bg-secondary text-tertiary")}>
          <Calendar className="size-3.5" />
          {p.nextSlot ? `${formatDate(p.nextSlot)} · ${formatTime(p.nextSlot)}` : "No open slots"}
        </span>
      </div>
      {footer && <div className="relative z-10 px-5 pb-5">{footer}</div>}
    </article>
  );
}
