"use server";

import { refresh, updateTag } from "next/cache";
import { ROUTES } from "@/constants/routes";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/dal";
import { revokeAllForUser } from "@/lib/auth/tokens";
import { AppError, assert, safeAction } from "@/lib/errors";
import { notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { setAllowedDomains } from "@/lib/settings";
import {
  domainsSchema,
  resolveReportSchema,
  skillAdminSchema,
} from "@/schemas/domain";
import type { ActionResult } from "@/types/action";
import { fromZod, ok } from "@/utils/action-result";
import { slugify } from "@/utils/string";

async function requireAdmin() {
  const me = await requireUser();
  if (me.role !== "ADMIN")
    throw new AppError("You don't have permission to do that.");
  return me;
}

// ───────────────────────────── Users ─────────────────────────────

/**
 * Suspend: blocks login and every API call (DAL checks status), ends all sessions,
 * cancels their upcoming requests and frees the slots, telling the other side.
 */
export async function suspendUser(
  userId: string,
  reason: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    assert(userId !== me.id, "You can't suspend yourself.");
    assert(reason.trim().length >= 3, "Add a reason.");
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      assert(user && user.role !== "ADMIN", "User not found.");
      await tx.user.update({
        where: { id: userId },
        data: { status: "SUSPENDED" },
      });

      const active = await tx.sessionRequest.findMany({
        where: {
          status: { in: ["REQUESTED", "ACCEPTED", "SCHEDULED"] },
          OR: [{ ownerId: userId }, { requesterId: userId }],
        },
        select: {
          id: true,
          status: true,
          slotId: true,
          ownerId: true,
          requesterId: true,
        },
      });
      const note = "Cancelled: the other participant's account was suspended.";
      for (const r of active) {
        await tx.sessionRequest.update({
          where: { id: r.id },
          data: { status: "CANCELLED", cancelReason: note },
        });
        await tx.requestEvent.create({
          data: {
            requestId: r.id,
            actorId: me.id,
            fromStatus: r.status,
            toStatus: "CANCELLED",
            note,
          },
        });
        if (r.status !== "REQUESTED" && r.ownerId !== userId) {
          await tx.slot.updateMany({
            where: {
              id: r.slotId,
              status: "BOOKED",
              startsAt: { gt: new Date() },
            },
            data: { status: "OPEN" },
          });
        }
      }
      await tx.slot.updateMany({
        where: { ownerId: userId, status: "OPEN" },
        data: { status: "CANCELLED" },
      });
      await notify(
        tx,
        active.map((r) => ({
          userId: r.ownerId === userId ? r.requesterId : r.ownerId,
          type: "request.cancelled",
          title: note,
          link: ROUTES.request(r.id),
        })),
      );
      await audit(
        {
          actorId: me.id,
          action: "user.suspend",
          targetType: "USER",
          targetId: userId,
          meta: { reason, cancelled: active.length },
        },
        tx,
      );
    });
    await revokeAllForUser(userId);
    refresh();
    return ok(undefined, "User suspended.");
  });
}

export async function reinstateUser(userId: string): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    await prisma.user.update({
      where: { id: userId },
      data: { status: "ACTIVE" },
    });
    await audit({
      actorId: me.id,
      action: "user.reinstate",
      targetType: "USER",
      targetId: userId,
    });
    refresh();
    return ok(undefined, "User reinstated.");
  });
}

/** Admins see private contact details only for a specific report, and every view is logged. */
export async function revealContactForReport(
  reportId: string,
): Promise<
  ActionResult<{ email: string; phone: string | null; whatsapp: string | null }>
> {
  return safeAction(async () => {
    const me = await requireAdmin();
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    assert(
      report && report.targetType === "USER",
      "Contact details are only available for reports about a user.",
    );
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: report.targetId },
      select: { email: true, phone: true, whatsapp: true },
    });
    await audit({
      actorId: me.id,
      action: "contact.view",
      targetType: "USER",
      targetId: report.targetId,
      meta: { reportId },
    });
    return ok(user);
  });
}

// ───────────────────────────── Skill catalogue ─────────────────────────────

export async function createSkill(input: {
  name: string;
  categoryId: string;
}): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    const parsed = skillAdminSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const skill = await prisma.skill.create({
      data: {
        ...parsed.data,
        slug: slugify(parsed.data.name),
        status: "APPROVED",
      },
    });
    await audit({
      actorId: me.id,
      action: "skill.create",
      targetType: "SKILL",
      targetId: skill.id,
    });
    updateTag("skills");
    refresh();
    return ok(undefined, "Skill added.");
  }, "A skill with that name already exists.");
}

export async function updateSkill(
  skillId: string,
  input: { name: string; categoryId: string },
): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    const parsed = skillAdminSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    await prisma.skill.update({
      where: { id: skillId },
      data: { ...parsed.data, slug: slugify(parsed.data.name) },
    });
    await audit({
      actorId: me.id,
      action: "skill.update",
      targetType: "SKILL",
      targetId: skillId,
      meta: parsed.data,
    });
    updateTag("skills");
    refresh();
    return ok(undefined, "Skill updated.");
  }, "A skill with that name already exists.");
}

export async function reviewSkill(
  skillId: string,
  decision: "APPROVED" | "REJECTED",
): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    const skill = await prisma.skill.update({
      where: { id: skillId },
      data: { status: decision },
    });
    if (skill.suggestedById) {
      await prisma.notification.create({
        data: {
          userId: skill.suggestedById,
          type: "skill.review",
          title:
            decision === "APPROVED"
              ? `Your skill “${skill.name}” was approved`
              : `Your skill “${skill.name}” wasn't approved`,
          link: ROUTES.skills,
        },
      });
    }
    if (decision === "REJECTED") {
      await prisma.userSkillOffer.updateMany({
        where: { skillId },
        data: { hidden: true },
      });
    }
    await audit({
      actorId: me.id,
      action: `skill.${decision.toLowerCase()}`,
      targetType: "SKILL",
      targetId: skillId,
    });
    updateTag("skills");
    refresh();
    return ok(undefined, decision === "APPROVED" ? "Approved." : "Rejected.");
  });
}

/** Merge `fromId` into `intoId`: moves every offer, want, project tag and request, then deletes `fromId`. */
export async function mergeSkills(
  fromId: string,
  intoId: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    assert(fromId !== intoId, "Pick two different skills.");
    await prisma.$transaction(async (tx) => {
      const [from, into] = await Promise.all([
        tx.skill.findUnique({ where: { id: fromId } }),
        tx.skill.findUnique({ where: { id: intoId } }),
      ]);
      assert(from && into, "Skill not found.");

      for (const o of await tx.userSkillOffer.findMany({
        where: { skillId: fromId },
      })) {
        const clash = await tx.userSkillOffer.findUnique({
          where: { userId_skillId: { userId: o.userId, skillId: intoId } },
        });
        if (clash) {
          await tx.slot.updateMany({
            where: { offerId: o.id },
            data: { offerId: clash.id },
          });
          await tx.userSkillOffer.delete({ where: { id: o.id } });
        } else
          await tx.userSkillOffer.update({
            where: { id: o.id },
            data: { skillId: intoId },
          });
      }
      for (const w of await tx.userSkillWant.findMany({
        where: { skillId: fromId },
      })) {
        const clash = await tx.userSkillWant.findUnique({
          where: { userId_skillId: { userId: w.userId, skillId: intoId } },
        });
        if (clash) await tx.userSkillWant.delete({ where: { id: w.id } });
        else
          await tx.userSkillWant.update({
            where: { id: w.id },
            data: { skillId: intoId },
          });
      }
      for (const p of await tx.projectSkill.findMany({
        where: { skillId: fromId },
      })) {
        await tx.projectSkill.delete({ where: { projectId_skillId: p } });
        await tx.projectSkill.upsert({
          where: {
            projectId_skillId: { projectId: p.projectId, skillId: intoId },
          },
          create: { projectId: p.projectId, skillId: intoId },
          update: {},
        });
      }
      await tx.sessionRequest.updateMany({
        where: { skillId: fromId },
        data: { skillId: intoId },
      });
      await tx.sessionRequest.updateMany({
        where: { swapSkillId: fromId },
        data: { swapSkillId: intoId },
      });
      await tx.skill.delete({ where: { id: fromId } });
      if (into.status !== "APPROVED")
        await tx.skill.update({
          where: { id: intoId },
          data: { status: "APPROVED" },
        });
      await audit(
        {
          actorId: me.id,
          action: "skill.merge",
          targetType: "SKILL",
          targetId: intoId,
          meta: { from: from.name, into: into.name },
        },
        tx,
      );
    });
    updateTag("skills");
    refresh();
    return ok(undefined, "Skills merged.");
  });
}

// ───────────────────────────── Reports & moderation ─────────────────────────────

export async function resolveReport(input: {
  reportId: string;
  status: "RESOLVED" | "DISMISSED";
  resolution: string;
  hideTarget?: boolean;
  suspendUser?: boolean;
}): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    const parsed = resolveReportSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const {
      reportId,
      status,
      resolution,
      hideTarget,
      suspendUser: suspend,
    } = parsed.data;

    const report = await prisma.report.findUnique({ where: { id: reportId } });
    assert(
      report && report.status === "OPEN",
      "This report was already handled.",
    );

    if (hideTarget) {
      if (report.targetType === "FEEDBACK")
        await prisma.feedback.update({
          where: { id: report.targetId },
          data: { hidden: true },
        });
      if (report.targetType === "SKILL_OFFER")
        await prisma.userSkillOffer.update({
          where: { id: report.targetId },
          data: { hidden: true },
        });
      if (report.targetType === "PROJECT")
        await prisma.project.update({
          where: { id: report.targetId },
          data: { status: "DONE" },
        });
    }
    if (suspend && report.targetType === "USER") {
      const r = await suspendUser(
        report.targetId,
        `Report ${reportId}: ${resolution}`,
      );
      if (!r.ok) return r;
    }

    await prisma.report.update({
      where: { id: reportId },
      data: { status, resolution, resolvedById: me.id, resolvedAt: new Date() },
    });
    await prisma.notification.create({
      data: {
        userId: report.reporterId,
        type: "report.closed",
        title: `Your report was ${status === "RESOLVED" ? "resolved" : "reviewed"}`,
        body: resolution,
      },
    });
    await audit({
      actorId: me.id,
      action: `report.${status.toLowerCase()}`,
      targetType: "REPORT",
      targetId: reportId,
      meta: { hideTarget, suspend },
    });
    refresh();
    return ok(undefined, "Report closed.");
  });
}

export async function setFeedbackHidden(
  feedbackId: string,
  hidden: boolean,
): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    await prisma.feedback.update({
      where: { id: feedbackId },
      data: { hidden },
    });
    await audit({
      actorId: me.id,
      action: hidden ? "feedback.hide" : "feedback.show",
      targetType: "FEEDBACK",
      targetId: feedbackId,
    });
    refresh();
    return ok(
      undefined,
      hidden ? "Feedback hidden." : "Feedback visible again.",
    );
  });
}

export async function saveAllowedDomains(
  domains: string[],
): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireAdmin();
    const parsed = domainsSchema.safeParse({
      domains: domains.filter(Boolean),
    });
    if (!parsed.success) return fromZod(parsed.error);
    await setAllowedDomains(parsed.data.domains);
    await audit({
      actorId: me.id,
      action: "settings.domains",
      targetType: "SETTING",
      meta: { domains: parsed.data.domains },
    });
    refresh();
    return ok(
      undefined,
      parsed.data.domains.length
        ? "Sign-up is now limited to these domains."
        : "Any email domain can sign up.",
    );
  });
}
