import { type NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/constants/auth";
import { AUTH_ROUTES, PROTECTED_PREFIXES, ROUTES } from "@/constants/routes";
import { verifyAccessToken } from "@/lib/auth/jwt";
import {
  clearAuthCookies,
  rotateRefreshToken,
  writeAuthCookies,
} from "@/lib/auth/tokens";

/**
 * Optimistic auth gate + silent refresh. Real authorization happens in the DAL
 * (src/lib/auth/dal.ts) on every page and action; this only:
 *  1. rotates the refresh token when the 15-minute access token has expired, and
 *  2. redirects signed-out users away from app pages (and signed-in users away from auth pages).
 */
export default async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`),
  );
  const isAuthPage = (AUTH_ROUTES as string[]).includes(pathname);

  let signedIn = Boolean(
    await verifyAccessToken(request.cookies.get(ACCESS_COOKIE)?.value),
  );
  let rotated: Awaited<ReturnType<typeof rotateRefreshToken>> = null;
  let clear = false;

  if (!signedIn && request.cookies.has(REFRESH_COOKIE)) {
    rotated = await rotateRefreshToken(
      request.cookies.get(REFRESH_COOKIE)?.value,
      request.headers.get("user-agent"),
    );
    signedIn = Boolean(rotated);
    clear = !rotated;
  }

  let response: NextResponse;
  if (isProtected && !signedIn) {
    const url = new URL(ROUTES.login, request.url);
    url.searchParams.set("next", pathname + search);
    response = NextResponse.redirect(url);
  } else if (isAuthPage && signedIn) {
    response = NextResponse.redirect(new URL(ROUTES.dashboard, request.url));
  } else if (rotated) {
    // Forward the fresh access token so this same request renders as signed in.
    request.cookies.set(ACCESS_COOKIE, rotated.accessToken);
    response = NextResponse.next({ request: { headers: request.headers } });
  } else {
    response = NextResponse.next();
  }

  if (rotated) writeAuthCookies(response.cookies, rotated);
  if (clear) clearAuthCookies(response.cookies);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)",
  ],
};
