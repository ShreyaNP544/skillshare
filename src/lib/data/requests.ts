import "server-only";
import { notFound } from "next/navigation";
import {
  ACTIVE_STATUSES,
  CONTACT_STATUSES,
  FEEDBACK_WINDOW_DAYS,
} from "@/constants/requests";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { canTransition, participantRole, sweepRequests } from "@/lib/requests";
import { addDays } from "@/utils/date";
import { getUserStats, isFeedbackRevealed } from "./stats";

const personSelect = {
  id: true,
  name: true,
  username: true,
  avatarUrl: true,
} as const;

const listSelect = {
  id: true,
  type: true,
  status: true,
  startsAt: true,
  endsAt: true,
  message: true,
  createdAt: true,
  ownerId: true,
  requesterId: true,
  completionMarkedById: true,
  meetingDetails: true,
  slot: { select: { location: true, format: true } },
  skill: { select: { name: true } },
  swapSkill: { select: { name: true } },
  owner: { select: personSelect },
  requester: { select: personSelect },
} satisfies Prisma.SessionRequestSelect;

export type RequestBox = "incoming" | "outgoing" | "upcoming" | "history";

export async function listRequests(userId: string, box: RequestBox) {
  await sweepRequests();
  const where: Prisma.SessionRequestWhereInput =
    box === "incoming"
      ? { ownerId: userId, status: "REQUESTED" }
      : box === "outgoing"
        ? { requesterId: userId, status: "REQUESTED" }
        : box === "upcoming"
          ? {
              OR: [{ ownerId: userId }, { requesterId: userId }],
              status: { in: ["ACCEPTED", "SCHEDULED"] },
            }
          : {
              OR: [{ ownerId: userId }, { requesterId: userId }],
              status: { notIn: ACTIVE_STATUSES },
            };
  const rows = await prisma.sessionRequest.findMany({
    where,
    orderBy: box === "history" ? { updatedAt: "desc" } : { startsAt: "asc" },
    take: 100,
    select: listSelect,
  });
  return rows.map((r) => ({
    ...r,
    role: r.ownerId === userId ? ("owner" as const) : ("requester" as const),
    other: r.ownerId === userId ? r.requester : r.owner,
  }));
}

export type RequestListItem = Awaited<ReturnType<typeof listRequests>>[number];

export async function getRequestCounts(userId: string) {
  const [incoming, outgoing, upcoming] = await Promise.all([
    prisma.sessionRequest.count({
      where: { ownerId: userId, status: "REQUESTED" },
    }),
    prisma.sessionRequest.count({
      where: { requesterId: userId, status: "REQUESTED" },
    }),
    prisma.sessionRequest.count({
      where: {
        OR: [{ ownerId: userId }, { requesterId: userId }],
        status: { in: ["ACCEPTED", "SCHEDULED"] },
      },
    }),
  ]);
  return { incoming, outgoing, upcoming };
}

/**
 * Full request view for a participant. Non-participants get a 404.
 * The other person's contact details are included only if they shared them on THIS request.
 * Their feedback stays hidden until both sides submit or the window closes.
 */
export async function getRequestDetail(requestId: string, userId: string) {
  await sweepRequests();
  const req = await prisma.sessionRequest.findUnique({
    where: { id: requestId },
    include: {
      skill: { select: { id: true, name: true } },
      swapSkill: { select: { id: true, name: true } },
      slot: { select: { format: true, location: true } },
      owner: { select: { ...personSelect, department: true } },
      requester: { select: { ...personSelect, department: true } },
      events: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          actorId: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          createdAt: true,
          actor: { select: { name: true } },
        },
      },
      messages: {
        orderBy: { createdAt: "asc" },
        take: 200,
        select: { id: true, body: true, createdAt: true, senderId: true },
      },
      contactShares: { select: { userId: true } },
      feedback: {
        select: {
          id: true,
          authorId: true,
          rating: true,
          comment: true,
          tags: true,
          createdAt: true,
          hidden: true,
        },
      },
    },
  });
  const role = req ? participantRole(req, userId) : null;
  if (!req || !role) notFound();

  const other = role === "owner" ? req.requester : req.owner;
  const now = new Date();
  const iShared = req.contactShares.some((c) => c.userId === userId);
  const theyShared = req.contactShares.some((c) => c.userId === other.id);
  const contact =
    theyShared && CONTACT_STATUSES.includes(req.status)
      ? await prisma.user.findUnique({
          where: { id: other.id },
          select: { email: true, phone: true, whatsapp: true },
        })
      : null;

  const myFeedback = req.feedback.find((f) => f.authorId === userId) ?? null;
  const theirFeedback =
    req.feedback.find((f) => f.authorId === other.id) ?? null;
  const revealed = isFeedbackRevealed(req.feedback.length, req.completedAt);
  const feedbackOpen =
    req.status === "COMPLETED" &&
    req.completedAt !== null &&
    req.completedAt > addDays(now, -FEEDBACK_WINDOW_DAYS);

  const noShowEvent = req.events.find((e) => e.toStatus === "NO_SHOW");
  const stats = await getUserStats([other.id]);

  const can = {
    accept: canTransition(req.status, "ACCEPTED", role) && req.startsAt > now,
    decline: canTransition(req.status, "DECLINED", role),
    cancel:
      canTransition(req.status, "CANCELLED", role) &&
      (req.status === "REQUESTED" || req.startsAt > now),
    schedule:
      canTransition(req.status, "SCHEDULED", role) ||
      req.status === "SCHEDULED",
    markComplete:
      canTransition(req.status, "COMPLETED", role) &&
      req.startsAt <= now &&
      req.completionMarkedById !== userId,
    reportNoShow:
      canTransition(req.status, "NO_SHOW", role) &&
      req.endsAt <= now &&
      !req.completionMarkedById,
    disputeNoShow:
      req.status === "NO_SHOW" &&
      noShowEvent !== undefined &&
      noShowEvent.actorId !== userId,
    shareContact: CONTACT_STATUSES.includes(req.status) && !iShared,
    withdrawContact:
      (req.status === "ACCEPTED" || req.status === "SCHEDULED") && iShared,
    chat:
      ["REQUESTED", "ACCEPTED", "SCHEDULED"].includes(req.status) ||
      (req.status === "COMPLETED" && feedbackOpen),
    feedback: feedbackOpen && !myFeedback,
  };

  return {
    id: req.id,
    type: req.type,
    status: req.status,
    role,
    startsAt: req.startsAt,
    endsAt: req.endsAt,
    message: req.message,
    meetingDetails: req.meetingDetails,
    declineReason: req.declineReason,
    cancelReason: req.cancelReason,
    completionMarkedByMe: req.completionMarkedById === userId,
    completionMarkedByThem: req.completionMarkedById === other.id,
    skill: req.skill,
    swapSkill: req.swapSkill,
    slot: req.slot,
    owner: req.owner,
    requester: req.requester,
    other,
    otherStats: stats.get(other.id),
    events: req.events,
    messages: req.messages.map((m) => ({ ...m, mine: m.senderId === userId })),
    iShared,
    contact,
    myFeedback,
    theirFeedback:
      revealed && theirFeedback && !theirFeedback.hidden ? theirFeedback : null,
    theirFeedbackPending: Boolean(theirFeedback) && !revealed,
    can,
  };
}

export type RequestDetail = Awaited<ReturnType<typeof getRequestDetail>>;

/** Everything the dashboard shows, in one round of parallel queries. */
export async function getDashboard(userId: string) {
  await sweepRequests();
  const now = new Date();
  const mine = { OR: [{ ownerId: userId }, { requesterId: userId }] };
  const [upcoming, incoming, outgoing, toConfirm, needFeedback, stats] =
    await Promise.all([
      prisma.sessionRequest.findMany({
        where: {
          ...mine,
          status: { in: ["ACCEPTED", "SCHEDULED"] },
          endsAt: { gt: now },
        },
        orderBy: { startsAt: "asc" },
        take: 6,
        select: listSelect,
      }),
      prisma.sessionRequest.findMany({
        where: { ownerId: userId, status: "REQUESTED" },
        orderBy: { startsAt: "asc" },
        take: 6,
        select: listSelect,
      }),
      prisma.sessionRequest.findMany({
        where: { requesterId: userId, status: "REQUESTED" },
        orderBy: { startsAt: "asc" },
        take: 6,
        select: listSelect,
      }),
      prisma.sessionRequest.findMany({
        where: {
          ...mine,
          status: "SCHEDULED",
          startsAt: { lte: now },
          OR: [
            { completionMarkedById: null },
            { completionMarkedById: { not: userId } },
          ],
        },
        take: 6,
        select: listSelect,
      }),
      prisma.sessionRequest.findMany({
        where: {
          ...mine,
          status: "COMPLETED",
          completedAt: { gt: addDays(now, -FEEDBACK_WINDOW_DAYS) },
          feedback: { none: { authorId: userId } },
        },
        take: 6,
        select: listSelect,
      }),
      getUserStats([userId]),
    ]);
  const withOther = <
    T extends { ownerId: string; owner: unknown; requester: unknown },
  >(
    rows: T[],
  ) =>
    rows.map((r) => ({
      ...r,
      role: r.ownerId === userId ? ("owner" as const) : ("requester" as const),
      other: (r.ownerId === userId ? r.requester : r.owner) as {
        id: string;
        name: string;
        username: string;
        avatarUrl: string | null;
      },
    }));
  return {
    upcoming: withOther(upcoming),
    incoming: withOther(incoming),
    outgoing: withOther(outgoing),
    toConfirm: withOther(toConfirm),
    needFeedback: withOther(needFeedback),
    stats: stats.get(userId),
  };
}
