import type { Metadata } from "next";
import { Suspense } from "react";
import { DomainsForm } from "@/components/admin/admin-actions";
import { Card, PageHeader, PageSkeleton } from "@/components/app/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import { getAdminSettings } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Admin settings" };

async function Content() {
  await requireAdminPage();
  const { domains } = await getAdminSettings();
  return (
    <Card
      title="Campus-only sign-up"
      description="Restrict new accounts to your campus email domains."
    >
      <DomainsForm domains={domains} />
    </Card>
  );
}

export default function AdminSettingsPage() {
  return (
    <>
      <PageHeader title="Admin settings" />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
