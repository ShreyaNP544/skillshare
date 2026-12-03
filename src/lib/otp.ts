import "server-only";
import { OTP_MAX_ATTEMPTS, OTP_TTL_MINUTES } from "@/constants/auth";
import type { OtpPurpose } from "@/generated/prisma/enums";
import { generateOtp, hmac, safeEqual } from "@/lib/auth/crypto";
import { sendOtpEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";

const codeHash = (userId: string, purpose: OtpPurpose, code: string) =>
  hmac(`${userId}:${purpose}:${code}`);

/** Creates a new OTP (invalidating older ones) and emails it. */
export async function issueOtp(
  user: { id: string; email: string; name: string },
  purpose: OtpPurpose,
) {
  const code = generateOtp();
  await prisma.$transaction([
    prisma.otpCode.updateMany({
      where: { userId: user.id, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    }),
    prisma.otpCode.create({
      data: {
        userId: user.id,
        purpose,
        codeHash: codeHash(user.id, purpose, code),
        expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60_000),
      },
    }),
  ]);
  await sendOtpEmail(
    user,
    code,
    purpose === "VERIFY_EMAIL" ? "verify" : "reset",
  );
}

export type OtpCheck = "ok" | "invalid" | "expired" | "too_many_attempts";

/** Single use, expires, and is burned after OTP_MAX_ATTEMPTS wrong tries. */
export async function consumeOtp(
  userId: string,
  purpose: OtpPurpose,
  code: string,
): Promise<OtpCheck> {
  const otp = await prisma.otpCode.findFirst({
    where: { userId, purpose, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!otp || otp.expiresAt < new Date()) return "expired";
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return "too_many_attempts";

  if (!safeEqual(otp.codeHash, codeHash(userId, purpose, code))) {
    const attempts = otp.attempts + 1;
    const burned = attempts >= OTP_MAX_ATTEMPTS;
    await prisma.otpCode.update({
      where: { id: otp.id },
      data: { attempts, consumedAt: burned ? new Date() : null },
    });
    return burned ? "too_many_attempts" : "invalid";
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  return claimed.count === 1 ? "ok" : "expired";
}

export const OTP_MESSAGES: Record<Exclude<OtpCheck, "ok">, string> = {
  invalid: "That code isn't right. Check it and try again.",
  expired: "This code has expired. Request a new one.",
  too_many_attempts: "Too many wrong attempts. Request a new code.",
};
