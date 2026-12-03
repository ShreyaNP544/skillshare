"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { assert, safeAction } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { type ReportInput, reportSchema } from "@/schemas/domain";
import type { ActionResult } from "@/types/action";
import { fromZod, ok } from "@/utils/action-result";

export async function fileReport(input: ReportInput): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = reportSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const open = await prisma.report.count({
      where: {
        reporterId: me.id,
        targetId: parsed.data.targetId,
        status: "OPEN",
      },
    });
    assert(
      open === 0,
      "You've already reported this. An admin will review it.",
    );
    await prisma.report.create({ data: { ...parsed.data, reporterId: me.id } });
    return ok(undefined, "Thanks. An admin will review your report.");
  });
}

/**
 * Blocking hides both people from each other's search and stops requests and chat.
 * Pending requests between them are cancelled.
 */
export async function blockUser(userId: string): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    assert(userId !== me.id, "You can't block yourself.");
    await prisma.$transaction(async (tx) => {
      await tx.block.upsert({
        where: { blockerId_blockedId: { blockerId: me.id, blockedId: userId } },
        create: { blockerId: me.id, blockedId: userId },
        update: {},
      });
      const pending = await tx.sessionRequest.findMany({
        where: {
          status: "REQUESTED",
          OR: [
            { requesterId: me.id, ownerId: userId },
            { requesterId: userId, ownerId: me.id },
          ],
        },
        select: { id: true },
      });
      if (pending.length) {
        await tx.sessionRequest.updateMany({
          where: { id: { in: pending.map((p) => p.id) } },
          data: {
            status: "CANCELLED",
            cancelReason: "Cancelled because of a block",
            cancelledById: me.id,
          },
        });
        await tx.requestEvent.createMany({
          data: pending.map((p) => ({
            requestId: p.id,
            actorId: me.id,
            fromStatus: "REQUESTED" as const,
            toStatus: "CANCELLED" as const,
            note: "Cancelled because of a block",
          })),
        });
      }
    });
    refresh();
    return ok(undefined, "Blocked. You won't see each other in search.");
  });
}

export async function unblockUser(userId: string): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    await prisma.block.deleteMany({
      where: { blockerId: me.id, blockedId: userId },
    });
    refresh();
    return ok(undefined, "Unblocked.");
  });
}
