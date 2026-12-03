import "server-only";
import { PAGE_SIZE } from "@/constants/app";
import type { Prisma } from "@/generated/prisma/client";
import type { ReportStatus, UserStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { getSkillDemand } from "@/lib/recommendation";
import { getAllowedDomains } from "@/lib/settings";

// Every function here is called only from pages that ran requireAdminPage().

export async function getAdminOverview() {
  const [
    users,
    verified,
    suspended,
    onboarded,
    byStatus,
    openReports,
    pendingSkills,
    topSkills,
    demand,
    projects,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { emailVerifiedAt: { not: null } } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.user.count({ where: { onboardedAt: { not: null } } }),
    prisma.sessionRequest.groupBy({ by: ["status"], _count: true }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.skill.count({ where: { status: "PENDING" } }),
    prisma.userSkillOffer.groupBy({
      by: ["skillId"],
      _count: true,
      orderBy: { _count: { skillId: "desc" } },
      take: 8,
    }),
    getSkillDemand(8),
    prisma.project.count(),
  ]);
  const names = new Map(
    (
      await prisma.skill.findMany({
        where: { id: { in: topSkills.map((t) => t.skillId) } },
        select: { id: true, name: true },
      })
    ).map((s) => [s.id, s.name]),
  );
  const statusCounts = Object.fromEntries(
    byStatus.map((s) => [s.status, s._count]),
  ) as Record<string, number>;
  const decided =
    (statusCounts.COMPLETED ?? 0) +
    (statusCounts.CANCELLED ?? 0) +
    (statusCounts.NO_SHOW ?? 0);
  return {
    users,
    verified,
    suspended,
    onboarded,
    projects,
    statusCounts,
    totalRequests: byStatus.reduce((a, s) => a + s._count, 0),
    completionRate: decided ? (statusCounts.COMPLETED ?? 0) / decided : null,
    openReports,
    pendingSkills,
    topSkills: topSkills.map((t) => ({
      name: names.get(t.skillId) ?? "",
      count: t._count,
    })),
    demand,
  };
}

export async function listUsers(filters: {
  q?: string;
  status?: UserStatus;
  page?: string;
}) {
  const page = Math.max(1, Number(filters.page ?? 1) || 1);
  const where: Prisma.UserWhereInput = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: "insensitive" } },
            { email: { contains: filters.q, mode: "insensitive" } },
            { username: { contains: filters.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE * 2,
      take: PAGE_SIZE * 2,
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        avatarUrl: true,
        role: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
        _count: {
          select: { offers: true, requestsSent: true, requestsReceived: true },
        },
      },
    }),
  ]);
  return {
    rows,
    page,
    totalPages: Math.max(1, Math.ceil(total / (PAGE_SIZE * 2))),
    total,
  };
}

export async function listSkillsAdmin() {
  const [categories, pending] = await Promise.all([
    prisma.skillCategory.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        skills: {
          where: { status: "APPROVED" },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            _count: { select: { offers: true, wants: true } },
          },
        },
      },
    }),
    prisma.skill.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        createdAt: true,
        category: { select: { name: true } },
        suggestedBy: { select: { name: true, username: true } },
      },
    }),
  ]);
  return { categories, pending };
}

export async function listReports(status: ReportStatus = "OPEN") {
  const reports = await prisma.report.findMany({
    where: { status },
    orderBy: { createdAt: status === "OPEN" ? "asc" : "desc" },
    take: 100,
    select: {
      id: true,
      targetType: true,
      targetId: true,
      reason: true,
      details: true,
      status: true,
      resolution: true,
      createdAt: true,
      resolvedAt: true,
      reporter: { select: { name: true, username: true } },
      resolvedBy: { select: { name: true } },
    },
  });
  // Resolve a readable label for each target.
  const ids = (t: string) =>
    reports.filter((r) => r.targetType === t).map((r) => r.targetId);
  const [users, offers, projects, feedback] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: ids("USER") } },
      select: { id: true, name: true, username: true, status: true },
    }),
    prisma.userSkillOffer.findMany({
      where: { id: { in: ids("SKILL_OFFER") } },
      select: {
        id: true,
        hidden: true,
        skill: { select: { name: true } },
        user: { select: { name: true, username: true } },
      },
    }),
    prisma.project.findMany({
      where: { id: { in: ids("PROJECT") } },
      select: { id: true, title: true },
    }),
    prisma.feedback.findMany({
      where: { id: { in: ids("FEEDBACK") } },
      select: {
        id: true,
        comment: true,
        rating: true,
        hidden: true,
        author: { select: { name: true } },
      },
    }),
  ]);
  const label = new Map<
    string,
    { text: string; href?: string; extra?: string }
  >([
    ...users.map(
      (u) =>
        [
          u.id,
          {
            text: `${u.name} (@${u.username})`,
            href: `/u/${u.username}`,
            extra: u.status,
          },
        ] as const,
    ),
    ...offers.map(
      (o) =>
        [
          o.id,
          {
            text: `${o.skill.name} by ${o.user.name}`,
            href: `/u/${o.user.username}`,
            extra: o.hidden ? "hidden" : undefined,
          },
        ] as const,
    ),
    ...projects.map(
      (p) => [p.id, { text: p.title, href: `/projects/${p.id}` }] as const,
    ),
    ...feedback.map(
      (f) =>
        [
          f.id,
          {
            text: `${f.rating}★ by ${f.author.name}: “${f.comment ?? ""}”`,
            extra: f.hidden ? "hidden" : undefined,
          },
        ] as const,
    ),
  ]);
  return reports.map((r) => ({
    ...r,
    target: label.get(r.targetId) ?? { text: "(deleted)" },
  }));
}

export async function listAudit(page = 1) {
  const take = 50;
  const [total, rows] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * take,
      take,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        meta: true,
        createdAt: true,
        actor: { select: { name: true } },
      },
    }),
  ]);
  return { rows, page, totalPages: Math.max(1, Math.ceil(total / take)) };
}

export const getAdminSettings = async () => ({
  domains: await getAllowedDomains(),
});
