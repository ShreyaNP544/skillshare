import { ArrowLeft } from "@untitledui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, PageSkeleton, UserAvatar } from "@/components/app/ui";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { SafetyMenu } from "@/components/people/safety-menu";
import {
  DecideCollab,
  JoinProject,
  OwnerProjectActions,
} from "@/components/projects/project-actions";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { getProject } from "@/lib/data/projects";
import { getSkillCatalogue } from "@/lib/data/skills";
import { timeAgo } from "@/utils/date";
import { toSkillOptions } from "@/utils/skills";

export const metadata: Metadata = { title: "Project" };

type Params = Promise<{ id: string }>;

async function Content({ params }: { params: Params }) {
  const me = await requireUser();
  const { id } = await params;
  const [p, catalogue] = await Promise.all([
    getProject(id, me.id),
    getSkillCatalogue(),
  ]);
  const team = [
    { ...p.owner, role: "Owner" },
    ...p.members.map((m) => ({ ...m, role: "Member" })),
  ];

  return (
    <>
      <Button
        color="link-gray"
        size="sm"
        href={ROUTES.projects}
        iconLeading={<ArrowLeft data-icon className="size-4" />}
        className="self-start"
      >
        All projects
      </Button>
      <div className="flex flex-col gap-4 border-b border-secondary pb-5 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-display-xs font-semibold text-primary">
            {p.title}
          </h1>
          <p className="text-sm text-tertiary">
            Posted by {p.owner.name} · {timeAgo(p.createdAt)} · {team.length}/
            {p.teamSize} members
          </p>
          <div className="flex flex-wrap gap-1.5">
            {p.skills.map((s) => (
              <Badge key={s.skill.id} type="color" size="md" color="brand">
                {s.skill.name}
              </Badge>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {p.isOwner ? (
            <OwnerProjectActions
              project={{
                id: p.id,
                title: p.title,
                description: p.description,
                teamSize: p.teamSize,
                status: p.status,
                skills: p.skills.map((s) => s.skill),
              }}
              options={toSkillOptions(catalogue)}
            />
          ) : (
            <>
              {p.status === "RECRUITING" || p.myRequest ? (
                <JoinProject
                  projectId={p.id}
                  myRequest={p.myRequest}
                  full={p.full}
                />
              ) : null}
              <SafetyMenu
                targetType="PROJECT"
                targetId={p.id}
                name={p.owner.name}
              />
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card title="About">
            <p className="text-md whitespace-pre-wrap text-secondary">
              {p.description}
            </p>
          </Card>
          {p.isOwner && (
            <Card
              title="Requests to join"
              description="Only you can see these pitches."
            >
              {p.pending.length === 0 ? (
                <p className="text-sm text-tertiary">No pending requests.</p>
              ) : (
                <ul className="flex flex-col gap-4">
                  {p.pending.map((r) => (
                    <li
                      key={r.id}
                      className="flex flex-col gap-3 rounded-lg p-4 ring-1 ring-secondary sm:flex-row sm:items-start"
                    >
                      <Link
                        href={ROUTES.profile(r.requester.username)}
                        className="flex items-center gap-2"
                      >
                        <UserAvatar
                          name={r.requester.name}
                          src={r.requester.avatarUrl}
                          size="sm"
                        />
                        <span className="text-sm font-semibold text-primary">
                          {r.requester.name}
                        </span>
                      </Link>
                      <p className="flex-1 text-sm text-secondary">{r.pitch}</p>
                      <DecideCollab requestId={r.id} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
        <Card title="Team">
          <ul className="flex flex-col gap-3">
            {team.map((m) => (
              <li key={m.id}>
                <Link
                  href={ROUTES.profile(m.username)}
                  className="flex items-center gap-3"
                >
                  <UserAvatar name={m.name} src={m.avatarUrl} size="sm" />
                  <span className="flex-1 text-sm font-medium text-primary">
                    {m.name}
                  </span>
                  <span className="text-xs text-tertiary">{m.role}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

export default function ProjectPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
