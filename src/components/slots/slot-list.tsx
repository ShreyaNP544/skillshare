"use client";

import { MarkerPin01, Monitor01, Trash01 } from "@untitledui/icons";
import Link from "next/link";
import { deleteSlot } from "@/actions/slots";
import { EmptyNote } from "@/components/app/ui";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";
import { useServerAction } from "@/hooks/use-server-action";
import { formatDate, formatTime, startOfDayKey } from "@/utils/date";

export type SlotRow = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  format: "ONLINE" | "IN_PERSON" | "BOTH";
  location: string | null;
  state: "OPEN" | "HELD" | "BOOKED" | "PAST" | "CANCELLED";
  pendingCount: number;
  recurrenceGroupId: string | null;
  offer: { skill: { name: string } } | null;
  booking: { id: string; status: string; requester: { name: string } } | null;
};

const STATE = {
  OPEN: { label: "Open", color: "success" },
  HELD: { label: "Requested", color: "warning" },
  BOOKED: { label: "Booked", color: "brand" },
  PAST: { label: "Past", color: "gray" },
  CANCELLED: { label: "Removed", color: "gray" },
} as const;

/** Slots grouped by day, like a simple agenda calendar. */
export function SlotList({ slots }: { slots: SlotRow[] }) {
  const remove = useServerAction(deleteSlot);
  const visible = slots.filter((s) => s.state !== "CANCELLED");
  if (!visible.length)
    return (
      <EmptyNote
        title="No slots yet"
        description="Publish a slot above so people can request a session with you."
      />
    );

  const days = new Map<string, SlotRow[]>();
  for (const s of visible) {
    const key = startOfDayKey(s.startsAt);
    days.set(key, [...(days.get(key) ?? []), s]);
  }

  return (
    <div className="flex flex-col gap-6">
      {[...days.values()].map((list) => (
        <section
          key={startOfDayKey(list[0].startsAt)}
          className="flex flex-col gap-2"
        >
          <h3 className="text-sm font-semibold text-tertiary uppercase">
            {formatDate(list[0].startsAt)}
          </h3>
          <ul className="flex flex-col divide-y divide-secondary rounded-xl bg-primary ring-1 ring-secondary">
            {list.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="w-36 text-md font-semibold text-primary">
                  {formatTime(s.startsAt)} – {formatTime(s.endsAt)}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="inline-flex items-center gap-1.5 text-sm text-secondary">
                    {s.format === "IN_PERSON" ? (
                      <MarkerPin01 className="size-4" />
                    ) : (
                      <Monitor01 className="size-4" />
                    )}
                    {s.location ??
                      (s.format === "IN_PERSON" ? "In person" : "Online")}
                    {s.offer && (
                      <span className="text-tertiary">
                        · {s.offer.skill.name} only
                      </span>
                    )}
                    {s.recurrenceGroupId && (
                      <span className="text-tertiary">· weekly</span>
                    )}
                  </span>
                  {s.booking && (
                    <Link
                      href={ROUTES.request(s.booking.id)}
                      className="text-sm font-medium text-brand-secondary hover:underline"
                    >
                      With {s.booking.requester.name}
                    </Link>
                  )}
                  {s.state === "HELD" && (
                    <Link
                      href={ROUTES.requests}
                      className="text-sm font-medium text-brand-secondary hover:underline"
                    >
                      {s.pendingCount} pending{" "}
                      {s.pendingCount === 1 ? "request" : "requests"}
                    </Link>
                  )}
                </div>
                <Badge type="pill-color" size="sm" color={STATE[s.state].color}>
                  {STATE[s.state].label}
                </Badge>
                {(s.state === "OPEN" || s.state === "HELD") && (
                  <Button
                    color="tertiary"
                    size="sm"
                    iconLeading={Trash01}
                    aria-label="Remove slot"
                    isLoading={remove.isPending}
                    onClick={() => remove.run(s.id)}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
