"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export async function markNotificationRead(id: string) {
  const me = await requireUser({ allowNotOnboarded: true });
  await prisma.notification.updateMany({
    where: { id, userId: me.id, readAt: null },
    data: { readAt: new Date() },
  });
  refresh();
}

export async function markAllNotificationsRead() {
  const me = await requireUser({ allowNotOnboarded: true });
  await prisma.notification.updateMany({
    where: { userId: me.id, readAt: null },
    data: { readAt: new Date() },
  });
  refresh();
}
