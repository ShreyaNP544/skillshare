import type { Metadata } from "next";
import { Suspense } from "react";
import {
  SkillCatalogueTools,
  SkillReviewActions,
} from "@/components/admin/admin-actions";
import { Card, PageHeader, PageSkeleton } from "@/components/app/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import { listSkillsAdmin } from "@/lib/data/admin";
import { timeAgo } from "@/utils/date";
import { toSkillOptions } from "@/utils/skills";

export const metadata: Metadata = { title: "Skill catalogue" };

async function Content() {
  await requireAdminPage();
  const { categories, pending } = await listSkillsAdmin();
  return (
    <>
      <Card
        title="Suggestions to review"
        description="Students can use their suggestion on their own profile; approving makes it searchable for everyone."
      >
        {pending.length === 0 ? (
          <p className="text-sm text-tertiary">Nothing to review.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-secondary">
            {pending.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-md font-medium text-primary">{s.name}</p>
                  <p className="text-sm text-tertiary">
                    {s.category.name} · suggested by{" "}
                    {s.suggestedBy?.name ?? "unknown"} · {timeAgo(s.createdAt)}
                  </p>
                </div>
                <SkillReviewActions skillId={s.id} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Manage catalogue">
        <SkillCatalogueTools
          options={toSkillOptions(categories)}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        />
      </Card>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => (
          <Card
            key={c.id}
            title={c.name}
            description={`${c.skills.length} skills`}
          >
            <ul className="flex flex-col gap-1.5 text-sm">
              {c.skills.map((s) => (
                <li key={s.id} className="flex justify-between">
                  <span className="text-secondary">{s.name}</span>
                  <span className="text-tertiary">
                    {s._count.offers} teach · {s._count.wants} want
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}

export default function AdminSkillsPage() {
  return (
    <>
      <PageHeader
        title="Skill catalogue"
        description="One shared list keeps search working: no duplicate “JS” and “JavaScript”."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
