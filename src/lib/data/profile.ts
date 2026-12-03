import "server-only";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { badgesFor, getUserStats, isFeedbackRevealed } from "./stats";

/** The signed-in user's own profile, including private fields. Never pass another user's id. */
export async function getOwnProfile(userId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      avatarUrl: true,
      department: true,
      year: true,
      bio: true,
      githubUrl: true,
      linkedinUrl: true,
      portfolioUrl: true,
      phone: true,
      whatsapp: true,
      emailNotifications: true,
      onboardedAt: true,
    },
  });
}

export async function getOwnSkills(userId: string) {
  const [offers, wants] = await Promise.all([
    prisma.userSkillOffer.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        skillId: true,
        level: true,
        format: true,
        description: true,
        proofUrl: true,
        hidden: true,
        skill: { select: { name: true, status: true } },
      },
    }),
    prisma.userSkillWant.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        skillId: true,
        currentLevel: true,
        targetLevel: true,
        note: true,
        skill: { select: { name: true, status: true } },
      },
    }),
  ]);
  return { offers, wants };
}

/**
 * Public profile DTO. Contact fields (email, phone, WhatsApp) are deliberately not selected:
 * they only travel through the per-request consent flow.
 */
export async function getPublicProfile(username: string, viewerId: string) {
  const user = await prisma.user.findFirst({
    where: { username, status: "ACTIVE", emailVerifiedAt: { not: null } },
    select: {
      id: true,
      name: true,
      username: true,
      avatarUrl: true,
      department: true,
      year: true,
      bio: true,
      githubUrl: true,
      linkedinUrl: true,
      portfolioUrl: true,
      createdAt: true,
      offers: {
        where: { hidden: false },
        select: {
          id: true,
          skillId: true,
          level: true,
          format: true,
          description: true,
          proofUrl: true,
          skill: { select: { name: true, status: true } },
        },
      },
      wants: {
        select: {
          skillId: true,
          currentLevel: true,
          targetLevel: true,
          note: true,
          skill: { select: { name: true, status: true } },
        },
      },
    },
  });
  if (!user) notFound();

  const isSelf = user.id === viewerId;
  const [blockedMe, iBlocked, stats, feedback, slots] = await Promise.all([
    prisma.block.count({ where: { blockerId: user.id, blockedId: viewerId } }),
    prisma.block.count({ where: { blockerId: viewerId, blockedId: user.id } }),
    getUserStats([user.id]),
    prisma.feedback.findMany({
      where: { subjectId: user.id, hidden: false },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        rating: true,
        comment: true,
        tags: true,
        createdAt: true,
        author: { select: { name: true, username: true, avatarUrl: true } },
        request: {
          select: {
            completedAt: true,
            ownerId: true,
            skill: { select: { name: true } },
            _count: { select: { feedback: true } },
          },
        },
      },
    }),
    prisma.slot.findMany({
      where: { ownerId: user.id, status: "OPEN", startsAt: { gt: new Date() } },
      orderBy: { startsAt: "asc" },
      take: 12,
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        format: true,
        location: true,
        offer: { select: { skillId: true, skill: { select: { name: true } } } },
      },
    }),
  ]);
  if (blockedMe && !isSelf) notFound();

  // Pending skills are only visible to their owner.
  const visible = <T extends { skill: { status: string } }>(list: T[]) =>
    list.filter(
      (x) =>
        x.skill.status === "APPROVED" ||
        (isSelf && x.skill.status === "PENDING"),
    );
  const s = stats.get(user.id);

  return {
    ...user,
    offers: visible(user.offers),
    wants: visible(user.wants),
    isSelf,
    iBlocked: iBlocked > 0,
    stats: s,
    badges: badgesFor(s),
    feedback: feedback
      .filter((f) =>
        isFeedbackRevealed(f.request._count.feedback, f.request.completedAt),
      )
      .slice(0, 8)
      .map((f) => ({ ...f, asTeacher: f.request.ownerId === user.id })),
    slots,
  };
}

export type PublicProfile = Awaited<ReturnType<typeof getPublicProfile>>;

/** What the request modal needs: the owner's skills + the viewer's skills (for a swap). */
export async function getRequestOptions(ownerId: string, viewerId: string) {
  const [ownerOffers, myOffers] = await Promise.all([
    prisma.userSkillOffer.findMany({
      where: { userId: ownerId, hidden: false, skill: { status: "APPROVED" } },
      select: {
        id: true,
        skillId: true,
        level: true,
        skill: { select: { name: true } },
      },
    }),
    prisma.userSkillOffer.findMany({
      where: { userId: viewerId, skill: { status: "APPROVED" } },
      select: { skillId: true, skill: { select: { name: true } } },
    }),
  ]);
  return { ownerOffers, myOffers };
}

/** Checklist for the dashboard's "profile strength" card. */
export async function getProfileChecklist(userId: string) {
  const [user, offers, wants, slots] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { avatarUrl: true, bio: true, department: true } }),
    prisma.userSkillOffer.count({ where: { userId } }),
    prisma.userSkillWant.count({ where: { userId } }),
    prisma.slot.count({ where: { ownerId: userId, status: "OPEN", startsAt: { gt: new Date() } } }),
  ]);
  const items = [
    { key: "photo", label: "Add a profile photo", done: Boolean(user.avatarUrl), href: "/settings" },
    { key: "bio", label: "Write a short bio", done: Boolean(user.bio && user.department), href: "/settings" },
    { key: "teach", label: "Add a skill you can teach", done: offers > 0, href: "/skills" },
    { key: "learn", label: "Add a skill to learn", done: wants > 0, href: "/skills" },
    { key: "slot", label: "Publish an open slot", done: slots > 0, href: "/availability" },
  ];
  return { items, percent: Math.round((items.filter((i) => i.done).length / items.length) * 100) };
}
