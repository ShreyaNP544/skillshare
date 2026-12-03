import {
  ArrowRight,
  BookOpen01,
  Calendar,
  CalendarPlus01,
  CheckCircle,
  Clock,
  GraduationHat02,
  MarkerPin02,
  MessageSquare02,
  Monitor04,
  Star01,
  Stars02,
} from "@untitledui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Greeting } from "@/components/app/greeting";
import { Card, EmptyNote, MetricCard, PageSkeleton, Skeleton, UserAvatar } from "@/components/app/ui";
import { Button } from "@/components/base/buttons/button";
import { ProgressBar } from "@/components/base/progress-indicators/progress-indicators";
import { Reveal } from "@/components/motion/reveal";
import { RequestList } from "@/components/requests/request-row";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { getProfileChecklist } from "@/lib/data/profile";
import { getDashboard } from "@/lib/data/requests";
import { getMatchesFor } from "@/lib/recommendation";
import { cx } from "@/utils/cx";
import { formatDate, formatTime } from "@/utils/date";

export const metadata: Metadata = { title: "Dashboard" };

type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

function NextUp({ session }: { session: Dashboard["upcoming"][number] | undefined }) {
  if (!session) {
    return (
      <div className="flex h-full flex-col justify-between gap-6 rounded-2xl bg-primary p-6 shadow-xs ring-1 ring-secondary">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-brand-secondary">Next up</p>
          <h2 className="text-xl font-semibold text-primary">No sessions on your calendar</h2>
          <p className="max-w-md text-md text-tertiary">Book time with someone from your matches, or open a slot so others can learn from you.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button href={ROUTES.matches} iconTrailing={<ArrowRight data-icon className="size-4" />}>
            See your matches
          </Button>
          <Button color="secondary" href={ROUTES.availability}>
            Publish a slot
          </Button>
        </div>
      </div>
    );
  }
  const online = !session.slot?.location;
  return (
    <div className="relative flex h-full flex-col justify-between gap-6 overflow-hidden rounded-2xl bg-[#111211] p-6 text-white shadow-xs">
      <svg className="pointer-events-none absolute -top-16 -right-16 size-72 text-white/[0.06]" viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="99" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="70" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="41" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <div className="relative flex flex-col gap-4">
        <p className="text-sm font-semibold text-white/70">Next up · {formatDate(session.startsAt)}</p>
        <div className="flex flex-col gap-1">
          <h2 className="text-display-xs font-semibold tracking-tight">{session.skill.name}</h2>
          <div className="flex items-center gap-2 text-md text-white/80">
            <UserAvatar name={session.other.name} src={session.other.avatarUrl} size="xs" />
            {session.role === "owner" ? "Teaching" : "Learning from"} {session.other.name}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" /> {formatTime(session.startsAt)} – {formatTime(session.endsAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            {online ? <Monitor04 className="size-4" /> : <MarkerPin02 className="size-4" />}
            {session.meetingDetails ? "Details confirmed" : (session.slot?.location ?? "Online")}
          </span>
        </div>
      </div>
      <div className="relative flex flex-wrap gap-3">
        <Button color="secondary" href={ROUTES.request(session.id)}>
          Open session
        </Button>
        <Button color="tertiary" className="text-white hover:bg-white/10 hover:text-white" href={`/api/requests/${session.id}/ics`}>
          Add to calendar
        </Button>
      </div>
    </div>
  );
}

async function MatchesCard({ userId }: { userId: string }) {
  const matches = (await getMatchesFor(userId)).slice(0, 4);
  return (
    <Card
      title="Matches for you"
      description="People who fit what you want to learn"
      actions={
        <Button color="link-color" size="sm" href={ROUTES.matches}>
          See all
        </Button>
      }
    >
      {matches.length === 0 ? (
        <EmptyNote icon={Stars02} title="No matches yet" description="Add a skill you want to learn and we'll find people for you." />
      ) : (
        <ul className="-mx-2 flex flex-col">
          {matches.map((m) => (
            <li key={m.userId}>
              <Link href={ROUTES.profile(m.person.username)} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-primary_hover">
                <UserAvatar name={m.person.name} src={m.person.avatarUrl} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-primary">{m.person.name}</p>
                  <p className="truncate text-sm text-tertiary">{m.kind === "swap" ? "Perfect swap" : (m.teachesNames[0]?.name ?? m.learnsNames[0] ?? "Related skills")}</p>
                </div>
                <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", m.kind === "swap" ? "bg-success-secondary text-success-primary" : "bg-secondary text-secondary")}>
                  {Math.round(m.score * 100)}%
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function ProfileStrength({ userId }: { userId: string }) {
  const { items, percent } = await getProfileChecklist(userId);
  if (percent === 100) return null;
  return (
    <Card title="Profile strength" description="Complete profiles get 3× more requests.">
      <div className="flex flex-col gap-4">
        <ProgressBar value={percent} labelPosition="right" />
        <ul className="flex flex-col gap-1">
          {items.map((i) => (
            <li key={i.key}>
              <Link href={i.href} className={cx("flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-primary_hover", i.done ? "text-tertiary line-through decoration-quaternary" : "font-medium text-secondary")}>
                <CheckCircle className={cx("size-5 shrink-0", i.done ? "text-fg-success-primary" : "text-fg-quaternary")} />
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

async function Content() {
  const me = await requireUser();
  const d = await getDashboard(me.id);
  const needsAction = [...d.toConfirm, ...d.needFeedback];
  const s = d.stats;
  return (
    <>
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <Greeting name={me.name.split(" ")[0]} />
        <div className="flex gap-3">
          <Button color="secondary" iconLeading={<CalendarPlus01 data-icon className="size-5" />} href={ROUTES.availability}>
            Publish a slot
          </Button>
          <Button href={ROUTES.explore}>Find a mentor</Button>
        </div>
      </div>

      <Reveal stagger className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard icon={BookOpen01} label="Sessions taught" value={s?.taught ?? 0} />
        <MetricCard icon={GraduationHat02} label="Sessions learned" value={s?.learned ?? 0} />
        <MetricCard icon={Star01} label="Your rating" value={s?.ratingAvg ? s.ratingAvg.toFixed(1) : "–"} hint={s?.ratingCount ? `${s.ratingCount} reviews` : "no reviews yet"} />
        <MetricCard icon={Clock} label="Hours shared" value={s?.hoursShared ?? 0} hint="hrs" />
      </Reveal>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Reveal delay={0.1}>
            <NextUp session={d.upcoming[0]} />
          </Reveal>

          {needsAction.length > 0 && (
            <Card icon={CheckCircle} title="Needs your action" description="Confirm finished sessions and leave feedback.">
              <RequestList rows={needsAction} empty={null} />
            </Card>
          )}

          <Card
            icon={MessageSquare02}
            title="Requests to answer"
            description="People who want to learn from you"
            actions={
              <Button color="link-color" size="sm" href={ROUTES.requests}>
                View all
              </Button>
            }
          >
            <RequestList rows={d.incoming} empty={<EmptyNote title="No pending requests" description="When someone requests one of your slots, it shows up here." />} />
          </Card>

          <Card
            icon={Calendar}
            title="Coming up"
            actions={
              <Button color="link-color" size="sm" href={`${ROUTES.requests}?box=upcoming`}>
                View all
              </Button>
            }
          >
            <RequestList rows={[...d.upcoming.slice(1), ...d.outgoing]} empty={<EmptyNote title="Nothing else scheduled" description="Accepted sessions and requests you've sent appear here." />} />
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Suspense fallback={<Skeleton className="h-72 rounded-2xl" />}>
            <MatchesCard userId={me.id} />
          </Suspense>
          <Suspense fallback={null}>
            <ProfileStrength userId={me.id} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
