import { jwtVerify, SignJWT } from "jose";
import { ACCESS_TOKEN_TTL_SECONDS } from "@/constants/auth";
import type { Role } from "@/generated/prisma/enums";

// No "server-only" here: proxy.ts imports this too. It only runs on the server either way.

export type AccessPayload = { sub: string; role: Role; sid: string };

const ISSUER = "campusbridge";
const key = () => new TextEncoder().encode(process.env.JWT_SECRET);

export async function signAccessToken(payload: AccessPayload) {
  return new SignJWT({ role: payload.role, sid: payload.sid })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(key());
}

export async function verifyAccessToken(
  token: string | undefined,
): Promise<AccessPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ["HS256"],
      issuer: ISSUER,
    });
    if (
      !payload.sub ||
      typeof payload.sid !== "string" ||
      typeof payload.role !== "string"
    )
      return null;
    return { sub: payload.sub, role: payload.role as Role, sid: payload.sid };
  } catch {
    return null;
  }
}
