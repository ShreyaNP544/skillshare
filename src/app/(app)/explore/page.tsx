import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyNote, PageHeader, Skeleton } from "@/components/app/ui";
import {
  ExploreFilters,
  ExplorePagination,
  ResultsLayout,
} from "@/components/explore/explore-filters";
import { PersonCard } from "@/components/people/person-card";
import { requireUser } from "@/lib/auth/dal";
import {
  type ExploreFilters as Filters,
  getDepartments,
  searchPeople,
} from "@/lib/data/explore";
import { getSkillCatalogue } from "@/lib/data/skills";
import { toSkillOptions } from "@/utils/skills";

export const metadata: Metadata = { title: "Explore" };

type Search = Promise<Record<string, string | string[] | undefined>>;

async function FiltersPanel() {
  const [catalogue, departments] = await Promise.all([
    getSkillCatalogue(),
    getDepartments(),
  ]);
  return (
    <ExploreFilters
      skills={toSkillOptions(catalogue)}
      categories={catalogue.map((c) => ({ id: c.id, name: c.name }))}
      departments={departments}
    />
  );
}

async function Results({ searchParams }: { searchParams: Search }) {
  const me = await requireUser();
  const raw = await searchParams;
  const filters = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  ) as Filters;
  const { results, total, page, totalPages } = await searchPeople(
    filters,
    me.id,
  );

  if (total === 0)
    return (
      <EmptyNote
        title="No one matches those filters"
        description="Try a broader skill, a lower level, or clear some filters."
      />
    );
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-tertiary">
        {total} {total === 1 ? "person" : "people"} found
      </p>
      <ResultsLayout>
        {results.map((r) => (
          <PersonCard
            key={r.id}
            p={{
              ...r,
              skills: r.offers.map((o) => ({
                name: o.skill.name,
                level: o.level,
              })),
              nextSlot: r.nextSlot,
            }}
          />
        ))}
      </ResultsLayout>
      <ExplorePagination page={page} totalPages={totalPages} />
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton
        <Skeleton key={i} className="h-56" />
      ))}
    </div>
  );
}

export default function ExplorePage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <>
      <PageHeader
        title="Explore"
        description="Find students who can teach you, filtered by skill, level and when they're free."
      />
      <Suspense fallback={<Skeleton className="h-40" />}>
        <FiltersPanel />
      </Suspense>
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}
