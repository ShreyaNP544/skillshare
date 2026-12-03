import { Plus } from "@untitledui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  EmptyNote,
  PageHeader,
  PageSkeleton,
  UserAvatar,
} from "@/components/app/ui";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { listProjects } from "@/lib/data/projects";
import { timeAgo } from "@/utils/date";

export const metadata: Metadata = { title: "Projects" };

type Search = Promise<{ q?: string; skill?: string; mine?: string }>;

const STATUS = {
  RECRUITING: { label: "Recruiting", color: "success" },
  IN_PROGRESS: { label: "In progress", color: "blue" },
  DONE: { label: "Done", color: "gray" },
} as const;

async function List({ searchParams }: { searchParams: Search }) {
  const me = await requireUser();
  const sp = await searchParams;
  const projects = await listProjects(
    { q: sp.q, skill: sp.skill, mine: sp.mine === "1" },
    me.id,
  );
  if (!projects.length) {
    return (
      <EmptyNote
        title={sp.mine ? "You're not on any projects yet" : "No projects yet"}
        description="Post one and list the skills you need."
        action={<Button href={ROUTES.newProject}>Post a project</Button>}
      />
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {projects.map((p) => (
        <Link
          key={p.id}
          href={ROUTES.project(p.id)}
          className="flex flex-col gap-3 rounded-xl bg-primary p-5 shadow-xs ring-1 ring-secondary transition hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-semibold text-primary">{p.title}</h2>
            <Badge type="pill-color" size="sm" color={STATUS[p.status].color}>
              {STATUS[p.status].label}
            </Badge>
          </div>
          <p className="line-clamp-3 text-sm text-tertiary">{p.description}</p>
          <div className="flex flex-wrap gap-1.5">
            {p.skills.map((s) => (
              <Badge key={s.skill.id} type="color" size="sm" color="gray">
                {s.skill.name}
              </Badge>
            ))}
          </div>
          <div className="mt-auto flex items-center justify-between border-t border-secondary pt-3 text-sm text-tertiary">
            <span className="inline-flex items-center gap-2">
              <UserAvatar
                name={p.owner.name}
                src={p.owner.avatarUrl}
                size="xs"
              />{" "}
              {p.owner.name} · {timeAgo(p.createdAt)}
            </span>
            <span>
              {p.members}/{p.teamSize} members
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default function ProjectsPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <>
      <PageHeader
        title="Projects"
        description="Find collaborators, not just teachers. Post what you're building and the skills you need."
        actions={
          <>
            <Button color="secondary" href={`${ROUTES.projects}?mine=1`}>
              My projects
            </Button>
            <Button
              href={ROUTES.newProject}
              iconLeading={<Plus data-icon className="size-5" />}
            >
              Post a project
            </Button>
          </>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </>
  );
}
