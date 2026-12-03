import { ChevronRight } from "@untitledui/icons";
import Link from "next/link";
import { DateBlock, StatusBadge, UserAvatar } from "@/components/app/ui";
import { ROUTES } from "@/constants/routes";
import type { RequestStatus, RequestType } from "@/generated/prisma/enums";
import { formatTime } from "@/utils/date";

export type RequestRowData = {
  id: string;
  type: RequestType;
  status: RequestStatus;
  startsAt: Date;
  endsAt: Date;
  role: "owner" | "requester";
  skill: { name: string };
  swapSkill?: { name: string } | null;
  other: { name: string; avatarUrl: string | null };
};

/** One request in a list: when, what, with whom, status. The whole row opens the request. */
export function RequestRow({ r }: { r: RequestRowData }) {
  const verb = r.type === "SWAP" ? "Swap with" : r.role === "owner" ? "Teaching" : "Learning from";
  return (
    <li>
      <Link href={ROUTES.request(r.id)} className="group flex items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-primary_hover">
        <DateBlock date={r.startsAt} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-primary">
            {r.skill.name}
            {r.swapSkill && <span className="font-medium text-tertiary"> ⇄ {r.swapSkill.name}</span>}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-tertiary">
            <UserAvatar name={r.other.name} src={r.other.avatarUrl} size="xs" />
            {verb} {r.other.name.split(" ")[0]} · {formatTime(r.startsAt)}
          </div>
        </div>
        <StatusBadge status={r.status} />
        <ChevronRight className="size-4 shrink-0 text-fg-quaternary transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}

export function RequestList({ rows, empty }: { rows: RequestRowData[]; empty: React.ReactNode }) {
  if (rows.length === 0) return <>{empty}</>;
  return (
    <ul className="-mx-3 -my-2 flex flex-col">
      {rows.map((r) => (
        <RequestRow key={r.id} r={r} />
      ))}
    </ul>
  );
}
