import {
  ACCESS_COOKIE,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_COOKIE,
  REFRESH_TOKEN_TTL_SECONDS,
} from "@/constants/auth";
import type { Role } from "@/generated/prisma/enums";
import { randomToken, sha256 } from "@/lib/auth/crypto";
import { signAccessToken } from "@/lib/auth/jwt";
import { prisma } from "@/lib/prisma";

// No "server-only" here: proxy.ts imports this. It only ever runs on the server.

/** refreshToken is null when a parallel request already rotated it (grace window). */
export type TokenPair = { accessToken: string; refreshToken: string | null };

type CookieWriter = {
  set: (
    name: string,
    value: string,
    options: Record<string, unknown>,
  ) => unknown;
};

/** Parallel requests (prefetches, two tabs) can present the same token; tolerate that briefly. */
const ROTATION_GRACE_MS = 20_000;

const baseCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/** Starts a new login: a new refresh-token family plus an access token. */
export async function issueTokens(
  user: { id: string; role: Role },
  userAgent?: string | null,
): Promise<TokenPair> {
  const familyId = randomToken(16);
  const refreshToken = randomToken();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      familyId,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      userAgent: userAgent?.slice(0, 200),
    },
  });
  const accessToken = await signAccessToken({
    sub: user.id,
    role: user.role,
    sid: familyId,
  });
  return { accessToken, refreshToken };
}

/**
 * Rotates a refresh token: each use retires it and issues a new one in the same family.
 * An old, already-rotated token coming back means it was stolen, so the whole family
 * (that login, on every device it reached) is revoked.
 */
export async function rotateRefreshToken(
  raw: string | undefined,
  userAgent?: string | null,
): Promise<TokenPair | null> {
  if (!raw) return null;
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(raw) },
    include: {
      user: {
        select: { id: true, role: true, status: true, emailVerifiedAt: true },
      },
    },
  });
  if (!existing) return null;

  const { user } = existing;
  if (
    existing.revokedAt ||
    existing.expiresAt < new Date() ||
    user.status !== "ACTIVE" ||
    !user.emailVerifiedAt
  ) {
    return null;
  }

  if (existing.rotatedAt) {
    if (Date.now() - existing.rotatedAt.getTime() < ROTATION_GRACE_MS) {
      // Same browser racing itself: hand out an access token, keep the cookie the winner set.
      const accessToken = await signAccessToken({
        sub: user.id,
        role: user.role,
        sid: existing.familyId,
      });
      return { accessToken, refreshToken: null };
    }
    await revokeFamily(existing.familyId);
    return null;
  }

  // Conditional update: of two concurrent rotations with the same token, only one wins.
  const claimed = await prisma.refreshToken.updateMany({
    where: { id: existing.id, rotatedAt: null, revokedAt: null },
    data: { rotatedAt: new Date() },
  });
  if (claimed.count === 0) {
    const accessToken = await signAccessToken({
      sub: user.id,
      role: user.role,
      sid: existing.familyId,
    });
    return { accessToken, refreshToken: null };
  }

  const refreshToken = randomToken();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      familyId: existing.familyId,
      tokenHash: sha256(refreshToken),
      expiresAt: existing.expiresAt, // the login still ends 7 days after sign-in
      userAgent: userAgent?.slice(0, 200),
    },
  });
  const accessToken = await signAccessToken({
    sub: user.id,
    role: user.role,
    sid: existing.familyId,
  });
  return { accessToken, refreshToken };
}

export const revokeFamily = (familyId: string) =>
  prisma.refreshToken.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

export const revokeAllForUser = (userId: string, exceptFamilyId?: string) =>
  prisma.refreshToken.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptFamilyId ? { familyId: { not: exceptFamilyId } } : {}),
    },
    data: { revokedAt: new Date() },
  });

export function writeAuthCookies(store: CookieWriter, tokens: TokenPair) {
  store.set(ACCESS_COOKIE, tokens.accessToken, {
    ...baseCookie,
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });
  if (tokens.refreshToken) {
    store.set(REFRESH_COOKIE, tokens.refreshToken, {
      ...baseCookie,
      maxAge: REFRESH_TOKEN_TTL_SECONDS,
    });
  }
}

export function clearAuthCookies(store: CookieWriter) {
  store.set(ACCESS_COOKIE, "", { ...baseCookie, maxAge: 0 });
  store.set(REFRESH_COOKIE, "", { ...baseCookie, maxAge: 0 });
}
