import "server-only";
import { sendNotificationEmail } from "@/lib/email";
import { prisma, type Tx } from "@/lib/prisma";

export type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  /** Also email it (if the user allows email notifications). */
  email?: boolean;
};

/** Writes in-app notifications inside the caller's transaction. */
export async function notify(tx: Tx, items: NotificationInput[]) {
  if (items.length === 0) return;
  await tx.notification.createMany({
    data: items.map(({ userId, type, title, body, link }) => ({
      userId,
      type,
      title,
      body,
      link,
    })),
  });
}

/** Emails the important ones after the transaction commits. Best-effort, never throws. */
export async function emailNotifications(items: NotificationInput[]) {
  const wanted = items.filter((n) => n.email);
  if (wanted.length === 0) return;
  const users = await prisma.user.findMany({
    where: {
      id: { in: wanted.map((n) => n.userId) },
      emailNotifications: true,
    },
    select: { id: true, email: true, name: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  await Promise.all(
    wanted.map((n) => {
      const u = byId.get(n.userId);
      return u
        ? sendNotificationEmail(u, n.title, n.body ?? n.title, n.link)
        : undefined;
    }),
  );
}
