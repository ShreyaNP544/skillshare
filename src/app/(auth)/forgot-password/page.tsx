import { Key01 } from "@untitledui/icons";
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      icon={Key01}
      title="Forgot password?"
      description="No worries. We'll email you a code to reset it."
      footer={
        <Button color="link-gray" size="md" href={ROUTES.login}>
          Back to log in
        </Button>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
