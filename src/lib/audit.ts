import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma, type Tx } from "@/lib/prisma";

export const audit = (
  entry: {
    actorId: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    meta?: Prisma.InputJsonValue;
  },
  tx: Tx = prisma,
) => tx.auditLog.create({ data: entry });
