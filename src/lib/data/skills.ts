import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";

/** Approved catalogue grouped by category. Shared by everyone, so it's cached; admin edits call updateTag("skills"). */
export async function getSkillCatalogue() {
  "use cache";
  cacheTag("skills");
  cacheLife("hours");
  return prisma.skillCategory.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      skills: {
        where: { status: "APPROVED" },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      },
    },
  });
}

export type Catalogue = Awaited<ReturnType<typeof getSkillCatalogue>>;

/** Catalogue + the viewer's own pending suggestions (usable on their own profile only). */
export async function getSkillOptionsFor(userId: string) {
  const [catalogue, pending] = await Promise.all([
    getSkillCatalogue(),
    prisma.skill.findMany({
      where: { suggestedById: userId, status: "PENDING" },
      select: { id: true, name: true, categoryId: true },
    }),
  ]);
  return { catalogue, pending };
}

/** Most-listed skills on campus (offered + wanted), for onboarding quick picks. */
export async function getPopularSkillIds(limit = 12) {
  const [offers, wants] = await Promise.all([
    prisma.userSkillOffer.groupBy({ by: ["skillId"], _count: true }),
    prisma.userSkillWant.groupBy({ by: ["skillId"], _count: true }),
  ]);
  const score = new Map<string, number>();
  for (const r of [...offers, ...wants]) score.set(r.skillId, (score.get(r.skillId) ?? 0) + r._count);
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id);
}
