"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";

import { AuthCard, AuthErrorAlert } from "@/components/auth/auth-card";
import { FormField, fieldDescribedBy } from "@/components/auth/form-field";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import {
  validateEmail,
  validatePasswordPresence,
} from "@/lib/auth-validation";
import { withRedirect } from "@/lib/redirect";

type LoginValues = {
  email: string;
  password: string;
};

type LoginErrors = Partial<Record<keyof LoginValues, string>>;

const initialValues: LoginValues = {
  email: "",
  password: "",
};

const inputClassName =
  "h-11 rounded-xl border-border bg-background/60 px-3 text-base focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/70 md:text-base";

function validateLogin(values: LoginValues): LoginErrors {
  const errors: LoginErrors = {};

  const emailError = validateEmail(values.email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = validatePasswordPresence(values.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
}

export function LoginForm({ redirect }: { redirect?: string | null }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<LoginValues>(initialValues);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const isBusy = isSubmitting || isGoogleLoading;

  // Where to go after a successful sign-in (defaults to the dashboard).
  const nextPath = redirect ?? "/dashboard";

  function updateField(field: keyof LoginValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleGoogleSignIn() {
    if (isBusy) {
      return;
    }

    setIsGoogleLoading(true);
    setServerError(null);

    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: nextPath,
      });

      if (error) {
        setServerError(
          getAuthErrorMessage(
            error,
            "We couldn't connect to Google. Please try again.",
          ),
        );
        setIsGoogleLoading(false);
      }
    } catch {
      setServerError("We couldn't connect to Google. Please try again.");
      setIsGoogleLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    const nextErrors = validateLogin(values);
    setErrors(nextErrors);

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      formRef.current
        ?.querySelector<HTMLInputElement>(`[name="${firstInvalidField}"]`)
        ?.focus();
      return;
    }

    setIsSubmitting(true);
    setServerError(null);

    const { error } = await authClient.signIn.email({
      email: values.email.trim(),
      password: values.password,
      rememberMe: true,
    });

    if (error) {
      setServerError(
        getAuthErrorMessage(
          error,
          "We couldn't sign you in. Please try again.",
        ),
      );
      setIsSubmitting(false);
      return;
    }

    router.push(nextPath);
    router.refresh();
  }

  return (
    <AuthCard
      badge="Welcome back"
      title="Sign in to your account"
      description="Access your bookings and continue your journey."
      headingId="login-heading"
    >
      <div className="mt-6">
        <GoogleAuthButton
          disabled={isBusy}
          isLoading={isGoogleLoading}
          label="Sign in with Google"
          onClick={handleGoogleSignIn}
        />
      </div>

      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        <span className="text-xs font-medium text-muted-foreground">
          or continue with email
        </span>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>

      <AuthErrorAlert message={serverError} />

      <form
        ref={formRef}
        noValidate
        aria-busy={isBusy}
        onSubmit={handleSubmit}
        className="mt-4 space-y-4"
      >
        <FormField id="login-email" label="Email address" error={errors.email}>
          <Input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            disabled={isBusy}
            onChange={(event) => updateField("email", event.target.value)}
            aria-invalid={Boolean(errors.email) || undefined}
            aria-describedby={fieldDescribedBy("login-email", errors.email)}
            className={inputClassName}
          />
        </FormField>

        <FormField
          id="login-password"
          label="Password"
          error={errors.password}
        >
          <PasswordInput
            id="login-password"
            name="password"
            value={values.password}
            onChange={(value) => updateField("password", value)}
            autoComplete="current-password"
            placeholder="Enter your password"
            disabled={isBusy}
            invalid={Boolean(errors.password)}
            describedBy={fieldDescribedBy("login-password", errors.password)}
          />
        </FormField>

        <Button
          type="submit"
          disabled={isBusy}
          className="h-11 w-full gap-2 rounded-xl text-sm font-semibold hover:bg-brand-strong focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to Railway Express?{" "}
        <Link
          href={withRedirect("/signup", redirect ?? null)}
          className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
        >
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
