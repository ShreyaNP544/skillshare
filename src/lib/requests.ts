import "server-only";
import { ACTIVE_STATUSES, AUTO_COMPLETE_HOURS } from "@/constants/requests";
import type { RequestStatus } from "@/generated/prisma/enums";
import { notify } from "@/lib/notify";
import { prisma, type Tx } from "@/lib/prisma";

export type Participant = "owner" | "requester";

/**
 * Who may move a request from one status to another. Anything not listed is forbidden.
 * The server checks this table on every action; the UI only reads it to decide which
 * buttons to show.
 */
export const TRANSITIONS: Record<
  string,
  { to: RequestStatus; by: Participant[] }[]
> = {
  REQUESTED: [
    { to: "ACCEPTED", by: ["owner"] },
    { to: "DECLINED", by: ["owner"] },
    { to: "CANCELLED", by: ["requester"] },
  ],
  ACCEPTED: [
    { to: "SCHEDULED", by: ["owner", "requester"] },
    { to: "CANCELLED", by: ["owner", "requester"] },
  ],
  SCHEDULED: [
    { to: "COMPLETED", by: ["owner", "requester"] },
    { to: "CANCELLED", by: ["owner", "requester"] },
    { to: "NO_SHOW", by: ["owner", "requester"] },
  ],
};

export const canTransition = (
  from: RequestStatus,
  to: RequestStatus,
  role: Participant,
) =>
  TRANSITIONS[from]?.some((t) => t.to === to && t.by.includes(role)) ?? false;

export const participantRole = (
  req: { ownerId: string; requesterId: string },
  userId: string,
): Participant | null =>
  req.ownerId === userId
    ? "owner"
    : req.requesterId === userId
      ? "requester"
      : null;

export async function recordEvent(
  tx: Tx,
  requestId: string,
  actorId: string | null,
  from: RequestStatus | null,
  to: RequestStatus,
  note?: string,
) {
  await tx.requestEvent.create({
    data: { requestId, actorId, fromStatus: from, toStatus: to, note },
  });
}

/**
 * Time-based transitions, applied lazily whenever request data is read (no cron needed):
 *  - REQUESTED whose slot has started → EXPIRED
 *  - SCHEDULED marked complete by one side, unconfirmed for 48h → COMPLETED
 */
export async function sweepRequests() {
  const now = new Date();
  const autoCompleteBefore = new Date(
    now.getTime() - AUTO_COMPLETE_HOURS * 3600_000,
  );

  const [toExpire, toComplete] = await Promise.all([
    prisma.sessionRequest.findMany({
      where: { status: "REQUESTED", startsAt: { lte: now } },
      select: { id: true, requesterId: true },
    }),
    prisma.sessionRequest.findMany({
      where: {
        status: "SCHEDULED",
        completionMarkedAt: { lte: autoCompleteBefore },
      },
      select: { id: true, ownerId: true, requesterId: true },
    }),
  ]);
  if (toExpire.length === 0 && toComplete.length === 0) return;

  await prisma.$transaction(async (tx) => {
    if (toExpire.length) {
      const ids = toExpire.map((r) => r.id);
      const { count } = await tx.sessionRequest.updateMany({
        where: { id: { in: ids }, status: "REQUESTED" },
        data: { status: "EXPIRED" },
      });
      if (count) {
        await tx.requestEvent.createMany({
          data: ids.map((requestId) => ({
            requestId,
            fromStatus: "REQUESTED" as const,
            toStatus: "EXPIRED" as const,
            note: "No answer before the slot started",
          })),
        });
        await notify(
          tx,
          toExpire.map((r) => ({
            userId: r.requesterId,
            type: "request.expired",
            title: "A request expired without an answer",
            link: `/requests/${r.id}`,
          })),
        );
      }
    }
    if (toComplete.length) {
      const ids = toComplete.map((r) => r.id);
      const { count } = await tx.sessionRequest.updateMany({
        where: { id: { in: ids }, status: "SCHEDULED" },
        data: { status: "COMPLETED", completedAt: now },
      });
      if (count) {
        await tx.requestEvent.createMany({
          data: ids.map((requestId) => ({
            requestId,
            fromStatus: "SCHEDULED" as const,
            toStatus: "COMPLETED" as const,
            note: `Auto-completed after ${AUTO_COMPLETE_HOURS}h`,
          })),
        });
        await notify(
          tx,
          toComplete.flatMap((r) =>
            [r.ownerId, r.requesterId].map((userId) => ({
              userId,
              type: "request.completed",
              title: "Session completed. Leave feedback!",
              link: `/requests/${r.id}`,
            })),
          ),
        );
      }
    }
  });
}

/** True if either user has blocked the other. */
export async function isBlockedBetween(a: string, b: string, tx: Tx = prisma) {
  const n = await tx.block.count({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
  });
  return n > 0;
}

/** The user's time is taken during [start, end): teaching a booked slot or an active request. */
export async function hasTimeConflict(
  tx: Tx,
  userId: string,
  startsAt: Date,
  endsAt: Date,
  excludeRequestId?: string,
) {
  const n = await tx.sessionRequest.count({
    where: {
      id: excludeRequestId ? { not: excludeRequestId } : undefined,
      status: { in: ACTIVE_STATUSES },
      OR: [
        { requesterId: userId },
        { ownerId: userId, status: { in: ["ACCEPTED", "SCHEDULED"] } },
      ],
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
    },
  });
  return n > 0;
}
