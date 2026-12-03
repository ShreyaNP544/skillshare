"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  CONTACT_STATUSES,
  LATE_CANCEL_HOURS,
  MAX_DAILY_REQUESTS_TO_SAME_PERSON,
  MAX_PENDING_OUTGOING,
} from "@/constants/requests";
import { ROUTES } from "@/constants/routes";
import type { RequestStatus } from "@/generated/prisma/enums";
import { requireUser } from "@/lib/auth/dal";
import { AppError, assert, safeAction } from "@/lib/errors";
import {
  emailNotifications,
  type NotificationInput,
  notify,
} from "@/lib/notify";
import { prisma, type Tx } from "@/lib/prisma";
import {
  canTransition,
  hasTimeConflict,
  isBlockedBetween,
  participantRole,
  recordEvent,
} from "@/lib/requests";
import {
  type CreateRequestInput,
  createRequestSchema,
  meetingSchema,
  messageSchema,
  reasonSchema,
  requiredReasonSchema,
} from "@/schemas/domain";
import type { ActionResult } from "@/types/action";
import { fromZod, ok } from "@/utils/action-result";
import { addDays, addHours } from "@/utils/date";

const BOOKED_ELSEWHERE = "This slot was booked by someone else.";

/** Loads a request the caller participates in, or throws "not found" (never "forbidden", to avoid leaking ids). */
async function loadForParticipant(tx: Tx, requestId: string, userId: string) {
  const req = await tx.sessionRequest.findUnique({
    where: { id: requestId },
    include: {
      skill: { select: { name: true } },
      owner: { select: { name: true } },
      requester: { select: { name: true } },
    },
  });
  const role = req ? participantRole(req, userId) : null;
  if (!req || !role) throw new AppError("Request not found.");
  return {
    req,
    role,
    otherId: role === "owner" ? req.requesterId : req.ownerId,
  };
}

/** Moves a request with a compare-and-set on its current status, so double clicks and races fail cleanly. */
async function moveStatus(
  tx: Tx,
  requestId: string,
  from: RequestStatus,
  to: RequestStatus,
  data: Record<string, unknown> = {},
) {
  const { count } = await tx.sessionRequest.updateMany({
    where: { id: requestId, status: from },
    data: { status: to, ...data },
  });
  if (count !== 1)
    throw new AppError(
      "This request was just updated. Refresh to see the latest status.",
    );
}

async function finish(
  items: NotificationInput[],
  message?: string,
): Promise<ActionResult> {
  await emailNotifications(items);
  refresh();
  return ok(undefined, message);
}

// ───────────────────────────── Create ─────────────────────────────

export async function createRequest(
  input: CreateRequestInput,
): Promise<ActionResult<{ id: string }>> {
  const me = await requireUser();
  const result = await safeAction(async () => {
    const parsed = createRequestSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { slotId, skillId, swapSkillId, message } = parsed.data;

    // Read-only validation runs in parallel, outside the transaction (fewer round trips).
    // The booking guarantees don't depend on it: the slot status and partial unique
    // indexes are enforced by the database at accept time.
    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      include: { owner: { select: { status: true } } },
    });
    assert(
      slot && slot.owner.status === "ACTIVE",
      "This slot is no longer available.",
    );
    assert(slot.ownerId !== me.id, "You can't request your own slot.");
    assert(
      slot.status === "OPEN" && slot.startsAt > new Date(),
      "This slot is no longer available.",
    );

    const [blocked, offer, mine, pending, today, recentNoShows] =
      await Promise.all([
        isBlockedBetween(me.id, slot.ownerId),
        prisma.userSkillOffer.findUnique({
          where: { userId_skillId: { userId: slot.ownerId, skillId } },
        }),
        swapSkillId
          ? prisma.userSkillOffer.findUnique({
              where: {
                userId_skillId: { userId: me.id, skillId: swapSkillId },
              },
            })
          : Promise.resolve(true),
        prisma.sessionRequest.count({
          where: { requesterId: me.id, status: "REQUESTED" },
        }),
        prisma.sessionRequest.count({
          where: {
            requesterId: me.id,
            ownerId: slot.ownerId,
            createdAt: { gte: addDays(new Date(), -1) },
          },
        }),
        prisma.sessionRequest.count({
          where: {
            status: "NO_SHOW",
            updatedAt: { gte: addDays(new Date(), -30) },
            OR: [{ requesterId: me.id }, { ownerId: me.id }],
            events: { some: { toStatus: "NO_SHOW", actorId: { not: me.id } } },
          },
        }),
      ]);
    assert(!blocked, "You can't send requests to this person.");
    // The skill must be one the owner offers (and the one the slot is tied to, if any).
    assert(offer && !offer.hidden, "They don't offer this skill.");
    assert(
      !slot.offerId || slot.offerId === offer.id,
      "This slot is only for a different skill.",
    );
    assert(mine, "You can only offer a swap with a skill you teach.");
    // Anti-spam limits, and a 7-day pause after repeated no-shows.
    assert(
      pending < MAX_PENDING_OUTGOING,
      `You can have at most ${MAX_PENDING_OUTGOING} pending requests. Cancel one first.`,
    );
    assert(
      today < MAX_DAILY_REQUESTS_TO_SAME_PERSON,
      "You've sent this person enough requests for today.",
    );
    assert(
      recentNoShows < 3,
      "Requests are paused for you after repeated no-shows. Try again later.",
    );

    const created = await prisma.$transaction(async (tx) => {
      assert(
        !(await hasTimeConflict(tx, me.id, slot.startsAt, slot.endsAt)),
        "You already have a session or request at this time.",
      );

      const req = await tx.sessionRequest.create({
        data: {
          type: swapSkillId ? "SWAP" : "SESSION",
          slotId,
          requesterId: me.id,
          ownerId: slot.ownerId,
          skillId,
          swapSkillId: swapSkillId || null,
          message,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
        },
        include: { skill: { select: { name: true } } },
      });
      await recordEvent(tx, req.id, me.id, null, "REQUESTED");
      const n: NotificationInput[] = [
        {
          userId: slot.ownerId,
          type: "request.new",
          title: `${me.name} requested a ${req.type === "SWAP" ? "skill swap" : "session"}: ${req.skill.name}`,
          body: message.slice(0, 140),
          link: ROUTES.request(req.id),
          email: true,
        },
      ];
      await notify(tx, n);
      return { id: req.id, n };
    });

    await emailNotifications(created.n);
    return ok({ id: created.id });
  }, "You already have a pending request for this slot.");

  if (result.ok) redirect(ROUTES.request(result.data.id));
  return result;
}

// ───────────────────────────── Owner decisions ─────────────────────────────

/**
 * Accept: books the slot. Two guards make double booking impossible:
 *  1. the slot flips OPEN → BOOKED with a conditional update (row lock serialises racers), and
 *  2. a partial unique index allows one ACCEPTED/SCHEDULED/COMPLETED request per slot.
 * Every other pending request for the slot is declined in the same transaction.
 */
export async function acceptRequest(requestId: string): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const n = await prisma.$transaction(async (tx) => {
      const { req, role } = await loadForParticipant(tx, requestId, me.id);
      assert(
        canTransition(req.status, "ACCEPTED", role),
        "Only the skill owner can accept a pending request.",
      );
      assert(req.startsAt > new Date(), "This slot has already started.");

      // Lock the slot FIRST. Every accept for this slot queues on this row lock, so a second
      // accept waits, then sees status BOOKED and fails cleanly (no deadlock).
      const booked = await tx.slot.updateMany({
        where: { id: req.slotId, status: "OPEN" },
        data: { status: "BOOKED" },
      });
      if (booked.count !== 1)
        throw new AppError("This slot is already booked.");
      await moveStatus(tx, req.id, "REQUESTED", "ACCEPTED");
      await recordEvent(tx, req.id, me.id, "REQUESTED", "ACCEPTED");

      const out: NotificationInput[] = [
        {
          userId: req.requesterId,
          type: "request.accepted",
          title: `${me.name} accepted your request: ${req.skill.name}`,
          link: ROUTES.request(req.id),
          email: true,
        },
      ];

      // Everyone else waiting on this slot loses it.
      const losers = await tx.sessionRequest.findMany({
        where: { slotId: req.slotId, status: "REQUESTED" },
        select: { id: true, requesterId: true },
      });
      if (losers.length) {
        await tx.sessionRequest.updateMany({
          where: { id: { in: losers.map((l) => l.id) } },
          data: { status: "DECLINED", declineReason: BOOKED_ELSEWHERE },
        });
        await tx.requestEvent.createMany({
          data: losers.map((l) => ({
            requestId: l.id,
            actorId: null,
            fromStatus: "REQUESTED" as const,
            toStatus: "DECLINED" as const,
            note: BOOKED_ELSEWHERE,
          })),
        });
        out.push(
          ...losers.map((l) => ({
            userId: l.requesterId,
            type: "request.declined",
            title: BOOKED_ELSEWHERE,
            link: ROUTES.request(l.id),
          })),
        );
      }

      // The learner is now busy then: their other pending requests at the same time are withdrawn.
      const clashes = await tx.sessionRequest.findMany({
        where: {
          requesterId: req.requesterId,
          status: "REQUESTED",
          startsAt: { lt: req.endsAt },
          endsAt: { gt: req.startsAt },
        },
        select: { id: true, ownerId: true },
      });
      if (clashes.length) {
        const note =
          "Withdrawn automatically: the learner got booked at this time.";
        await tx.sessionRequest.updateMany({
          where: { id: { in: clashes.map((c) => c.id) } },
          data: { status: "CANCELLED", cancelReason: note },
        });
        await tx.requestEvent.createMany({
          data: clashes.map((c) => ({
            requestId: c.id,
            actorId: null,
            fromStatus: "REQUESTED" as const,
            toStatus: "CANCELLED" as const,
            note,
          })),
        });
        out.push(
          ...clashes.map((c) => ({
            userId: c.ownerId,
            type: "request.cancelled",
            title: "A request to you was withdrawn",
            body: note,
            link: ROUTES.request(c.id),
          })),
        );
      }

      await notify(tx, out);
      return out;
    });
    return finish(n, "Accepted. The slot is now booked.");
  }, "This slot is already booked.");
}

export async function declineRequest(input: {
  requestId: string;
  reason?: string;
}): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = reasonSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const n = await prisma.$transaction(async (tx) => {
      const { req, role } = await loadForParticipant(
        tx,
        parsed.data.requestId,
        me.id,
      );
      assert(
        canTransition(req.status, "DECLINED", role),
        "Only the skill owner can decline a pending request.",
      );
      await moveStatus(tx, req.id, "REQUESTED", "DECLINED", {
        declineReason: parsed.data.reason,
      });
      await recordEvent(
        tx,
        req.id,
        me.id,
        "REQUESTED",
        "DECLINED",
        parsed.data.reason ?? undefined,
      );
      const out = [
        {
          userId: req.requesterId,
          type: "request.declined",
          title: `${me.name} declined your request: ${req.skill.name}`,
          body: parsed.data.reason ?? undefined,
          link: ROUTES.request(req.id),
          email: true,
        },
      ];
      await notify(tx, out);
      return out;
    });
    return finish(n, "Request declined.");
  });
}

// ───────────────────────────── Either participant ─────────────────────────────

/**
 * Cancel. The requester may withdraw a pending request (no reason needed);
 * an accepted/scheduled session needs a reason and frees the slot again.
 */
export async function cancelRequest(input: {
  requestId: string;
  reason?: string;
}): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = reasonSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const n = await prisma.$transaction(async (tx) => {
      const { req, role, otherId } = await loadForParticipant(
        tx,
        parsed.data.requestId,
        me.id,
      );
      assert(
        canTransition(req.status, "CANCELLED", role),
        "You can't cancel this request now.",
      );
      const wasBooked = req.status !== "REQUESTED";
      if (wasBooked) {
        assert(parsed.data.reason, "Give a short reason for cancelling.");
        assert(
          req.startsAt > new Date(),
          "The session has already started. Mark it complete or report a no-show instead.",
        );
      }

      await moveStatus(tx, req.id, req.status, "CANCELLED", {
        cancelReason: parsed.data.reason,
        cancelledById: me.id,
      });
      const late =
        wasBooked &&
        req.startsAt.getTime() - Date.now() < LATE_CANCEL_HOURS * 3600_000;
      await recordEvent(
        tx,
        req.id,
        me.id,
        req.status,
        "CANCELLED",
        [parsed.data.reason, late ? "(late cancellation)" : ""]
          .filter(Boolean)
          .join(" ") || undefined,
      );

      if (wasBooked) {
        // Free the slot so someone else can book it.
        await tx.slot.updateMany({
          where: {
            id: req.slotId,
            status: "BOOKED",
            startsAt: { gt: new Date() },
          },
          data: { status: "OPEN" },
        });
      }
      const out = [
        {
          userId: otherId,
          type: "request.cancelled",
          title: `${me.name} cancelled: ${req.skill.name}`,
          body: parsed.data.reason ?? undefined,
          link: ROUTES.request(req.id),
          email: wasBooked,
        },
      ];
      await notify(tx, out);
      return out;
    });
    return finish(n, "Cancelled.");
  });
}

/** ACCEPTED → SCHEDULED once meeting details (link or place) are confirmed. Can also update them later. */
export async function confirmMeeting(input: {
  requestId: string;
  meetingDetails: string;
}): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = meetingSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const n = await prisma.$transaction(async (tx) => {
      const { req, role, otherId } = await loadForParticipant(
        tx,
        parsed.data.requestId,
        me.id,
      );
      if (req.status === "SCHEDULED") {
        await tx.sessionRequest.update({
          where: { id: req.id },
          data: { meetingDetails: parsed.data.meetingDetails },
        });
        const out = [
          {
            userId: otherId,
            type: "request.meeting",
            title: `${me.name} updated the meeting details`,
            link: ROUTES.request(req.id),
          },
        ];
        await notify(tx, out);
        return out;
      }
      assert(
        canTransition(req.status, "SCHEDULED", role),
        "You can only schedule an accepted request.",
      );
      await moveStatus(tx, req.id, "ACCEPTED", "SCHEDULED", {
        meetingDetails: parsed.data.meetingDetails,
      });
      await recordEvent(
        tx,
        req.id,
        me.id,
        "ACCEPTED",
        "SCHEDULED",
        "Meeting details confirmed",
      );
      const out = [
        {
          userId: otherId,
          type: "request.scheduled",
          title: `Session scheduled: ${req.skill.name}`,
          body: parsed.data.meetingDetails,
          link: ROUTES.request(req.id),
          email: true,
        },
      ];
      await notify(tx, out);
      return out;
    });
    return finish(n, "Scheduled.");
  });
}

/**
 * Completion needs both sides: the first person marks it done, the other confirms.
 * If the other side never responds, it completes automatically after 48 hours.
 */
export async function markComplete(requestId: string): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const result = await prisma.$transaction(async (tx) => {
      const { req, role, otherId } = await loadForParticipant(
        tx,
        requestId,
        me.id,
      );
      assert(
        canTransition(req.status, "COMPLETED", role),
        "Only a scheduled session can be completed.",
      );
      assert(
        req.startsAt <= new Date(),
        "You can mark it complete once the session has started.",
      );

      if (!req.completionMarkedById) {
        const { count } = await tx.sessionRequest.updateMany({
          where: {
            id: req.id,
            status: "SCHEDULED",
            completionMarkedById: null,
          },
          data: { completionMarkedById: me.id, completionMarkedAt: new Date() },
        });
        assert(
          count === 1,
          "This request was just updated. Refresh to see the latest status.",
        );
        const out = [
          {
            userId: otherId,
            type: "request.confirm",
            title: `${me.name} marked the session complete. Please confirm.`,
            link: ROUTES.request(req.id),
            email: true,
          },
        ];
        await notify(tx, out);
        return {
          out,
          message: "Marked complete. Waiting for the other person to confirm.",
        };
      }
      assert(
        req.completionMarkedById !== me.id,
        "You already marked it complete. Waiting for the other person.",
      );

      await moveStatus(tx, req.id, "SCHEDULED", "COMPLETED", {
        completedAt: new Date(),
      });
      await recordEvent(
        tx,
        req.id,
        me.id,
        "SCHEDULED",
        "COMPLETED",
        "Both participants confirmed",
      );
      const out = [req.ownerId, req.requesterId].map((userId) => ({
        userId,
        type: "request.completed",
        title: `Session completed: ${req.skill.name}. Leave feedback!`,
        link: ROUTES.request(req.id),
      }));
      await notify(tx, out);
      return {
        out,
        message: "Session completed. Leave feedback for each other.",
      };
    });
    return finish(result.out, result.message);
  });
}

/** After the slot ends, either side can report that the other didn't show up. */
export async function reportNoShow(input: {
  requestId: string;
  reason: string;
}): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = requiredReasonSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const n = await prisma.$transaction(async (tx) => {
      const { req, role, otherId } = await loadForParticipant(
        tx,
        parsed.data.requestId,
        me.id,
      );
      assert(
        canTransition(req.status, "NO_SHOW", role),
        "You can only report a no-show for a scheduled session.",
      );
      assert(
        req.endsAt <= new Date(),
        "You can report a no-show after the session's end time.",
      );
      await moveStatus(tx, req.id, "SCHEDULED", "NO_SHOW");
      await recordEvent(
        tx,
        req.id,
        me.id,
        "SCHEDULED",
        "NO_SHOW",
        parsed.data.reason,
      );
      const out = [
        {
          userId: otherId,
          type: "request.noshow",
          title: `${me.name} reported that you didn't show up`,
          body: "If that's wrong, open the request and dispute it. An admin will review.",
          link: ROUTES.request(req.id),
          email: true,
        },
      ];
      await notify(tx, out);
      return out;
    });
    return finish(n, "No-show reported.");
  });
}

/** The reported person disputes a no-show: files a report for an admin to decide. */
export async function disputeNoShow(input: {
  requestId: string;
  reason: string;
}): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = requiredReasonSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { req } = await loadForParticipant(
      prisma,
      parsed.data.requestId,
      me.id,
    );
    assert(req.status === "NO_SHOW", "There's no no-show to dispute.");
    const event = await prisma.requestEvent.findFirst({
      where: { requestId: req.id, toStatus: "NO_SHOW" },
    });
    assert(
      event && event.actorId !== me.id,
      "You reported this no-show yourself.",
    );
    const existing = await prisma.report.count({
      where: {
        reporterId: me.id,
        targetType: "USER",
        targetId: event.actorId ?? "",
        status: "OPEN",
        details: { contains: req.id },
      },
    });
    assert(existing === 0, "You've already disputed this.");
    await prisma.report.create({
      data: {
        reporterId: me.id,
        targetType: "USER",
        targetId: event.actorId ?? req.ownerId,
        reason: "No-show / unreliable",
        details: `Disputed no-show on request ${req.id}: ${parsed.data.reason}`,
      },
    });
    refresh();
    return ok(undefined, "Dispute sent to the admins.");
  });
}

// ───────────────────────────── Contact consent ─────────────────────────────

/** Share my private contact details with the other participant of this request only. */
export async function shareContact(requestId: string): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const n = await prisma.$transaction(async (tx) => {
      const { req, otherId } = await loadForParticipant(tx, requestId, me.id);
      assert(
        CONTACT_STATUSES.includes(req.status),
        "You can share contact details once the request is accepted.",
      );
      await tx.contactShare.upsert({
        where: { requestId_userId: { requestId: req.id, userId: me.id } },
        create: { requestId: req.id, userId: me.id },
        update: {},
      });
      const out = [
        {
          userId: otherId,
          type: "contact.shared",
          title: `${me.name} shared their contact details with you`,
          link: ROUTES.request(req.id),
        },
      ];
      await notify(tx, out);
      return out;
    });
    return finish(n, "Contact shared with this person only.");
  });
}

export async function withdrawContact(
  requestId: string,
): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const { req } = await loadForParticipant(prisma, requestId, me.id);
    assert(
      req.status === "ACCEPTED" || req.status === "SCHEDULED",
      "Contact can only be withdrawn while the session is upcoming.",
    );
    await prisma.contactShare.deleteMany({
      where: { requestId: req.id, userId: me.id },
    });
    refresh();
    return ok(undefined, "Contact details hidden again.");
  });
}

// ───────────────────────────── Chat ─────────────────────────────

export async function sendMessage(input: {
  requestId: string;
  body: string;
}): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = messageSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { req, otherId } = await loadForParticipant(
      prisma,
      parsed.data.requestId,
      me.id,
    );
    assert(
      ["REQUESTED", "ACCEPTED", "SCHEDULED", "COMPLETED"].includes(req.status),
      "This conversation is closed.",
    );
    assert(
      !(await isBlockedBetween(me.id, otherId)),
      "You can't message this person.",
    );
    assert(
      req.status !== "COMPLETED" ||
        (req.completedAt && req.completedAt > addHours(new Date(), -7 * 24)),
      "This conversation is closed.",
    );

    await prisma.$transaction(async (tx) => {
      await tx.message.create({
        data: { requestId: req.id, senderId: me.id, body: parsed.data.body },
      });
      // One unread chat notification at a time per conversation.
      const unread = await tx.notification.count({
        where: {
          userId: otherId,
          type: "chat.message",
          link: ROUTES.request(req.id),
          readAt: null,
        },
      });
      if (!unread)
        await notify(tx, [
          {
            userId: otherId,
            type: "chat.message",
            title: `New message from ${me.name}`,
            link: ROUTES.request(req.id),
          },
        ]);
    });
    refresh();
    return ok(undefined);
  });
}
