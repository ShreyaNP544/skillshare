import { Globe02, Link01, Lock03, MarkerPin02, Monitor04 } from "@untitledui/icons";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, EmptyNote, LevelMeter, PageSkeleton, SkillBadge, Stars, UserAvatar } from "@/components/app/ui";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Reveal } from "@/components/motion/reveal";
import { RequestDialog } from "@/components/people/request-dialog";
import { SafetyMenu } from "@/components/people/safety-menu";
import { ROUTES } from "@/constants/routes";
import { FORMAT_LABEL, LEVEL_LABEL } from "@/constants/skills";
import { requireUser } from "@/lib/auth/dal";
import { getPublicProfile, getRequestOptions } from "@/lib/data/profile";
import { formatTime, startOfDayKey, timeAgo } from "@/utils/date";

export const metadata: Metadata = { title: "Profile" };

type Params = Promise<{ username: string }>;

/** A soft two-tone banner, stable per person (no stock "gradient blob"). */
function bannerFor(name: string) {
  const hues = [262, 222, 198, 160, 24, 330];
  const h = hues[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % hues.length];
  return `radial-gradient(120% 140% at 0% 0%, hsl(${h} 90% 92%) 0%, transparent 60%), radial-gradient(120% 140% at 100% 100%, hsl(${(h + 40) % 360} 80% 90%) 0%, transparent 55%), hsl(${h} 30% 97%)`;
}

async function Content({ params }: { params: Params }) {
  const me = await requireUser();
  const { username } = await params;
  const p = await getPublicProfile(decodeURIComponent(username), me.id);
  const options = p.isSelf ? null : await getRequestOptions(p.id, me.id);
  const first = p.name.split(" ")[0];
  const links = [
    { href: p.githubUrl, label: "GitHub" },
    { href: p.linkedinUrl, label: "LinkedIn" },
    { href: p.portfolioUrl, label: "Portfolio" },
  ].filter((l): l is { href: string; label: string } => Boolean(l.href));

  const days = new Map<string, typeof p.slots>();
  for (const s of p.slots) days.set(startOfDayKey(s.startsAt), [...(days.get(startOfDayKey(s.startsAt)) ?? []), s]);

  return (
    <>
      <Reveal className="overflow-hidden rounded-2xl bg-primary shadow-xs ring-1 ring-secondary">
        <div className="h-32 md:h-40" style={{ background: bannerFor(p.name) }} />
        <div className="flex flex-col gap-5 px-5 pb-6 md:px-8">
          <div className="-mt-12 flex flex-col gap-4 md:-mt-14 md:flex-row md:items-end md:justify-between">
            <div className="flex items-end gap-5">
              <div className="rounded-full bg-primary p-1 shadow-lg">
                <UserAvatar name={p.name} src={p.avatarUrl} size="2xl" className="size-24! md:size-28!" />
              </div>
              <div className="flex flex-col gap-1 pt-12 pb-1 md:pt-16">
                <h1 className="text-display-xs font-semibold tracking-tight text-primary">{p.name}</h1>
                <p className="text-md text-tertiary">
                  @{p.username}
                  {p.department && ` · ${p.department}`}
                  {p.year && ` · Year ${p.year}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {p.isSelf ? (
                <Button color="secondary" href={ROUTES.settings}>
                  Edit profile
                </Button>
              ) : (
                <>
                  {p.slots.length > 0 && !p.iBlocked && <Button href="#book">Book a session</Button>}
                  <SafetyMenu targetType="USER" targetId={p.id} userId={p.id} iBlocked={p.iBlocked} name={first} />
                </>
              )}
            </div>
          </div>

          {p.bio && <p className="max-w-2xl text-md text-secondary">{p.bio}</p>}

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-secondary pt-5 text-sm">
            <Stars value={p.stats?.ratingAvg ?? null} count={p.stats?.ratingCount} size="md" />
            <span className="text-tertiary">
              <b className="font-semibold text-primary tabular-nums">{p.stats?.taught ?? 0}</b> taught
            </span>
            <span className="text-tertiary">
              <b className="font-semibold text-primary tabular-nums">{p.stats?.learned ?? 0}</b> learned
            </span>
            <span className="text-tertiary">Joined {timeAgo(p.createdAt)}</span>
            {p.badges.map((b) => (
              <Badge key={b.label} type="pill-color" color={b.color} size="sm">
                {b.label}
              </Badge>
            ))}
            {links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-semibold text-brand-secondary hover:underline">
                {l.label === "Portfolio" ? <Globe02 className="size-4" /> : <Link01 className="size-4" />}
                {l.label}
              </a>
            ))}
            <span className="inline-flex items-center gap-1.5 text-xs text-quaternary md:ml-auto">
              <Lock03 className="size-3.5" /> Contact shared only with consent
            </span>
          </div>
        </div>
      </Reveal>

      {p.iBlocked && <EmptyNote title={`You blocked ${first}`} description="Unblock them from the menu to send requests again." />}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card title={`${first} can teach`}>
            {p.offers.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {p.offers.map((o) => (
                  <li key={o.id} className="flex flex-col gap-2 rounded-xl p-4 ring-1 ring-secondary">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-md font-semibold text-primary">
                        {o.skill.name}
                        {o.skill.status === "PENDING" && <span className="ml-2 text-xs font-medium text-warning-primary">pending</span>}
                      </span>
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-tertiary">
                        {LEVEL_LABEL[o.level]} <LevelMeter level={o.level} />
                      </span>
                    </div>
                    {o.description && <p className="text-sm text-tertiary">{o.description}</p>}
                    <span className="mt-auto inline-flex items-center gap-1.5 text-xs text-quaternary">
                      {o.format === "IN_PERSON" ? <MarkerPin02 className="size-3.5" /> : <Monitor04 className="size-3.5" />}
                      {FORMAT_LABEL[o.format]}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-tertiary">Nothing listed yet.</p>
            )}
          </Card>

          <section id="book" className="scroll-mt-24">
            <Card title="Book a time" description={p.isSelf ? "This is what others see." : `Pick a time and tell ${first} what you'd like to learn.`}>
              {p.slots.length === 0 ? (
                <p className="text-sm text-tertiary">No open slots right now.</p>
              ) : (
                <div className="flex flex-col gap-4">
                  {[...days.values()].map((list) => (
                    <div key={startOfDayKey(list[0].startsAt)} className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      <div className="w-28 shrink-0 pt-2">
                        <p className="text-sm font-semibold text-primary">{list[0].startsAt.toLocaleDateString("en-US", { weekday: "long" })}</p>
                        <p className="text-sm text-tertiary">{list[0].startsAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {list.map((s) =>
                          options && !p.iBlocked ? (
                            <RequestDialog
                              key={s.id}
                              triggerLabel={`${formatTime(s.startsAt)}${s.offer ? ` · ${s.offer.skill.name}` : ""}`}
                              ownerName={first}
                              slot={{ id: s.id, startsAt: s.startsAt, endsAt: s.endsAt, offerSkillId: s.offer?.skillId ?? null }}
                              offers={options.ownerOffers.map((o) => ({ skillId: o.skillId, name: o.skill.name, level: o.level }))}
                              myOffers={options.myOffers.map((o) => ({ skillId: o.skillId, name: o.skill.name }))}
                              theyWant={p.wants.map((w) => w.skillId)}
                            />
                          ) : (
                            <span key={s.id} className="rounded-lg px-3 py-2 text-sm font-semibold text-secondary ring-1 ring-secondary">
                              {formatTime(s.startsAt)}
                            </span>
                          ),
                        )}
                      </div>
                    </div>
                  ))}
                  <p className="inline-flex items-center gap-1.5 text-xs text-tertiary">
                    {p.slots[0].format === "IN_PERSON" ? <MarkerPin02 className="size-3.5" /> : <Monitor04 className="size-3.5" />}
                    {p.slots[0].location ?? "Online"} · one hour each, in your local time
                  </p>
                </div>
              )}
            </Card>
          </section>

          <Card title="Reviews" description={p.stats?.ratingCount ? `${p.stats.ratingCount} from completed sessions` : undefined}>
            {p.feedback.length === 0 ? (
              <p className="text-sm text-tertiary">No reviews yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-secondary">
                {p.feedback.map((f) => (
                  <li key={f.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                    <UserAvatar name={f.author.name} src={f.author.avatarUrl} size="md" />
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-primary">{f.author.name}</span>
                        <span className="text-xs text-quaternary">{timeAgo(f.createdAt)}</span>
                      </div>
                      <span className="flex items-center gap-2 text-xs text-tertiary">
                        <span className="text-[#FDB022]">{"★".repeat(f.rating)}</span>
                        {f.asTeacher ? "Learned" : "Taught"} {f.request.skill.name}
                      </span>
                      {f.comment && <p className="text-sm text-secondary">{f.comment}</p>}
                      {f.tags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {f.tags.map((t) => (
                            <span key={t} className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card title="Wants to learn">
            {p.wants.length ? (
              <ul className="flex flex-col gap-3">
                {p.wants.map((w) => (
                  <li key={w.skillId} className="flex items-center justify-between gap-2">
                    <SkillBadge name={w.skill.name} pending={w.skill.status === "PENDING"} />
                    <span className="text-xs text-tertiary">
                      {LEVEL_LABEL[w.currentLevel]} → {LEVEL_LABEL[w.targetLevel]}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-tertiary">Nothing listed yet.</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

export default function ProfilePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
