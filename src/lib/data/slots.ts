import "server-only";
import { prisma } from "@/lib/prisma";
import { sweepRequests } from "@/lib/requests";
import { addDays } from "@/utils/date";

export type SlotState = "OPEN" | "HELD" | "BOOKED" | "PAST" | "CANCELLED";

/** The owner's slots from the last week onward, with the derived Held / Past states. */
export async function getOwnSlots(userId: string) {
  await sweepRequests();
  const now = new Date();
  const slots = await prisma.slot.findMany({
    where: { ownerId: userId, endsAt: { gt: addDays(now, -7) } },
    orderBy: { startsAt: "asc" },
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      format: true,
      location: true,
      status: true,
      offerId: true,
      recurrenceGroupId: true,
      offer: { select: { skill: { select: { name: true } } } },
      requests: {
        where: {
          status: { in: ["REQUESTED", "ACCEPTED", "SCHEDULED", "COMPLETED"] },
        },
        select: {
          id: true,
          status: true,
          requester: { select: { name: true } },
        },
      },
    },
  });
  return slots.map((s) => {
    const pending = s.requests.filter((r) => r.status === "REQUESTED");
    const booking = s.requests.find((r) => r.status !== "REQUESTED") ?? null;
    const state: SlotState =
      s.status === "CANCELLED"
        ? "CANCELLED"
        : s.endsAt <= now
          ? "PAST"
          : s.status === "BOOKED"
            ? "BOOKED"
            : pending.length
              ? "HELD"
              : "OPEN";
    return { ...s, state, pendingCount: pending.length, booking };
  });
}

export type OwnSlot = Awaited<ReturnType<typeof getOwnSlots>>[number];
