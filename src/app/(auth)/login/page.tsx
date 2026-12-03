import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/auth-forms";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome back"
      description="Log in to find people to learn from and teach."
      footer={
        <>
          <span className="text-sm text-tertiary">Don't have an account?</span>
          <Button color="link-color" size="md" href={ROUTES.signup}>
            Sign up
          </Button>
        </>
      }
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
