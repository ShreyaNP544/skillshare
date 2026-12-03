import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ACCESS_COOKIE } from "@/constants/auth";
import { ROUTES } from "@/constants/routes";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { prisma } from "@/lib/prisma";

export type SessionUser = {
  id: string;
  sid: string;
  name: string;
  username: string;
  email: string;
  role: "STUDENT" | "ADMIN";
  avatarUrl: string | null;
  onboardedAt: Date | null;
};

/**
 * The single source of truth for "who is calling". Verifies the JWT, then confirms in the
 * database that the user is active + verified and that this login wasn't revoked
 * (logout, password change, suspension). Memoised per render pass.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  const user = await prisma.user.findFirst({
    where: {
      id: payload.sub,
      status: "ACTIVE",
      emailVerifiedAt: { not: null },
      refreshTokens: { some: { familyId: payload.sid, revokedAt: null } },
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      avatarUrl: true,
      onboardedAt: true,
    },
  });
  return user ? { ...user, sid: payload.sid } : null;
});

/** Pages + actions: signed-in user or redirect to login. */
export async function requireUser(
  options: { allowNotOnboarded?: boolean } = {},
) {
  const user = await getSessionUser();
  if (!user) redirect(ROUTES.login);
  if (!options.allowNotOnboarded && !user.onboardedAt)
    redirect(ROUTES.onboarding);
  return user;
}

/** Admin pages: non-admins get a 404 so the admin area isn't advertised. */
export async function requireAdminPage() {
  const user = await requireUser();
  if (user.role !== "ADMIN") notFound();
  return user;
}
