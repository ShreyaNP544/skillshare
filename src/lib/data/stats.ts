import "server-only";
import { cache } from "react";
import { FEEDBACK_WINDOW_DAYS, LATE_CANCEL_HOURS } from "@/constants/requests";
import { prisma } from "@/lib/prisma";
import type { Signals } from "@/lib/recommendation/graph";
import { addDays } from "@/utils/date";

export type UserStats = Signals & {
  completed: number;
  taught: number;
  learned: number;
  lateCancels: number;
  noShows: number;
  hoursShared: number;
};

const empty = (): UserStats => ({
  ratingAvg: null,
  ratingCount: 0,
  reliability: 1,
  openSlots: 0,
  completed: 0,
  taught: 0,
  learned: 0,
  lateCancels: 0,
  noShows: 0,
  hoursShared: 0,
});

/**
 * Feedback is blind: it only counts (and shows) once both sides submitted,
 * or the feedback window has closed.
 */
export const isFeedbackRevealed = (
  feedbackCountOnRequest: number,
  completedAt: Date | null,
) =>
  feedbackCountOnRequest >= 2 ||
  (completedAt !== null &&
    completedAt < addDays(new Date(), -FEEDBACK_WINDOW_DAYS));

/** Ratings, reliability, open slots and session counts. `ids` omitted = everyone. Memoised per render. */
export const getUserStats = cache(
  async (ids?: string[]): Promise<Map<string, UserStats>> => {
    const now = new Date();
    const userFilter = ids ? { in: ids } : undefined;
    const [feedback, completed, cancels, noShows, slots] = await Promise.all([
      prisma.feedback.findMany({
        where: { hidden: false, subjectId: userFilter },
        select: {
          subjectId: true,
          rating: true,
          request: {
            select: {
              completedAt: true,
              _count: { select: { feedback: true } },
            },
          },
        },
      }),
      prisma.sessionRequest.findMany({
        where: {
          status: "COMPLETED",
          ...(ids
            ? { OR: [{ ownerId: userFilter }, { requesterId: userFilter }] }
            : {}),
        },
        select: {
          ownerId: true,
          requesterId: true,
          startsAt: true,
          endsAt: true,
        },
      }),
      prisma.requestEvent.findMany({
        where: {
          toStatus: "CANCELLED",
          fromStatus: { in: ["ACCEPTED", "SCHEDULED"] },
          actorId: userFilter ?? { not: null },
        },
        select: {
          actorId: true,
          createdAt: true,
          request: { select: { startsAt: true } },
        },
      }),
      prisma.requestEvent.findMany({
        where: { toStatus: "NO_SHOW" },
        select: {
          actorId: true,
          request: { select: { ownerId: true, requesterId: true } },
        },
      }),
      prisma.slot.groupBy({
        by: ["ownerId"],
        where: {
          status: "OPEN",
          startsAt: { gt: now, lt: addDays(now, 14) },
          ownerId: userFilter,
        },
        _count: true,
      }),
    ]);

    const stats = new Map<string, UserStats>();
    const get = (id: string) => {
      let s = stats.get(id);
      if (!s) stats.set(id, (s = empty()));
      return s;
    };

    const ratingSums = new Map<string, number>();
    for (const f of feedback) {
      if (!isFeedbackRevealed(f.request._count.feedback, f.request.completedAt))
        continue;
      const s = get(f.subjectId);
      s.ratingCount++;
      ratingSums.set(
        f.subjectId,
        (ratingSums.get(f.subjectId) ?? 0) + f.rating,
      );
    }
    for (const [id, sum] of ratingSums)
      get(id).ratingAvg = sum / get(id).ratingCount;

    for (const r of completed) {
      const hours = (r.endsAt.getTime() - r.startsAt.getTime()) / 3600_000;
      const owner = get(r.ownerId);
      owner.completed++;
      owner.taught++;
      owner.hoursShared += hours;
      const learner = get(r.requesterId);
      learner.completed++;
      learner.learned++;
    }
    for (const c of cancels) {
      if (
        c.actorId &&
        c.request.startsAt.getTime() - c.createdAt.getTime() <
          LATE_CANCEL_HOURS * 3600_000
      )
        get(c.actorId).lateCancels++;
    }
    for (const n of noShows) {
      // The person who did NOT report it is the one who didn't show.
      const absent =
        n.actorId === n.request.ownerId
          ? n.request.requesterId
          : n.request.ownerId;
      get(absent).noShows++;
    }
    for (const s of slots) get(s.ownerId).openSlots = s._count;

    for (const s of stats.values()) {
      // Laplace-smoothed: one late cancel on day one doesn't tank a new user.
      s.reliability =
        (s.completed + 1) /
        (s.completed + 1 + 2 * s.lateCancels + 3 * s.noShows);
      s.hoursShared = Math.round(s.hoursShared * 10) / 10;
    }
    if (ids) for (const id of ids) get(id);
    return stats;
  },
);

export type Badge = {
  label: string;
  color: "success" | "brand" | "warning" | "blue" | "purple";
};

export function badgesFor(s: UserStats | undefined): Badge[] {
  if (!s) return [];
  const out: Badge[] = [];
  if (s.completed >= 3 && s.reliability >= 0.9)
    out.push({ label: "Highly reliable", color: "success" });
  if (s.ratingCount >= 3 && (s.ratingAvg ?? 0) >= 4.7)
    out.push({ label: "Top rated", color: "purple" });
  if (s.taught >= 10)
    out.push({ label: "10+ sessions taught", color: "brand" });
  else if (s.taught >= 1) out.push({ label: "Mentor", color: "blue" });
  if (s.completed >= 1 && s.completed < 3)
    out.push({ label: "First sessions done", color: "blue" });
  if (s.completed >= 3 && s.reliability < 0.6)
    out.push({ label: "Often cancels", color: "warning" });
  return out;
}
