import { Lock01 } from "@untitledui/icons";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = { title: "Reset password" };

export default function ResetPasswordPage() {
  return (
    <AuthCard
      icon={Lock01}
      title="Set a new password"
      footer={
        <Button color="link-gray" size="md" href={ROUTES.login}>
          Back to log in
        </Button>
      }
    >
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthCard>
  );
}
