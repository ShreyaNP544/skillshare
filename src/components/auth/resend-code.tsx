"use client";

import { resendOtp } from "@/actions/auth";
import { Button } from "@/components/base/buttons/button";
import { OTP_RESEND_COOLDOWN_SECONDS } from "@/constants/auth";
import { useCountdown } from "@/hooks/use-countdown";
import { useServerAction } from "@/hooks/use-server-action";

/** "Resend code" with the same 60s cooldown the server enforces. */
export function ResendCode({
  email,
  purpose,
}: {
  email: string;
  purpose: "VERIFY_EMAIL" | "RESET_PASSWORD";
}) {
  const { remaining, isRunning, restart } = useCountdown(
    OTP_RESEND_COOLDOWN_SECONDS,
  );
  const { run, isPending } = useServerAction(resendOtp, {
    onSuccess: () => restart(OTP_RESEND_COOLDOWN_SECONDS),
  });
  return (
    <div className="flex items-center justify-center gap-1">
      <span className="text-sm text-tertiary">Didn't get the code?</span>
      <Button
        color="link-color"
        size="md"
        isDisabled={isRunning || !email}
        isLoading={isPending}
        onClick={() => run({ email, purpose })}
      >
        {isRunning ? `Resend in ${remaining}s` : "Resend code"}
      </Button>
    </div>
  );
}
