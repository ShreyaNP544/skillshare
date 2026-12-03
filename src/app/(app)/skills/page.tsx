import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageHeader, PageSkeleton } from "@/components/app/ui";
import { OfferEditor, WantEditor } from "@/components/skills/skill-editors";
import { requireUser } from "@/lib/auth/dal";
import { getOwnSkills } from "@/lib/data/profile";
import { getSkillOptionsFor } from "@/lib/data/skills";
import { toSkillOptions } from "@/utils/skills";

export const metadata: Metadata = { title: "My skills" };

async function Content() {
  const me = await requireUser();
  const [{ offers, wants }, { catalogue, pending }] = await Promise.all([
    getOwnSkills(me.id),
    getSkillOptionsFor(me.id),
  ]);
  const options = toSkillOptions(catalogue, pending);
  const categories = catalogue.map((c) => ({ id: c.id, name: c.name }));
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card
        title="Skills I can teach"
        description="Shown on your profile and used to match you with learners."
      >
        <OfferEditor
          offers={offers}
          options={options}
          categories={categories}
        />
      </Card>
      <Card
        title="Skills I want to learn"
        description="Used to find teachers and perfect swaps for you."
      >
        <WantEditor wants={wants} options={options} categories={categories} />
      </Card>
    </div>
  );
}

export default function SkillsPage() {
  return (
    <>
      <PageHeader
        title="My skills"
        description="What you teach and what you want to learn. Levels go Beginner → Intermediate → Advanced → Expert."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
