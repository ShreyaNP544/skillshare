"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { assert, safeAction } from "@/lib/errors";
import { emailNotifications, notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { isBlockedBetween } from "@/lib/requests";
import {
  collabSchema,
  type ProjectInput,
  projectSchema,
} from "@/schemas/domain";
import type { ActionResult } from "@/types/action";
import { fromZod, ok } from "@/utils/action-result";

async function approvedSkillIds(ids: string[]) {
  const n = await prisma.skill.count({
    where: { id: { in: ids }, status: "APPROVED" },
  });
  assert(n === new Set(ids).size, "Pick skills from the list.");
}

export async function createProject(
  input: ProjectInput,
): Promise<ActionResult<{ id: string }>> {
  const me = await requireUser();
  const result = await safeAction(async () => {
    const parsed = projectSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { skillIds, ...data } = parsed.data;
    await approvedSkillIds(skillIds);
    const project = await prisma.project.create({
      data: {
        ...data,
        ownerId: me.id,
        skills: {
          create: [...new Set(skillIds)].map((skillId) => ({ skillId })),
        },
      },
    });
    return ok({ id: project.id });
  });
  if (result.ok) redirect(ROUTES.project(result.data.id));
  return result;
}

export async function updateProject(
  projectId: string,
  input: ProjectInput,
): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = projectSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { skillIds, ...data } = parsed.data;
    await approvedSkillIds(skillIds);
    const { count } = await prisma.project.updateMany({
      where: { id: projectId, ownerId: me.id },
      data,
    });
    assert(count === 1, "Project not found.");
    await prisma.$transaction([
      prisma.projectSkill.deleteMany({ where: { projectId } }),
      prisma.projectSkill.createMany({
        data: [...new Set(skillIds)].map((skillId) => ({ projectId, skillId })),
      }),
    ]);
    refresh();
    return ok(undefined, "Project updated.");
  });
}

export async function deleteProject(projectId: string): Promise<ActionResult> {
  const me = await requireUser();
  const result = await safeAction(async () => {
    const { count } = await prisma.project.deleteMany({
      where: { id: projectId, ownerId: me.id },
    });
    assert(count === 1, "Project not found.");
    return ok(undefined);
  });
  if (result.ok) redirect(ROUTES.projects);
  return result;
}

export async function requestCollaboration(input: {
  projectId: string;
  pitch: string;
}): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const parsed = collabSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const project = await prisma.project.findUnique({
      where: { id: parsed.data.projectId },
    });
    assert(project, "Project not found.");
    assert(project.ownerId !== me.id, "This is your own project.");
    assert(
      project.status === "RECRUITING",
      "This project isn't looking for people right now.",
    );
    assert(
      !(await isBlockedBetween(me.id, project.ownerId)),
      "You can't contact this person.",
    );
    const member = await prisma.collaborationRequest.count({
      where: { projectId: project.id, requesterId: me.id, status: "ACCEPTED" },
    });
    assert(member === 0, "You're already on this team.");

    const n = [
      {
        userId: project.ownerId,
        type: "collab.new",
        title: `${me.name} wants to join “${project.title}”`,
        body: parsed.data.pitch.slice(0, 140),
        link: ROUTES.project(project.id),
        email: true,
      },
    ];
    await prisma.$transaction(async (tx) => {
      await tx.collaborationRequest.create({
        data: {
          projectId: project.id,
          requesterId: me.id,
          pitch: parsed.data.pitch,
        },
      });
      await notify(tx, n);
    });
    await emailNotifications(n);
    refresh();
    return ok(undefined, "Request sent to the project owner.");
  }, "You already have a pending request for this project.");
}

/** Owner accepts/declines. Accepting respects the team size. */
export async function decideCollaboration(
  requestId: string,
  decision: "ACCEPTED" | "DECLINED",
): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    await prisma.$transaction(async (tx) => {
      const req = await tx.collaborationRequest.findUnique({
        where: { id: requestId },
        include: { project: true },
      });
      assert(req && req.project.ownerId === me.id, "Request not found.");
      if (decision === "ACCEPTED") {
        const members = await tx.collaborationRequest.count({
          where: { projectId: req.projectId, status: "ACCEPTED" },
        });
        assert(
          members + 1 < req.project.teamSize,
          "The team is full. Increase the team size first.",
        );
      }
      const { count } = await tx.collaborationRequest.updateMany({
        where: { id: requestId, status: "REQUESTED" },
        data: { status: decision, decidedAt: new Date() },
      });
      assert(count === 1, "This request was already answered.");
      await notify(tx, [
        {
          userId: req.requesterId,
          type: `collab.${decision.toLowerCase()}`,
          title:
            decision === "ACCEPTED"
              ? `You joined “${req.project.title}”`
              : `Your request to join “${req.project.title}” was declined`,
          link: ROUTES.project(req.projectId),
        },
      ]);
    });
    refresh();
    return ok(
      undefined,
      decision === "ACCEPTED" ? "Added to the team." : "Declined.",
    );
  });
}

export async function cancelCollaboration(
  requestId: string,
): Promise<ActionResult> {
  const me = await requireUser();
  return safeAction(async () => {
    const { count } = await prisma.collaborationRequest.updateMany({
      where: {
        id: requestId,
        requesterId: me.id,
        status: { in: ["REQUESTED", "ACCEPTED"] },
      },
      data: { status: "CANCELLED", decidedAt: new Date() },
    });
    assert(count === 1, "Nothing to cancel.");
    refresh();
    return ok(undefined, "Done.");
  });
}
