"use server";

import { refresh } from "next/cache";
import { ROUTES } from "@/constants/routes";
import { SLOT_MAX_MINUTES, SLOT_MIN_MINUTES } from "@/constants/slots";
import { randomToken } from "@/lib/auth/crypto";
import { requireUser } from "@/lib/auth/dal";
import { assert, safeAction } from "@/lib/errors";
import { notify } from "@/lib/notify";
import { prisma, type Tx } from "@/lib/prisma";
import { type SlotInput, slotSchema } from "@/schemas/domain";
import type { ActionResult } from "@/types/action";
import { fromZod, ok } from "@/utils/action-result";
import { addDays, minutesBetween } from "@/utils/date";

/** Overlaps with the owner's own (non-cancelled) slots? */
async function ownSlotOverlap(
  tx: Tx,
  ownerId: string,
  startsAt: Date,
  endsAt: Date,
  excludeId?: string,
) {
  return (
    (await tx.slot.count({
      where: {
        ownerId,
        status: { not: "CANCELLED" },
        id: excludeId ? { not: excludeId } : undefined,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    })) > 0
  );
}

function validateTimes(startsAt: Date, endsAt: Date) {
  const mins = minutesBetween(startsAt, endsAt);
  assert(startsAt > new Date(), "Slots must start in the future.");
  assert(
    mins >= SLOT_MIN_MINUTES && mins <= SLOT_MAX_MINUTES,
    `A slot must be ${SLOT_MIN_MINUTES} minutes to ${SLOT_MAX_MINUTES / 60} hours long.`,
  );
}

async function assertOwnOffer(
  tx: Tx,
  userId: string,
  offerId: string | null | undefined,
) {
  if (!offerId) return null;
  const offer = await tx.userSkillOffer.findFirst({
    where: { id: offerId, userId },
  });
  assert(offer, "Pick one of your own skills.");
  return offer.id;
}

/** Creates one slot, or a weekly series. Weeks that would overlap an existing slot are skipped. */
export async function createSlots(
  input: SlotInput,
): Promise<ActionResult<{ created: number; skipped: number }>> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const parsed = slotSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { startsAt, endsAt, format, location, offerId, repeatWeeks } =
      parsed.data;
    validateTimes(startsAt, endsAt);
    assert(
      format === "ONLINE" || location,
      "Add a location for in-person sessions.",
    );

    const result = await prisma.$transaction(async (tx) => {
      const ownOffer = await assertOwnOffer(tx, me.id, offerId);
      const groupId = repeatWeeks > 1 ? randomToken(8) : null;
      let created = 0;
      let skipped = 0;
      for (let w = 0; w < repeatWeeks; w++) {
        const s = addDays(startsAt, 7 * w);
        const e = addDays(endsAt, 7 * w);
        if (await ownSlotOverlap(tx, me.id, s, e)) {
          skipped++;
          continue;
        }
        await tx.slot.create({
          data: {
            ownerId: me.id,
            startsAt: s,
            endsAt: e,
            format,
            location,
            offerId: ownOffer,
            recurrenceGroupId: groupId,
          },
        });
        created++;
      }
      assert(created > 0, "That time overlaps one of your existing slots.");
      return { created, skipped };
    });
    refresh();
    const msg = result.skipped
      ? `Added ${result.created} slot(s); skipped ${result.skipped} that overlapped.`
      : `Added ${result.created} slot(s).`;
    return ok(result, msg);
  });
}

/** Open slots only. A booked slot can't be edited; cancel the session instead. */
export async function updateSlot(
  slotId: string,
  input: SlotInput,
): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const parsed = slotSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { startsAt, endsAt, format, location, offerId } = parsed.data;
    validateTimes(startsAt, endsAt);

    await prisma.$transaction(async (tx) => {
      const slot = await tx.slot.findFirst({
        where: { id: slotId, ownerId: me.id },
        include: {
          _count: { select: { requests: { where: { status: "REQUESTED" } } } },
        },
      });
      assert(slot, "Slot not found.");
      assert(
        slot.status === "OPEN",
        "A booked slot can't be edited. Cancel the session instead.",
      );
      assert(
        slot._count.requests === 0,
        "Someone has already requested this slot. Decline the requests first, or delete the slot.",
      );
      assert(
        !(await ownSlotOverlap(tx, me.id, startsAt, endsAt, slotId)),
        "That time overlaps one of your other slots.",
      );
      const ownOffer = await assertOwnOffer(tx, me.id, offerId);
      await tx.slot.update({
        where: { id: slotId },
        data: { startsAt, endsAt, format, location, offerId: ownOffer },
      });
    });
    refresh();
    return ok(undefined, "Slot updated.");
  });
}

/** Removes an open slot. Pending requests on it are declined and the learners told. */
export async function deleteSlot(slotId: string): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    await prisma.$transaction(async (tx) => {
      const slot = await tx.slot.findFirst({
        where: { id: slotId, ownerId: me.id },
        include: {
          requests: { select: { id: true, status: true, requesterId: true } },
        },
      });
      assert(slot, "Slot not found.");
      assert(
        slot.status !== "BOOKED",
        "This slot is booked. Cancel the session from the request page instead.",
      );

      const pending = slot.requests.filter((r) => r.status === "REQUESTED");
      if (pending.length) {
        const note = "The slot was removed by its owner.";
        await tx.sessionRequest.updateMany({
          where: { id: { in: pending.map((r) => r.id) } },
          data: { status: "DECLINED", declineReason: note },
        });
        await tx.requestEvent.createMany({
          data: pending.map((r) => ({
            requestId: r.id,
            actorId: me.id,
            fromStatus: "REQUESTED" as const,
            toStatus: "DECLINED" as const,
            note,
          })),
        });
        await notify(
          tx,
          pending.map((r) => ({
            userId: r.requesterId,
            type: "request.declined",
            title: note,
            link: ROUTES.request(r.id),
          })),
        );
      }
      // Keep history if any request ever pointed at it; otherwise delete outright.
      if (slot.requests.length)
        await tx.slot.update({
          where: { id: slotId },
          data: { status: "CANCELLED" },
        });
      else await tx.slot.delete({ where: { id: slotId } });
    });
    refresh();
    return ok(undefined, "Slot removed.");
  });
}

/** Onboarding presets: several one-off slots at once. Ones that overlap or are invalid are skipped. */
export async function createSlotBatch(
  slots: { startsAt: string; endsAt: string }[],
): Promise<ActionResult<{ created: number }>> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    assert(Array.isArray(slots) && slots.length > 0 && slots.length <= 12, "Pick at least one time.");
    let created = 0;
    for (const s of slots) {
      const startsAt = new Date(s.startsAt);
      const endsAt = new Date(s.endsAt);
      const mins = minutesBetween(startsAt, endsAt);
      if (Number.isNaN(mins) || startsAt <= new Date() || mins < SLOT_MIN_MINUTES || mins > SLOT_MAX_MINUTES) continue;
      if (await ownSlotOverlap(prisma, me.id, startsAt, endsAt)) continue;
      await prisma.slot.create({ data: { ownerId: me.id, startsAt, endsAt, format: "ONLINE" } });
      created++;
    }
    refresh();
    return ok({ created });
  });
}
