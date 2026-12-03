import { Compass03, Lightbulb02, Stars02 } from "@untitledui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, EmptyNote, PageHeader, PageSkeleton } from "@/components/app/ui";
import { BadgeWithDot } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Reveal } from "@/components/motion/reveal";
import { PersonCard } from "@/components/people/person-card";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { getMatchesFor, getSkillSuggestionsFor, type MatchView } from "@/lib/recommendation";

export const metadata: Metadata = { title: "Matches for you" };

const KIND = {
  swap: { label: "Perfect swap", color: "success" },
  teacher: { label: "Can teach you", color: "brand" },
  learner: { label: "Wants to learn from you", color: "blue" },
  related: { label: "Related skills", color: "gray" },
} as const;

function MatchGrid({ list }: { list: MatchView[] }) {
  return (
    <Reveal stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((m) => {
        const pct = Math.round(m.score * 100);
        return (
          <PersonCard
            key={m.userId}
            p={{
              ...m.person,
              skills: m.teachesNames.length ? m.teachesNames : m.learnsNames.map((name) => ({ name })),
              rating: m.rating,
              ratingCount: m.ratingCount,
              nextSlot: m.nextSlot,
            }}
            highlight={
              <div className="flex flex-col gap-3 rounded-xl bg-secondary_alt p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <BadgeWithDot type="modern" size="sm" color={KIND[m.kind].color}>
                    {KIND[m.kind].label}
                  </BadgeWithDot>
                  <span className="text-sm font-semibold text-primary tabular-nums">{pct}% match</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-quaternary" role="img" aria-label={`${pct}% match`}>
                  <div className="h-full rounded-full bg-brand-solid" style={{ width: `${pct}%` }} />
                </div>
                <ul className="flex flex-col gap-1.5">
                  {m.reasons.slice(0, 2).map((r) => (
                    <li key={r} className="flex gap-2 text-sm text-secondary">
                      <span className="mt-2 size-1 shrink-0 rounded-full bg-fg-quaternary" />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            }
          />
        );
      })}
    </Reveal>
  );
}

async function Content() {
  const me = await requireUser();
  const [matches, suggestions] = await Promise.all([getMatchesFor(me.id), getSkillSuggestionsFor(me.id)]);
  const swaps = matches.filter((m) => m.kind === "swap");
  const rest = matches.filter((m) => m.kind !== "swap");

  if (matches.length === 0) {
    return (
      <EmptyNote
        icon={Stars02}
        title="No matches yet"
        description="Add skills you want to learn, and ones you can teach, so we can find people for you."
        action={<Button href={ROUTES.skills}>Add skills</Button>}
      />
    );
  }

  return (
    <>
      {swaps.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold text-primary">Perfect swaps</h2>
            <p className="text-sm text-tertiary">They teach what you want to learn, and want to learn what you teach.</p>
          </div>
          <MatchGrid list={swaps} />
        </section>
      )}
      {rest.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-primary">More people for you</h2>
          <MatchGrid list={rest} />
        </section>
      )}
      {suggestions.length > 0 && (
        <Card icon={Lightbulb02} title="Skills you might want to learn" description="Skills that often go together with yours on campus.">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {suggestions.map((s) => (
              <li key={s.skillId}>
                <Link href={`${ROUTES.explore}?skill=${s.skillId}`} className="group flex flex-col gap-0.5 rounded-xl p-3.5 ring-1 ring-secondary transition-colors hover:bg-primary_hover">
                  <span className="text-sm font-semibold text-primary group-hover:text-brand-secondary">{s.name}</span>
                  <span className="text-sm text-tertiary">
                    Often paired with {s.becauseName} · {s.teachers} {s.teachers === 1 ? "teacher" : "teachers"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

export default function MatchesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Recommended"
        title="Matches for you"
        description="Ranked from a graph of who teaches and who wants what across campus. Each card tells you why."
        actions={
          <Button color="secondary" href={ROUTES.explore} iconLeading={<Compass03 data-icon className="size-5" />}>
            Browse everyone
          </Button>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
