import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/app/ui";
import { NotificationList } from "@/components/notifications/notification-list";
import { requireUser } from "@/lib/auth/dal";
import { listNotifications } from "@/lib/data/notifications";

export const metadata: Metadata = { title: "Notifications" };

async function Content() {
  const me = await requireUser();
  const items = await listNotifications(me.id, 100);
  return <NotificationList items={items.map((n) => ({ ...n, readAt: n.readAt?.toISOString() ?? null, createdAt: n.createdAt.toISOString() }))} />;
}

export default function NotificationsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </div>
  );
}
