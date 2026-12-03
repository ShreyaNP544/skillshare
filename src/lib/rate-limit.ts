import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Fixed-window counter stored in Postgres, so it holds across serverless instances.
 * One atomic upsert: increments the window, or starts a new one when it has expired.
 */
export async function hitRateLimit(
  key: string,
  limit: { max: number; windowSeconds: number },
) {
  const rows = await prisma.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart")
    VALUES (${key}, 1, now())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${limit.windowSeconds}::int)
                THEN 1 ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${limit.windowSeconds}::int)
                THEN now() ELSE "RateLimit"."windowStart" END
    RETURNING "count", "windowStart"`;
  const row = rows[0];
  const retryAfter = Math.max(
    0,
    Math.ceil(
      (row.windowStart.getTime() + limit.windowSeconds * 1000 - Date.now()) /
        1000,
    ),
  );
  return { allowed: row.count <= limit.max, retryAfter };
}

export const resetRateLimit = (key: string) =>
  prisma.rateLimit.deleteMany({ where: { key } });

export const formatRetry = (seconds: number) =>
  seconds < 60 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`;
