import "server-only";
import { prisma } from "@/lib/prisma";

export const getUnreadCount = (userId: string) =>
  prisma.notification.count({ where: { userId, readAt: null } });

export const listNotifications = (userId: string, take = 50) =>
  prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      type: true,
      title: true,
      body: true,
      link: true,
      readAt: true,
      createdAt: true,
    },
  });

export type NotificationItem = Awaited<
  ReturnType<typeof listNotifications>
>[number];
