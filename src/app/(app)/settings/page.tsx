import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/app/ui";
import { SettingsView } from "@/components/settings/settings-view";
import { requireUser } from "@/lib/auth/dal";
import { getOwnProfile } from "@/lib/data/profile";

export const metadata: Metadata = { title: "Settings" };

async function Content() {
  const me = await requireUser();
  return <SettingsView profile={await getOwnProfile(me.id)} />;
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
