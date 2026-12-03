"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { assert, safeAction } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  type OfferInput,
  levelSchema,
  offerSchema,
  suggestSkillSchema,
  type WantInput,
  wantSchema,
} from "@/schemas/domain";
import type { ActionResult } from "@/types/action";
import { fromZod, ok } from "@/utils/action-result";
import { slugify } from "@/utils/string";

/** Approved skills, or the caller's own pending suggestion. */
async function usableSkill(skillId: string, userId: string) {
  const skill = await prisma.skill.findUnique({ where: { id: skillId } });
  assert(
    skill &&
      (skill.status === "APPROVED" ||
        (skill.status === "PENDING" && skill.suggestedById === userId)),
    "Pick a skill from the list.",
  );
  return skill;
}

export async function saveOffer(input: OfferInput): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const parsed = offerSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { skillId, ...data } = parsed.data;
    await usableSkill(skillId, me.id);
    await prisma.userSkillOffer.upsert({
      where: { userId_skillId: { userId: me.id, skillId } },
      create: { userId: me.id, skillId, ...data },
      update: data,
    });
    refresh();
    return ok(undefined, "Skill saved.");
  });
}

export async function removeOffer(skillId: string): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const offer = await prisma.userSkillOffer.findUnique({
      where: { userId_skillId: { userId: me.id, skillId } },
      include: { slots: { where: { status: "BOOKED" }, select: { id: true } } },
    });
    assert(offer, "Skill not found.");
    const active = await prisma.sessionRequest.count({
      where: {
        ownerId: me.id,
        skillId,
        status: { in: ["REQUESTED", "ACCEPTED", "SCHEDULED"] },
      },
    });
    assert(
      active === 0,
      "You have open requests for this skill. Finish or cancel them first.",
    );
    await prisma.userSkillOffer.delete({ where: { id: offer.id } });
    refresh();
    return ok(undefined, "Skill removed.");
  });
}

export async function saveWant(input: WantInput): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const parsed = wantSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { skillId, ...data } = parsed.data;
    await usableSkill(skillId, me.id);
    await prisma.userSkillWant.upsert({
      where: { userId_skillId: { userId: me.id, skillId } },
      create: { userId: me.id, skillId, ...data },
      update: data,
    });
    refresh();
    return ok(undefined, "Learning goal saved.");
  });
}

export async function removeWant(skillId: string): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    await prisma.userSkillWant.deleteMany({
      where: { userId: me.id, skillId },
    });
    refresh();
    return ok(undefined, "Removed.");
  });
}

/** A new skill starts PENDING: visible only on the suggester's profile until an admin approves it. */
export async function suggestSkill(input: {
  name: string;
  categoryId: string;
}): Promise<ActionResult<{ id: string; name: string }>> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const parsed = suggestSkillSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const slug = slugify(parsed.data.name);
    const existing = await prisma.skill.findUnique({ where: { slug } });
    if (existing && existing.status !== "REJECTED")
      return ok(
        { id: existing.id, name: existing.name },
        "That skill already exists, so we picked it.",
      );
    assert(!existing, "That skill was reviewed and isn't available.");
    const pending = await prisma.skill.count({
      where: { suggestedById: me.id, status: "PENDING" },
    });
    assert(pending < 5, "You have 5 suggestions waiting for review already.");
    const skill = await prisma.skill.create({
      data: {
        name: parsed.data.name,
        slug,
        categoryId: parsed.data.categoryId,
        status: "PENDING",
        suggestedById: me.id,
      },
    });
    updateTag("skills");
    return ok(
      { id: skill.id, name: skill.name },
      "Suggested! It shows on your profile now and in search once an admin approves it.",
    );
  });
}

const pickSchema = z.object({
  wants: z.array(z.object({ skillId: z.string().min(1).max(40), currentLevel: levelSchema })).max(12),
  offers: z.array(z.object({ skillId: z.string().min(1).max(40), level: levelSchema })).max(12),
});

const NEXT_LEVEL = { BEGINNER: "INTERMEDIATE", INTERMEDIATE: "ADVANCED", ADVANCED: "EXPERT", EXPERT: "EXPERT" } as const;

/** Onboarding quick-pick: saves several wants/offers at once (upsert, never deletes). */
export async function saveSkillPicks(input: z.input<typeof pickSchema>): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const parsed = pickSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { wants, offers } = parsed.data;
    const ids = [...new Set([...wants.map((w) => w.skillId), ...offers.map((o) => o.skillId)])];
    const usable = await prisma.skill.count({ where: { id: { in: ids }, OR: [{ status: "APPROVED" }, { status: "PENDING", suggestedById: me.id }] } });
    assert(usable === ids.length, "Pick skills from the list.");
    await prisma.$transaction([
      ...wants.map((w) =>
        prisma.userSkillWant.upsert({
          where: { userId_skillId: { userId: me.id, skillId: w.skillId } },
          create: { userId: me.id, skillId: w.skillId, currentLevel: w.currentLevel, targetLevel: NEXT_LEVEL[w.currentLevel] },
          update: { currentLevel: w.currentLevel, targetLevel: NEXT_LEVEL[w.currentLevel] },
        }),
      ),
      ...offers.map((o) =>
        prisma.userSkillOffer.upsert({
          where: { userId_skillId: { userId: me.id, skillId: o.skillId } },
          create: { userId: me.id, skillId: o.skillId, level: o.level },
          update: { level: o.level },
        }),
      ),
    ]);
    refresh();
    return ok(undefined);
  });
}
