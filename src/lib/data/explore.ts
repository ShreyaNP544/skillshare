import "server-only";
import { PAGE_SIZE } from "@/constants/app";
import { LEVEL_RANK, SKILL_LEVELS } from "@/constants/skills";
import type { Prisma } from "@/generated/prisma/client";
import type { SessionFormat, SkillLevel } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { getMatchesFor } from "@/lib/recommendation";
import { addDays } from "@/utils/date";
import { getUserStats } from "./stats";

export type ExploreFilters = {
  q?: string;
  skill?: string;
  category?: string;
  level?: SkillLevel;
  format?: SessionFormat;
  within?: "7" | "14";
  department?: string;
  year?: string;
  minRating?: string;
  sort?: "best" | "rating" | "sessions" | "soonest";
  page?: string;
};

const RESULT_CAP = 500;

/**
 * People search. Filters run in SQL; rating filter and sorting run in memory on the
 * (campus-sized) result so they can use the shared stats + recommendation score.
 * Blocked users (either direction) never appear.
 */
export async function searchPeople(filters: ExploreFilters, viewerId: string) {
  const now = new Date();
  const q = filters.q?.trim();
  const levels = filters.level
    ? SKILL_LEVELS.filter(
        (l) => LEVEL_RANK[l] >= LEVEL_RANK[filters.level as SkillLevel],
      )
    : undefined;

  const offerWhere: Prisma.UserSkillOfferWhereInput = {
    hidden: false,
    skill: {
      status: "APPROVED",
      ...(filters.skill ? { id: filters.skill } : {}),
      ...(filters.category ? { categoryId: filters.category } : {}),
    },
    ...(levels ? { level: { in: levels } } : {}),
    ...(filters.format && filters.format !== "BOTH"
      ? { format: { in: [filters.format, "BOTH"] } }
      : {}),
  };

  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
    select: { blockerId: true, blockedId: true },
  });
  const hidden = [
    viewerId,
    ...blocks.map((b) =>
      b.blockerId === viewerId ? b.blockedId : b.blockerId,
    ),
  ];

  // The keyword matches a person's name OR one of their (filtered) skill names.
  const keyword: Prisma.UserWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          {
            offers: {
              some: {
                ...offerWhere,
                skill: {
                  ...(offerWhere.skill as Prisma.SkillWhereInput),
                  name: { contains: q, mode: "insensitive" },
                },
              },
            },
          },
        ],
      }
    : {};

  const where: Prisma.UserWhereInput = {
    id: { notIn: hidden },
    status: "ACTIVE",
    onboardedAt: { not: null },
    AND: [{ offers: { some: offerWhere } }, keyword],
    ...(filters.department ? { department: filters.department } : {}),
    ...(filters.year ? { year: Number(filters.year) } : {}),
    ...(filters.within
      ? {
          slots: {
            some: {
              status: "OPEN",
              startsAt: { gt: now, lt: addDays(now, Number(filters.within)) },
            },
          },
        }
      : {}),
  };

  const users = await prisma.user.findMany({
    where,
    take: RESULT_CAP,
    select: {
      id: true,
      name: true,
      username: true,
      avatarUrl: true,
      department: true,
      year: true,
      offers: {
        where: offerWhere,
        select: {
          skillId: true,
          level: true,
          skill: { select: { name: true } },
        },
        take: 4,
      },
      slots: {
        where: { status: "OPEN", startsAt: { gt: now } },
        orderBy: { startsAt: "asc" },
        take: 1,
        select: { startsAt: true },
      },
    },
  });

  const [stats, matches] = await Promise.all([
    getUserStats(users.map((u) => u.id)),
    getMatchesFor(viewerId, 200),
  ]);
  const matchScore = new Map(matches.map((m) => [m.userId, m.score]));
  const minRating = Number(filters.minRating ?? 0);

  const rows = users
    .map((u) => {
      const s = stats.get(u.id);
      return {
        ...u,
        nextSlot: u.slots[0]?.startsAt ?? null,
        rating: s?.ratingAvg ?? null,
        ratingCount: s?.ratingCount ?? 0,
        completed: s?.completed ?? 0,
        matchScore: matchScore.get(u.id) ?? 0,
      };
    })
    .filter((r) => !minRating || (r.rating ?? 0) >= minRating);

  const sort = filters.sort ?? "best";
  rows.sort((a, b) => {
    if (sort === "rating")
      return (b.rating ?? 0) - (a.rating ?? 0) || b.ratingCount - a.ratingCount;
    if (sort === "sessions") return b.completed - a.completed;
    if (sort === "soonest")
      return (
        (a.nextSlot?.getTime() ?? Infinity) -
        (b.nextSlot?.getTime() ?? Infinity)
      );
    return b.matchScore - a.matchScore || (b.rating ?? 0) - (a.rating ?? 0);
  });

  const page = Math.max(1, Number(filters.page ?? 1) || 1);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  return {
    total: rows.length,
    page,
    totalPages,
    results: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
  };
}

export type ExploreResult = Awaited<
  ReturnType<typeof searchPeople>
>["results"][number];

export async function getDepartments() {
  const rows = await prisma.user.findMany({
    where: { department: { not: null }, onboardedAt: { not: null } },
    distinct: ["department"],
    select: { department: true },
  });
  return rows.map((r) => r.department!).sort();
}
