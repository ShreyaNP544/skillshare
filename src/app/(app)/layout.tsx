import { Suspense } from "react";
import { AppShell } from "@/components/app/app-shell";
import { SessionHydrator } from "@/components/app/session-hydrator";
import { getSessionUser } from "@/lib/auth/dal";
import { getUnreadCount, listNotifications } from "@/lib/data/notifications";
import { prisma } from "@/lib/prisma";

/** Reads the session behind a Suspense boundary so the shell (sidebar, top bar) stays static. */
async function SessionLoader() {
  const user = await getSessionUser();
  if (!user) return <SessionHydrator user={null} unread={0} incoming={0} preview={[]} />;
  const [unread, incoming, preview] = await Promise.all([
    getUnreadCount(user.id),
    prisma.sessionRequest.count({ where: { ownerId: user.id, status: "REQUESTED" } }),
    listNotifications(user.id, 6),
  ]);
  return (
    <SessionHydrator
      user={{ id: user.id, name: user.name, username: user.username, email: user.email, role: user.role, avatarUrl: user.avatarUrl }}
      unread={unread}
      incoming={incoming}
      preview={preview.map((n) => ({ ...n, readAt: n.readAt?.toISOString() ?? null, createdAt: n.createdAt.toISOString() }))}
    />
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <AppShell>{children}</AppShell>
      <Suspense fallback={null}>
        <SessionLoader />
      </Suspense>
    </>
  );
}
