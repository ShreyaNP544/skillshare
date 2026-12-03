import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { ROUTES } from "@/constants/routes";
import { requireUser } from "@/lib/auth/dal";
import { getOwnProfile } from "@/lib/data/profile";
import { getPopularSkillIds, getSkillCatalogue } from "@/lib/data/skills";

export const metadata: Metadata = { title: "Welcome" };

async function Content() {
  const me = await requireUser({ allowNotOnboarded: true });
  if (me.onboardedAt) redirect(ROUTES.dashboard);
  const [profile, catalogue, popularIds] = await Promise.all([getOwnProfile(me.id), getSkillCatalogue(), getPopularSkillIds()]);
  return <OnboardingWizard userId={me.id} profile={profile} categories={catalogue} popularIds={popularIds} />;
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-secondary_alt" />}>
      <Content />
    </Suspense>
  );
}
