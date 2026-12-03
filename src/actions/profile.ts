"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { assert, safeAction } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  contactSchema,
  type ProfileInput,
  profileSchema,
} from "@/schemas/domain";
import type { ActionResult } from "@/types/action";
import { fromZod, ok } from "@/utils/action-result";

export async function updateProfile(
  input: ProfileInput,
): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    await prisma.user.update({ where: { id: me.id }, data: parsed.data });
    refresh();
    return ok(undefined, "Profile saved.");
  }, "That username is taken.");
}

/** Private contact details. Only ever shown to someone through per-request consent. */
export async function updateContact(input: {
  phone?: string;
  whatsapp?: string;
}): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const parsed = contactSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    await prisma.user.update({ where: { id: me.id }, data: parsed.data });
    refresh();
    return ok(undefined, "Contact details saved (private).");
  });
}

export async function updateEmailPreferences(
  emailNotifications: boolean,
): Promise<ActionResult> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    await prisma.user.update({
      where: { id: me.id },
      data: { emailNotifications },
    });
    refresh();
    return ok(undefined, "Preferences saved.");
  });
}

/**
 * Finishes onboarding without redirecting, and returns the first matches so the
 * last onboarding screen can show immediate value.
 */
export async function finishOnboarding(): Promise<ActionResult<{ matches: { name: string; username: string; avatarUrl: string | null; reason: string; swap: boolean }[] }>> {
  const me = await requireUser({ allowNotOnboarded: true });
  return safeAction(async () => {
    const [offers, wants] = await Promise.all([prisma.userSkillOffer.count({ where: { userId: me.id } }), prisma.userSkillWant.count({ where: { userId: me.id } })]);
    assert(offers + wants > 0, "Add at least one skill you can teach or want to learn.");
    await prisma.user.update({ where: { id: me.id }, data: { onboardedAt: me.onboardedAt ?? new Date() } });
    const { getMatchesFor } = await import("@/lib/recommendation");
    const matches = (await getMatchesFor(me.id, 3)).slice(0, 3);
    return ok({
      matches: matches.map((m) => ({ name: m.person.name, username: m.person.username, avatarUrl: m.person.avatarUrl, reason: m.reasons[0], swap: m.kind === "swap" })),
    });
  });
}
