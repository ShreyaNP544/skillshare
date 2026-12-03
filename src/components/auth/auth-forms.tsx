"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  forgotPassword,
  login,
  resetPassword,
  signup,
  verifyEmail,
} from "@/actions/auth";
import { Button } from "@/components/base/buttons/button";
import { Form } from "@/components/base/form/form";
import { Input } from "@/components/base/input/input";
import { OTP_LENGTH, PASSWORD_MIN_LENGTH } from "@/constants/auth";
import { ROUTES } from "@/constants/routes";
import { useServerAction } from "@/hooks/use-server-action";
import { toast } from "@/stores/toast-store";
import { OtpField } from "./otp-field";
import { ResendCode } from "./resend-code";

const formValues = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Record<string, string>;
const PASSWORD_HINT = `At least ${PASSWORD_MIN_LENGTH} characters, with a letter and a number.`;

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const { run, isPending, fieldErrors } = useServerAction(login, {
    onSuccess: (d) => {
      if (d.needsVerification && d.email) {
        toast.info("Verify your email first. We sent you a new code.");
        router.push(`${ROUTES.verify}?email=${encodeURIComponent(d.email)}`);
      }
    },
  });

  useEffect(() => {
    if (params.get("reset"))
      toast.success("Password updated. Log in with your new password.");
  }, [params]);

  return (
    <Form
      validationErrors={fieldErrors}
      onSubmit={(e) => {
        e.preventDefault();
        const v = formValues(e.currentTarget);
        run({
          email: v.email,
          password: v.password,
          next: params.get("next") ?? undefined,
        });
      }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-5">
        <Input
          isRequired
          type="email"
          name="email"
          label="Email"
          placeholder="you@college.edu"
          size="lg"
          autoComplete="email"
        />
        <Input
          isRequired
          type="password"
          name="password"
          label="Password"
          placeholder="••••••••"
          size="lg"
          autoComplete="current-password"
        />
      </div>
      <div className="flex justify-end">
        <Button color="link-color" size="md" href={ROUTES.forgotPassword}>
          Forgot password?
        </Button>
      </div>
      <Button type="submit" size="lg" isLoading={isPending}>
        Log in
      </Button>
    </Form>
  );
}

export function SignupForm() {
  const router = useRouter();
  const prefill = useSearchParams().get("email") ?? "";
  const { run, isPending, fieldErrors } = useServerAction(signup, {
    toastSuccess: false,
    onSuccess: (d) =>
      router.push(`${ROUTES.verify}?email=${encodeURIComponent(d.email)}`),
  });
  return (
    <Form
      validationErrors={fieldErrors}
      onSubmit={(e) => {
        e.preventDefault();
        const v = formValues(e.currentTarget);
        run({
          name: v.name,
          email: v.email,
          password: v.password,
          confirmPassword: v.confirmPassword,
        });
      }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-5">
        <Input
          isRequired
          name="name"
          label="Full name"
          placeholder="Your name"
          size="lg"
          autoComplete="name"
        />
        <Input
          isRequired
          type="email"
          name="email"
          label="Campus email"
          placeholder="you@college.edu"
          defaultValue={prefill}
          size="lg"
          autoComplete="email"
        />
        <Input
          isRequired
          type="password"
          name="password"
          label="Password"
          placeholder="Create a password"
          size="lg"
          hint={PASSWORD_HINT}
          autoComplete="new-password"
        />
        <Input
          isRequired
          type="password"
          name="confirmPassword"
          label="Confirm password"
          placeholder="Repeat it"
          size="lg"
          autoComplete="new-password"
        />
      </div>
      <Button type="submit" size="lg" isLoading={isPending}>
        Create account
      </Button>
    </Form>
  );
}

export function VerifyForm() {
  const email = useSearchParams().get("email") ?? "";
  const [code, setCode] = useState("");
  const { run, isPending, error } = useServerAction(verifyEmail);
  const submit = (c = code) =>
    c.length === OTP_LENGTH && run({ email, code: c });

  return (
    <div className="flex flex-col gap-6">
      <p className="text-center text-md text-tertiary">
        We sent a {OTP_LENGTH}-digit code to{" "}
        <span className="font-medium text-secondary">
          {email || "your email"}
        </span>
        . It expires in 10 minutes.
      </p>
      <OtpField
        value={code}
        onChange={setCode}
        invalid={Boolean(error)}
        onComplete={(c) => submit(c)}
      />
      <Button
        size="lg"
        isLoading={isPending}
        isDisabled={code.length !== OTP_LENGTH}
        onClick={() => submit()}
      >
        Verify email
      </Button>
      <ResendCode email={email} purpose="VERIFY_EMAIL" />
    </div>
  );
}

export function ForgotPasswordForm() {
  const router = useRouter();
  const { run, isPending, fieldErrors } = useServerAction(forgotPassword, {
    onSuccess: (d) =>
      router.push(
        `${ROUTES.resetPassword}?email=${encodeURIComponent(d.email)}`,
      ),
  });
  return (
    <Form
      validationErrors={fieldErrors}
      onSubmit={(e) => {
        e.preventDefault();
        run({ email: formValues(e.currentTarget).email });
      }}
      className="flex flex-col gap-6"
    >
      <Input
        isRequired
        type="email"
        name="email"
        label="Email"
        placeholder="you@college.edu"
        size="lg"
        autoComplete="email"
      />
      <Button type="submit" size="lg" isLoading={isPending}>
        Send reset code
      </Button>
    </Form>
  );
}

export function ResetPasswordForm() {
  const email = useSearchParams().get("email") ?? "";
  const [code, setCode] = useState("");
  const { run, isPending, fieldErrors, error } = useServerAction(resetPassword);
  return (
    <Form
      validationErrors={fieldErrors}
      onSubmit={(e) => {
        e.preventDefault();
        const v = formValues(e.currentTarget);
        run({
          email,
          code,
          password: v.password,
          confirmPassword: v.confirmPassword,
        });
      }}
      className="flex flex-col gap-6"
    >
      <p className="text-center text-md text-tertiary">
        Enter the code we sent to{" "}
        <span className="font-medium text-secondary">{email}</span> and choose a
        new password.
      </p>
      <OtpField
        value={code}
        onChange={setCode}
        invalid={Boolean(error && !fieldErrors.password)}
      />
      <div className="flex flex-col gap-5">
        <Input
          isRequired
          type="password"
          name="password"
          label="New password"
          size="lg"
          hint={PASSWORD_HINT}
          autoComplete="new-password"
        />
        <Input
          isRequired
          type="password"
          name="confirmPassword"
          label="Confirm new password"
          size="lg"
          autoComplete="new-password"
        />
      </div>
      <Button
        type="submit"
        size="lg"
        isLoading={isPending}
        isDisabled={code.length !== OTP_LENGTH}
      >
        Reset password
      </Button>
      <ResendCode email={email} purpose="RESET_PASSWORD" />
    </Form>
  );
}
