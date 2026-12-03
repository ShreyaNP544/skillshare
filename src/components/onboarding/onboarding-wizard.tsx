"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen01,
  Calendar,
  Check,
  CheckCircle,
  Flag05,
  GraduationHat02,
  Target04,
  User01,
  Users01,
} from "@untitledui/icons";
import Link from "next/link";
import { type FC, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { finishOnboarding, updateProfile } from "@/actions/profile";
import { saveSkillPicks } from "@/actions/skills";
import { createSlotBatch } from "@/actions/slots";
import { Logo } from "@/components/app/logo";
import { UserAvatar } from "@/components/app/ui";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { TextArea } from "@/components/base/textarea/textarea";
import { DEPARTMENTS, YEARS } from "@/constants/app";
import { ROUTES } from "@/constants/routes";
import { gsap, MOTION, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { type Goal, type StepId, stepsFor, useOnboardingStore } from "@/stores/onboarding-store";
import { toast } from "@/stores/toast-store";
import { cx } from "@/utils/cx";
import { type PickerCategory, SkillPicker } from "./skill-picker";

type Profile = { name: string; username: string; avatarUrl: string | null; department: string | null; year: number | null; bio: string | null };
type Match = { name: string; username: string; avatarUrl: string | null; reason: string; swap: boolean };

const STEP_META: Record<StepId, { title: string; hint: string; icon: FC<{ className?: string }> }> = {
  goals: { title: "Your goals", hint: "What brings you here", icon: Target04 },
  about: { title: "About you", hint: "What others will see", icon: User01 },
  learn: { title: "Learn", hint: "Skills you want", icon: GraduationHat02 },
  teach: { title: "Teach", hint: "Skills you can share", icon: BookOpen01 },
  time: { title: "Availability", hint: "When you're free", icon: Calendar },
  done: { title: "All set", hint: "Your first matches", icon: Flag05 },
};

const GOALS: { id: Goal; title: string; body: string; icon: FC<{ className?: string }> }[] = [
  { id: "learn", title: "Learn new skills", body: "Find students who can teach you, one-on-one.", icon: GraduationHat02 },
  { id: "teach", title: "Teach and mentor", body: "Share what you know and build your reputation.", icon: BookOpen01 },
  { id: "build", title: "Find teammates", body: "Meet people with the skills your project needs.", icon: Users01 },
];

/** Presets → concrete one-hour slots in the viewer's local time over the next week. */
const TIME_PRESETS = [
  { id: "weekday-evening", title: "Weekday evenings", body: "Mon–Fri · 6–7 PM", days: [1, 2, 3, 4, 5], hour: 18, take: 3 },
  { id: "weekday-lunch", title: "Lunch breaks", body: "Mon–Fri · 1–2 PM", days: [1, 2, 3, 4, 5], hour: 13, take: 2 },
  { id: "weekend-morning", title: "Weekend mornings", body: "Sat–Sun · 10–11 AM", days: [0, 6], hour: 10, take: 2 },
  { id: "weekend-afternoon", title: "Weekend afternoons", body: "Sat–Sun · 3–4 PM", days: [0, 6], hour: 15, take: 2 },
];

function slotsFromPresets(ids: string[]) {
  const out: { startsAt: string; endsAt: string }[] = [];
  for (const p of TIME_PRESETS.filter((t) => ids.includes(t.id))) {
    let found = 0;
    for (let d = 1; d <= 8 && found < p.take; d++) {
      const day = new Date();
      day.setDate(day.getDate() + d);
      if (!p.days.includes(day.getDay())) continue;
      day.setHours(p.hour, 0, 0, 0);
      out.push({ startsAt: day.toISOString(), endsAt: new Date(day.getTime() + 3600_000).toISOString() });
      found++;
    }
  }
  return out;
}

function SelectCard({ selected, onPress, icon: Icon, title, body }: { selected: boolean; onPress: () => void; icon: FC<{ className?: string }>; title: string; body: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onPress}
      className={cx(
        "group relative flex items-start gap-4 rounded-xl p-4 text-left ring-1 transition-all duration-200 ring-inset active:scale-[0.99]",
        selected ? "bg-brand-primary_alt ring-2 ring-brand" : "bg-primary ring-primary hover:bg-primary_hover",
      )}
    >
      <span className={cx("flex size-10 shrink-0 items-center justify-center rounded-lg ring-1 transition-colors ring-inset", selected ? "bg-brand-solid text-white ring-transparent" : "bg-primary text-fg-quaternary ring-primary")}>
        <Icon className="size-5" />
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-md font-semibold text-primary">{title}</span>
        <span className="text-sm text-tertiary">{body}</span>
      </span>
      <span className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md ring-1 transition-all ring-inset", selected ? "bg-brand-solid text-white ring-transparent" : "ring-primary")}>
        {selected && <Check className="size-3.5" />}
      </span>
    </button>
  );
}

export function OnboardingWizard({ userId, profile, categories, popularIds }: { userId: string; profile: Profile; categories: PickerCategory[]; popularIds: string[] }) {
  const s = useOnboardingStore();
  const { claim, step, setStep, goals } = s;
  useEffect(() => claim(userId), [claim, userId]);

  const steps = useMemo(() => stepsFor(goals), [goals]);
  const index = Math.max(0, steps.indexOf(step));
  const [isPending, startTransition] = useTransition();
  const [matches, setMatches] = useState<Match[] | null>(null);

  // "About you" form state
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl ?? "");
  const [department, setDepartment] = useState(profile.department);
  const [year, setYear] = useState(profile.year);
  const [bio, setBio] = useState(profile.bio ?? "");

  const panelRef = useRef<HTMLDivElement>(null);
  const direction = useRef(1);
  useGSAP(
    () => {
      if (!panelRef.current || prefersReducedMotion()) return;
      gsap.from(panelRef.current.querySelectorAll("[data-animate]"), {
        autoAlpha: 0,
        x: 18 * direction.current,
        duration: MOTION.base,
        ease: MOTION.ease,
        stagger: 0.05,
        clearProps: "all",
      });
    },
    { dependencies: [step], scope: panelRef },
  );

  const go = (to: StepId, dir: 1 | -1) => {
    direction.current = dir;
    setStep(to);
  };
  const next = () => go(steps[Math.min(index + 1, steps.length - 1)], 1);
  const back = () => go(steps[Math.max(index - 1, 0)], -1);

  const hasSkills = Object.keys(s.learn).length + Object.keys(s.teach).length > 0;
  const finalStep = steps[index + 1] === "done";

  /** Saves the current step, then moves on. Nothing is lost if the tab closes mid-way. */
  const submit = (skip = false) =>
    startTransition(async () => {
      if (!skip && step === "about") {
        const r = await updateProfile({ name: profile.name, username: profile.username, avatarUrl, department: department ?? undefined, year, bio });
        if (!r.ok) return void toast.error(r.error);
      }
      if (!skip && (step === "learn" || step === "teach")) {
        const r = await saveSkillPicks({
          wants: step === "learn" ? Object.entries(s.learn).map(([skillId, currentLevel]) => ({ skillId, currentLevel })) : [],
          offers: step === "teach" ? Object.entries(s.teach).map(([skillId, level]) => ({ skillId, level })) : [],
        });
        if (!r.ok) return void toast.error(r.error);
      }
      if (!skip && step === "time" && s.times.length) {
        const r = await createSlotBatch(slotsFromPresets(s.times));
        if (!r.ok) return void toast.error(r.error);
        toast.success(`${r.data.created} open ${r.data.created === 1 ? "slot" : "slots"} published for next week.`);
      }
      if (finalStep) {
        const r = await finishOnboarding();
        if (!r.ok) return void toast.error(r.error);
        setMatches(r.data.matches);
      }
      next();
    });

  const pickCount = step === "learn" ? Object.keys(s.learn).length : step === "teach" ? Object.keys(s.teach).length : 0;
  const canContinue = step === "goals" ? goals.length > 0 : step === "learn" || step === "teach" ? pickCount > 0 : true;
  const canSkip = step === "about" || step === "time" || (step === "learn" && goals.includes("teach")) || (step === "teach" && Object.keys(s.learn).length > 0);

  return (
    <div className="fixed inset-0 z-40 flex items-stretch justify-center overflow-y-auto bg-secondary_alt md:items-center md:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-70 [background-image:radial-gradient(var(--color-border-secondary)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]"
      />
      <div role="dialog" aria-modal="true" aria-labelledby="onb-title" className="relative flex w-full max-w-5xl flex-col bg-primary md:max-h-[min(760px,calc(100dvh-3rem))] md:min-h-[600px] md:flex-row md:overflow-hidden md:rounded-3xl md:shadow-2xl md:ring-1 md:ring-secondary">
        {/* Step rail */}
        <aside className="flex shrink-0 flex-col gap-6 border-secondary bg-secondary_alt p-6 md:w-72 md:gap-10 md:border-r md:p-8">
          <Logo />
          <ol className="hidden flex-col md:flex">
            {steps.map((id, i) => {
              const m = STEP_META[id];
              const state = i < index ? "done" : i === index ? "current" : "todo";
              return (
                <li key={id} className="relative flex gap-3 pb-6 last:pb-0">
                  {i < steps.length - 1 && (
                    <span className={cx("absolute top-9 left-[15px] h-[calc(100%-36px)] w-0.5 rounded-full transition-colors duration-500", i < index ? "bg-brand-solid" : "bg-border-secondary")} />
                  )}
                  <span
                    className={cx(
                      "flex size-8 shrink-0 items-center justify-center rounded-full ring-1 transition-all duration-300 ring-inset",
                      state === "done" && "bg-brand-solid text-white ring-transparent",
                      state === "current" && "bg-primary text-fg-brand-primary shadow-xs ring-2 ring-brand",
                      state === "todo" && "bg-primary text-fg-quaternary ring-secondary",
                    )}
                  >
                    {state === "done" ? <Check className="size-4" /> : <m.icon className="size-4" />}
                  </span>
                  <span className="flex flex-col pt-0.5">
                    <span className={cx("text-sm font-semibold", state === "todo" ? "text-tertiary" : "text-primary")}>{m.title}</span>
                    <span className="text-sm text-tertiary">{m.hint}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="h-1.5 overflow-hidden rounded-full bg-quaternary md:hidden">
            <div className="h-full rounded-full bg-brand-solid transition-all duration-500 ease-premium" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
          </div>
          <p className="mt-auto hidden text-sm text-tertiary md:block">You can change all of this later in Settings.</p>
        </aside>

        {/* Content */}
        <section ref={panelRef} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 px-6 py-8 md:overflow-y-auto md:px-12 md:py-12">
            <div className="mx-auto flex max-w-xl flex-col gap-8">
              <header data-animate className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-brand-secondary">
                  Step {index + 1} of {steps.length}
                </p>
                <h1 id="onb-title" className="text-display-xs font-semibold tracking-tight text-primary">
                  {step === "goals" && `Welcome, ${profile.name.split(" ")[0]}. What brings you here?`}
                  {step === "about" && "Tell people a little about you"}
                  {step === "learn" && "What do you want to learn?"}
                  {step === "teach" && "What could you teach?"}
                  {step === "time" && "When are you usually free?"}
                  {step === "done" && "You're all set"}
                </h1>
                <p className="text-md text-tertiary">
                  {step === "goals" && "Pick all that apply. We'll tailor the next steps to you."}
                  {step === "about" && "A photo and a line about you make people far more likely to say yes."}
                  {step === "learn" && "Pick a few and set where you are today. We'll find people a level or two ahead."}
                  {step === "teach" && "Being one level ahead is enough to help someone."}
                  {step === "time" && "We'll open a few one-hour slots next week. You can edit or remove them anytime."}
                  {step === "done" && "Your profile is live. Here's who we think you should meet first."}
                </p>
              </header>

              <div data-animate>
                {step === "goals" && (
                  <div className="flex flex-col gap-3">
                    {GOALS.map((g) => (
                      <SelectCard key={g.id} selected={goals.includes(g.id)} onPress={() => s.toggleGoal(g.id)} icon={g.icon} title={g.title} body={g.body} />
                    ))}
                  </div>
                )}

                {step === "about" && (
                  <div className="flex flex-col gap-6">
                    <div className="flex items-center gap-4">
                      <UserAvatar name={profile.name} src={avatarUrl || null} size="2xl" />
                      <div className="flex-1">
                        <Input label="Photo URL" value={avatarUrl} onChange={setAvatarUrl} placeholder="https://…" hint="Optional. A link to a square photo works best." />
                      </div>
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Select label="Department" placeholder="Select" selectedKey={department} onSelectionChange={(k) => setDepartment(k ? String(k) : null)} items={DEPARTMENTS.map((d) => ({ id: d, label: d }))}>
                        {(item) => <Select.Item id={item.id} label={item.label} />}
                      </Select>
                      <div className="flex flex-col gap-1.5">
                        <span className="text-sm font-medium text-secondary">Year</span>
                        <div role="radiogroup" aria-label="Year" className="grid grid-cols-5 gap-1 rounded-lg bg-secondary p-1">
                          {YEARS.map((y) => (
                            <button
                              key={y}
                              type="button"
                              role="radio"
                              aria-checked={year === y}
                              onClick={() => setYear(y)}
                              className={cx("rounded-md py-1.5 text-sm font-semibold transition-all", year === y ? "bg-primary text-primary shadow-xs ring-1 ring-secondary" : "text-tertiary hover:text-secondary")}
                            >
                              {y}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <TextArea label="Short bio" rows={3} value={bio} onChange={(v) => setBio(v.slice(0, 200))} placeholder="e.g. Second-year design student who loves typography. Learning to code." hint={`${bio.length}/200`} />
                  </div>
                )}

                {step === "learn" && (
                  <SkillPicker
                    categories={categories}
                    popularIds={popularIds}
                    picks={s.learn}
                    defaultLevel="BEGINNER"
                    levelLabel="Your level today"
                    onToggle={(id) => s.togglePick("learn", id, "BEGINNER")}
                    onLevel={(id, l) => s.setLevel("learn", id, l)}
                  />
                )}

                {step === "teach" && (
                  <SkillPicker
                    categories={categories}
                    popularIds={popularIds}
                    picks={s.teach}
                    defaultLevel="INTERMEDIATE"
                    levelLabel="Your level"
                    onToggle={(id) => s.togglePick("teach", id, "INTERMEDIATE")}
                    onLevel={(id, l) => s.setLevel("teach", id, l)}
                  />
                )}

                {step === "time" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {TIME_PRESETS.map((t) => (
                      <SelectCard key={t.id} selected={s.times.includes(t.id)} onPress={() => s.toggleTime(t.id)} icon={Calendar} title={t.title} body={t.body} />
                    ))}
                  </div>
                )}

                {step === "done" && (
                  <div className="flex flex-col gap-5">
                    <div className="flex items-center gap-3 rounded-xl bg-success-primary p-4 ring-1 ring-success-200 ring-inset">
                      <CheckCircle className="size-6 shrink-0 text-fg-success-primary" />
                      <p className="text-sm font-medium text-success-primary">Profile complete. You now appear in search and recommendations.</p>
                    </div>
                    {matches && matches.length > 0 ? (
                      <ul className="flex flex-col gap-2">
                        {matches.map((m) => (
                          <li key={m.username}>
                            <Link href={ROUTES.profile(m.username)} className="flex items-center gap-3 rounded-xl p-3 ring-1 ring-secondary transition-colors hover:bg-primary_hover">
                              <UserAvatar name={m.name} src={m.avatarUrl} size="md" />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2 text-sm font-semibold text-primary">
                                  {m.name}
                                  {m.swap && <span className="rounded-full bg-success-secondary px-2 py-0.5 text-xs font-medium text-success-primary">Perfect swap</span>}
                                </span>
                                <span className="block truncate text-sm text-tertiary">{m.reason}</span>
                              </span>
                              <ArrowRight className="size-4 text-fg-quaternary" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-tertiary">We'll suggest people as soon as someone matches your skills.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <footer className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-secondary bg-primary/90 px-6 py-4 backdrop-blur md:px-12">
            {step === "done" ? (
              <>
                <span className="hidden text-sm text-tertiary sm:block">Tip: press ⌘K anywhere to jump around.</span>
                <Button size="lg" href={ROUTES.dashboard} iconTrailing={ArrowRight} className="ml-auto">
                  Go to dashboard
                </Button>
              </>
            ) : (
              <>
                <Button color="link-gray" iconLeading={ArrowLeft} onClick={back} isDisabled={index === 0 || isPending} className={cx(index === 0 && "invisible")}>
                  Back
                </Button>
                <div className="flex items-center gap-2">
                  {canSkip && (
                    <Button color="tertiary" isDisabled={isPending} onClick={() => (finalStep ? submit(true) : next())}>
                      Skip
                    </Button>
                  )}
                  <Button size="lg" iconTrailing={ArrowRight} isLoading={isPending} isDisabled={!canContinue} onClick={() => submit()}>
                    {finalStep ? "Finish setup" : "Continue"}
                  </Button>
                </div>
              </>
            )}
          </footer>
        </section>
      </div>
    </div>
  );
}
