import { Mail01 } from "@untitledui/icons";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { VerifyForm } from "@/components/auth/auth-forms";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = { title: "Verify your email" };

export default function VerifyPage() {
  return (
    <AuthCard
      icon={Mail01}
      title="Check your email"
      footer={
        <Button color="link-gray" size="md" href={ROUTES.login}>
          Back to log in
        </Button>
      }
    >
      <Suspense>
        <VerifyForm />
      </Suspense>
    </AuthCard>
  );
}
