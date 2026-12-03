import "server-only";
import { env } from "@/lib/env";

type TemplateParams = Record<string, string>;

/**
 * Sends through the EmailJS REST API from the server, authenticated with the private key.
 * Requires "Allow EmailJS API for non-browser applications" in EmailJS → Account → Security.
 * OTP codes never reach the browser.
 */
async function sendWithEmailJs(
  templateId: string | undefined,
  params: TemplateParams,
) {
  const e = env();
  if (
    e.EMAIL_TRANSPORT === "console" ||
    !templateId ||
    !e.EMAILJS_SERVICE_ID ||
    !e.EMAILJS_PUBLIC_KEY ||
    !e.EMAILJS_PRIVATE_KEY
  ) {
    if (e.NODE_ENV !== "production" || e.EMAIL_TRANSPORT === "console") {
      console.info(
        `\n[email:dev] EmailJS not configured. Email to ${params.to_email}:`,
        params,
        "\n",
      );
      return;
    }
    throw new Error("Email is not configured");
  }
  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: e.EMAILJS_SERVICE_ID,
      template_id: templateId,
      user_id: e.EMAILJS_PUBLIC_KEY,
      accessToken: e.EMAILJS_PRIVATE_KEY,
      template_params: params,
    }),
  });
  if (!res.ok)
    throw new Error(`EmailJS failed (${res.status}): ${await res.text()}`);
}

export async function sendOtpEmail(
  to: { email: string; name: string },
  code: string,
  purpose: "verify" | "reset",
) {
  const subject =
    purpose === "verify"
      ? "Verify your CampusBridge email"
      : "Reset your CampusBridge password";
  const message =
    purpose === "verify"
      ? "Use this code to verify your email. It expires in 10 minutes."
      : "Use this code to reset your password. It expires in 10 minutes. If you didn't ask for this, you can ignore this email.";
  await sendWithEmailJs(env().EMAILJS_TEMPLATE_ID, {
    to_email: to.email,
    to_name: to.name,
    subject,
    message,
    code,
  });
}

/** Best-effort notification email. Never throws. */
export async function sendNotificationEmail(
  to: { email: string; name: string },
  subject: string,
  message: string,
  link?: string,
) {
  const templateId = env().EMAILJS_NOTIFY_TEMPLATE_ID;
  if (!templateId) return;
  try {
    await sendWithEmailJs(templateId, {
      to_email: to.email,
      to_name: to.name,
      subject,
      message,
      link: `${env().APP_URL}${link ?? ""}`,
    });
  } catch (err) {
    console.error("[email] notification failed", err);
  }
}
