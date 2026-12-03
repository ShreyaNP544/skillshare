import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageHeader, PageSkeleton } from "@/components/app/ui";
import { ProjectForm } from "@/components/projects/project-form";
import { requireUser } from "@/lib/auth/dal";
import { getSkillCatalogue } from "@/lib/data/skills";
import { toSkillOptions } from "@/utils/skills";

export const metadata: Metadata = { title: "Post a project" };

async function Content() {
  await requireUser();
  const catalogue = await getSkillCatalogue();
  return (
    <Card>
      <ProjectForm options={toSkillOptions(catalogue)} />
    </Card>
  );
}

export default function NewProjectPage() {
  return (
    <>
      <PageHeader
        title="Post a project"
        description="People with the skills you list will be able to ask to join."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
