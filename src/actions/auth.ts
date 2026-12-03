"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LOGIN_LOCK_MINUTES, RATE_LIMITS } from "@/constants/auth";
import { ROUTES } from "@/constants/routes";
import { getSessionUser, requireUser } from "@/lib/auth/dal";
import {
  getDummyHash,
  hashPassword,
  verifyPassword,
} from "@/lib/auth/password";
import {
  clearAuthCookies,
  issueTokens,
  revokeAllForUser,
  revokeFamily,
  writeAuthCookies,
} from "@/lib/auth/tokens";
import { AppError, safeAction } from "@/lib/errors";
import { consumeOtp, issueOtp, OTP_MESSAGES } from "@/lib/otp";
import { prisma } from "@/lib/prisma";
import { formatRetry, hitRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { requestMeta, safeNextPath } from "@/lib/request-meta";
import { getAllowedDomains } from "@/lib/settings";
import {
  type ChangePasswordInput,
  changePasswordSchema,
  forgotPasswordSchema,
  type LoginInput,
  loginSchema,
  type ResetPasswordInput,
  resendOtpSchema,
  resetPasswordSchema,
  type SignupInput,
  signupSchema,
  verifyEmailSchema,
} from "@/schemas/auth";
import type { ActionResult } from "@/types/action";
import { fail, fromZod, ok } from "@/utils/action-result";
import { emailDomain, slugify } from "@/utils/string";

async function limitOrThrow(
  key: string,
  limit: { max: number; windowSeconds: number },
) {
  const { allowed, retryAfter } = await hitRateLimit(key, limit);
  if (!allowed)
    throw new AppError(
      `Too many attempts. Try again in ${formatRetry(retryAfter)}.`,
    );
}

async function uniqueUsername(name: string) {
  const base =
    slugify(name)
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 16) || "student";
  for (let i = 0; i < 5; i++) {
    const candidate = `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    if (
      !(await prisma.user.findUnique({
        where: { username: candidate },
        select: { id: true },
      }))
    )
      return candidate;
  }
  return `${base}${Date.now().toString(36)}`;
}

async function startSession(user: { id: string; role: "STUDENT" | "ADMIN" }) {
  const { userAgent } = await requestMeta();
  writeAuthCookies(await cookies(), await issueTokens(user, userAgent));
}

/** Sign up → unverified account → OTP email. Same response whether or not the email exists. */
export async function signup(
  input: SignupInput,
): Promise<ActionResult<{ email: string }>> {
  return safeAction(async () => {
    const parsed = signupSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { name, email, password } = parsed.data;

    const { ip } = await requestMeta();
    await limitOrThrow(`signup:${ip}`, RATE_LIMITS.signup);

    const domains = await getAllowedDomains();
    if (domains.length > 0 && !domains.includes(emailDomain(email))) {
      return fail("Use your campus email address.", {
        email: [`Allowed: ${domains.map((d) => `@${d}`).join(", ")}`],
      });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing?.emailVerifiedAt) {
      // Don't reveal that the account exists; the owner can log in or reset the password.
      return ok({ email });
    }

    const passwordHash = await hashPassword(password);
    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: { name, passwordHash },
        })
      : await prisma.user.create({
          data: {
            name,
            email,
            passwordHash,
            username: await uniqueUsername(name),
          },
        });

    await issueOtp(user, "VERIFY_EMAIL");
    return ok({ email });
  });
}

export async function verifyEmail(input: {
  email: string;
  code: string;
}): Promise<ActionResult> {
  const result = await safeAction(async () => {
    const parsed = verifyEmailSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });
    if (!user || user.emailVerifiedAt) return fail(OTP_MESSAGES.expired);

    const check = await consumeOtp(user.id, "VERIFY_EMAIL", parsed.data.code);
    if (check !== "ok") return fail(OTP_MESSAGES[check]);

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    });
    await startSession(user);
    return ok(undefined);
  });
  if (result.ok) redirect(ROUTES.onboarding);
  return result;
}

/** Resend with a 60s cooldown and an hourly cap. Always the same answer. */
export async function resendOtp(input: {
  email: string;
  purpose: "VERIFY_EMAIL" | "RESET_PASSWORD";
}): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = resendOtpSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { email, purpose } = parsed.data;

    const cooldown = await hitRateLimit(
      `otp-cooldown:${purpose}:${email}`,
      RATE_LIMITS.otpResendCooldown,
    );
    if (!cooldown.allowed)
      return fail(
        `Wait ${formatRetry(cooldown.retryAfter)} before requesting another code.`,
      );
    await limitOrThrow(`otp-hour:${purpose}:${email}`, RATE_LIMITS.otpResend);

    const user = await prisma.user.findUnique({ where: { email } });
    const eligible =
      user &&
      user.status === "ACTIVE" &&
      (purpose === "VERIFY_EMAIL"
        ? !user.emailVerifiedAt
        : Boolean(user.emailVerifiedAt));
    if (eligible) await issueOtp(user, purpose);
    return ok(
      undefined,
      "If that email has an account, a new code is on its way.",
    );
  });
}

export async function login(
  input: LoginInput,
): Promise<ActionResult<{ needsVerification?: boolean; email?: string }>> {
  let destination: string | null = null;
  const result = await safeAction(
    async (): Promise<
      ActionResult<{ needsVerification?: boolean; email?: string }>
    > => {
      const parsed = loginSchema.safeParse(input);
      if (!parsed.success) return fromZod(parsed.error);
      const { email, password, next } = parsed.data;

      const { ip } = await requestMeta();
      await limitOrThrow(`login-ip:${ip}`, { max: 30, windowSeconds: 15 * 60 });

      const user = await prisma.user.findUnique({ where: { email } });
      if (user?.lockedUntil && user.lockedUntil > new Date()) {
        const mins = Math.ceil(
          (user.lockedUntil.getTime() - Date.now()) / 60000,
        );
        return fail(
          `Too many failed attempts. Your account is locked for ${mins} more minute${mins === 1 ? "" : "s"}.`,
        );
      }

      const valid = await verifyPassword(
        password,
        user?.passwordHash ?? (await getDummyHash()),
      );
      if (!user || !valid) {
        if (user) {
          const failed = user.failedLoginCount + 1;
          const lock = failed >= RATE_LIMITS.login.max;
          await prisma.user.update({
            where: { id: user.id },
            data: lock
              ? {
                  failedLoginCount: 0,
                  lockedUntil: new Date(
                    Date.now() + LOGIN_LOCK_MINUTES * 60000,
                  ),
                }
              : { failedLoginCount: failed },
          });
          if (lock)
            return fail(
              `Too many failed attempts. Your account is locked for ${LOGIN_LOCK_MINUTES} minutes.`,
            );
        }
        return fail("Invalid email or password.");
      }

      if (user.status === "SUSPENDED")
        return fail("This account is suspended. Contact the campus admin.");

      if (!user.emailVerifiedAt) {
        const cooldown = await hitRateLimit(
          `otp-cooldown:VERIFY_EMAIL:${email}`,
          RATE_LIMITS.otpResendCooldown,
        );
        if (cooldown.allowed) await issueOtp(user, "VERIFY_EMAIL");
        return ok({ needsVerification: true, email });
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, lockedUntil: null },
      });
      await startSession(user);
      destination = user.onboardedAt
        ? safeNextPath(next, ROUTES.dashboard)
        : ROUTES.onboarding;
      return ok({});
    },
  );
  if (destination) redirect(destination);
  return result;
}

export async function logout() {
  const user = await getSessionUser();
  if (user) await revokeFamily(user.sid);
  clearAuthCookies(await cookies());
  redirect(ROUTES.login);
}

export async function logoutEverywhere() {
  const user = await requireUser({ allowNotOnboarded: true });
  await revokeAllForUser(user.id);
  clearAuthCookies(await cookies());
  redirect(ROUTES.login);
}

export async function forgotPassword(input: {
  email: string;
}): Promise<ActionResult<{ email: string }>> {
  return safeAction(async () => {
    const parsed = forgotPasswordSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { email } = parsed.data;
    await limitOrThrow(`forgot:${email}`, RATE_LIMITS.forgotPassword);

    const user = await prisma.user.findUnique({ where: { email } });
    if (user?.emailVerifiedAt && user.status === "ACTIVE")
      await issueOtp(user, "RESET_PASSWORD");
    return ok(
      { email },
      "If that email has an account, we've sent a reset code.",
    );
  });
}

export async function resetPassword(
  input: ResetPasswordInput,
): Promise<ActionResult> {
  const result = await safeAction(async () => {
    const parsed = resetPasswordSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });
    if (!user) return fail(OTP_MESSAGES.expired);

    const check = await consumeOtp(user.id, "RESET_PASSWORD", parsed.data.code);
    if (check !== "ok") return fail(OTP_MESSAGES[check]);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(parsed.data.password),
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
    await revokeAllForUser(user.id);
    await resetRateLimit(`forgot:${user.email}`);
    return ok(undefined);
  });
  if (result.ok) redirect(`${ROUTES.login}?reset=1`);
  return result;
}

/** Changing the password ends every other session; this one stays signed in. */
export async function changePassword(
  input: ChangePasswordInput,
): Promise<ActionResult> {
  return safeAction(async () => {
    const me = await requireUser({ allowNotOnboarded: true });
    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
    if (
      !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))
    ) {
      return fail("Your current password is wrong.", {
        currentPassword: ["Your current password is wrong."],
      });
    }
    await prisma.user.update({
      where: { id: me.id },
      data: { passwordHash: await hashPassword(parsed.data.password) },
    });
    await revokeAllForUser(me.id, me.sid);
    return ok(
      undefined,
      "Password changed. You've been signed out on other devices.",
    );
  });
}
