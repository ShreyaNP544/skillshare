import "server-only";
import { cache } from "react";
import { getUserStats } from "@/lib/data/stats";
import { prisma } from "@/lib/prisma";
import {
  buildGraph,
  type GraphUser,
  type Interaction,
  rankMatches,
  skillDemand,
  suggestSkills,
} from "./graph";

/** Loads the whole campus graph. Campus-sized (thousands of users) fits comfortably in memory. */
export const loadGraph = cache(async () => {
  const [users, sessions] = await Promise.all([
    prisma.user.findMany({
      where: {
        status: "ACTIVE",
        emailVerifiedAt: { not: null },
        onboardedAt: { not: null },
      },
      select: {
        id: true,
        offers: {
          where: { hidden: false, skill: { status: "APPROVED" } },
          select: { skillId: true, level: true, format: true },
        },
        wants: {
          where: { skill: { status: "APPROVED" } },
          select: { skillId: true, currentLevel: true, targetLevel: true },
        },
      },
    }),
    prisma.sessionRequest.findMany({
      where: { status: "COMPLETED" },
      select: {
        ownerId: true,
        requesterId: true,
        feedback: { select: { rating: true } },
      },
    }),
  ]);

  // Each completed session links the two people; good ratings strengthen the link.
  const interactions: Interaction[] = sessions.map((s) => {
    const avg = s.feedback.length
      ? s.feedback.reduce((a, f) => a + f.rating, 0) / s.feedback.length
      : 3;
    return { a: s.ownerId, b: s.requesterId, weight: 0.5 + avg / 10 };
  });
  return buildGraph(users as GraphUser[], interactions);
});

async function blockedIds(meId: string) {
  const rows = await prisma.block.findMany({
    where: { OR: [{ blockerId: meId }, { blockedId: meId }] },
    select: { blockerId: true, blockedId: true },
  });
  return new Set(
    rows.map((b) => (b.blockerId === meId ? b.blockedId : b.blockerId)),
  );
}

export type MatchView = Awaited<ReturnType<typeof getMatchesFor>>[number];

/** Ranked people for the "Matches for you" page, joined with display data and readable reasons. */
export const getMatchesFor = cache(async (meId: string, limit = 24) => {
  const [graph, exclude, stats] = await Promise.all([
    loadGraph(),
    blockedIds(meId),
    getUserStats(),
  ]);
  const matches = rankMatches(graph, meId, stats, exclude, limit);
  if (matches.length === 0) return [];

  const skillIds = new Set(
    matches.flatMap((m) => [
      ...m.teaches.map((t) => t.skillId),
      ...m.learnsFromMe,
      ...m.related.flatMap((r) => [r.skillId, r.via]),
    ]),
  );
  const [people, skills, nextSlots] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: matches.map((m) => m.userId) } },
      select: {
        id: true,
        name: true,
        username: true,
        avatarUrl: true,
        department: true,
        year: true,
      },
    }),
    prisma.skill.findMany({
      where: { id: { in: [...skillIds] } },
      select: { id: true, name: true },
    }),
    prisma.slot.findMany({
      where: {
        ownerId: { in: matches.map((m) => m.userId) },
        status: "OPEN",
        startsAt: { gt: new Date() },
      },
      orderBy: { startsAt: "asc" },
      distinct: ["ownerId"],
      select: { ownerId: true, startsAt: true },
    }),
  ]);
  const person = new Map(people.map((p) => [p.id, p]));
  const name = new Map(skills.map((s) => [s.id, s.name]));
  const next = new Map(nextSlots.map((s) => [s.ownerId, s.startsAt]));

  return matches.flatMap((m) => {
    const p = person.get(m.userId);
    if (!p) return [];
    const reasons: string[] = [];
    if (m.teaches.length)
      reasons.push(
        `Teaches ${m.teaches.map((t) => `${name.get(t.skillId)} (${t.level.toLowerCase()})`).join(", ")}, which you want to learn`,
      );
    if (m.learnsFromMe.length)
      reasons.push(
        `Wants to learn ${m.learnsFromMe.map((id) => name.get(id)).join(", ")}, which you teach`,
      );
    if (m.related.length)
      reasons.push(
        `Teaches ${m.related.map((r) => `${name.get(r.skillId)} (often learned with ${name.get(r.via)})`).join(", ")}`,
      );
    if (!reasons.length)
      reasons.push("Close to you in the campus skill network");
    const s = stats.get(m.userId);
    return [
      {
        ...m,
        person: p,
        reasons,
        teachesNames: m.teaches.map((t) => ({
          name: name.get(t.skillId) ?? "",
          level: t.level,
        })),
        learnsNames: m.learnsFromMe.map((id) => name.get(id) ?? ""),
        rating: s?.ratingAvg ?? null,
        ratingCount: s?.ratingCount ?? 0,
        nextSlot: next.get(m.userId) ?? null,
      },
    ];
  });
});

export const getSkillSuggestionsFor = cache(async (meId: string) => {
  const graph = await loadGraph();
  const suggestions = suggestSkills(graph, meId);
  const skills = await prisma.skill.findMany({
    where: { id: { in: suggestions.flatMap((s) => [s.skillId, s.because]) } },
    select: { id: true, name: true },
  });
  const name = new Map(skills.map((s) => [s.id, s.name]));
  return suggestions.map((s) => ({
    ...s,
    name: name.get(s.skillId) ?? "",
    becauseName: name.get(s.because) ?? "",
  }));
});

/** Admin insight: skills where learners outnumber teachers most. */
export const getSkillDemand = cache(async (limit = 10) => {
  const graph = await loadGraph();
  const demand = skillDemand(graph).slice(0, limit);
  const skills = await prisma.skill.findMany({
    where: { id: { in: demand.map((d) => d.skillId) } },
    select: { id: true, name: true },
  });
  const name = new Map(skills.map((s) => [s.id, s.name]));
  return demand.map((d) => ({ ...d, name: name.get(d.skillId) ?? "" }));
});
