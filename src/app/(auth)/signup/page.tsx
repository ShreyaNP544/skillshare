import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { SignupForm } from "@/components/auth/auth-forms";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <AuthCard
      title="Create your account"
      description="Teach what you know, learn what you don't."
      footer={
        <>
          <span className="text-sm text-tertiary">Already have an account?</span>
          <Button color="link-color" size="md" href={ROUTES.login}>
            Log in
          </Button>
        </>
      }
    >
      <Suspense>
        <SignupForm />
      </Suspense>
    </AuthCard>
  );
}
