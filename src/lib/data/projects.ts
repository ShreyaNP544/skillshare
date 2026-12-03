import "server-only";
import { notFound } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import type { ProjectStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const person = {
  id: true,
  name: true,
  username: true,
  avatarUrl: true,
} as const;

export async function listProjects(
  filters: {
    q?: string;
    skill?: string;
    status?: ProjectStatus;
    mine?: boolean;
  },
  viewerId: string,
) {
  const where: Prisma.ProjectWhereInput = {
    ...(filters.mine
      ? {
          OR: [
            { ownerId: viewerId },
            {
              requests: { some: { requesterId: viewerId, status: "ACCEPTED" } },
            },
          ],
        }
      : {
          status: filters.status ?? { not: "DONE" },
          owner: {
            status: "ACTIVE",
            blocking: { none: { blockedId: viewerId } },
          },
        }),
    ...(filters.q
      ? {
          OR: [
            { title: { contains: filters.q, mode: "insensitive" } },
            { description: { contains: filters.q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(filters.skill ? { skills: { some: { skillId: filters.skill } } } : {}),
  };
  const rows = await prisma.project.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 60,
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      teamSize: true,
      createdAt: true,
      owner: { select: person },
      skills: { select: { skill: { select: { id: true, name: true } } } },
      _count: { select: { requests: { where: { status: "ACCEPTED" } } } },
    },
  });
  return rows.map((p) => ({ ...p, members: p._count.requests + 1 }));
}

export type ProjectListItem = Awaited<ReturnType<typeof listProjects>>[number];

export async function getProject(projectId: string, viewerId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      teamSize: true,
      createdAt: true,
      ownerId: true,
      owner: { select: person },
      skills: { select: { skill: { select: { id: true, name: true } } } },
      requests: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          status: true,
          pitch: true,
          createdAt: true,
          requesterId: true,
          requester: { select: person },
        },
      },
    },
  });
  if (!project) notFound();
  const isOwner = project.ownerId === viewerId;
  const blocked = await prisma.block.count({
    where: { blockerId: project.ownerId, blockedId: viewerId },
  });
  if (blocked && !isOwner) notFound();

  const members = project.requests
    .filter((r) => r.status === "ACCEPTED")
    .map((r) => ({ requestId: r.id, ...r.requester }));
  const mine =
    project.requests.filter((r) => r.requesterId === viewerId).at(-1) ?? null;
  return {
    ...project,
    isOwner,
    members,
    // Pitches from other applicants are only visible to the owner.
    pending: isOwner
      ? project.requests.filter((r) => r.status === "REQUESTED")
      : [],
    myRequest: mine ? { id: mine.id, status: mine.status } : null,
    full: members.length + 1 >= project.teamSize,
  };
}

export type ProjectDetail = Awaited<ReturnType<typeof getProject>>;
