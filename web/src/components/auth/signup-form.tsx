"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { AuthErrorAlert } from "@/components/auth/auth-error-alert";
import { FormField, fieldDescribedBy } from "@/components/auth/form-field";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import {
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateName,
  validateNewPassword,
  validatePasswordConfirmation,
} from "@/lib/auth-validation";

type SignupValues = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

type SignupErrors = Partial<Record<keyof SignupValues, string>>;

const initialValues: SignupValues = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const inputClassName =
  "h-11 rounded-xl border-border bg-background/60 px-3 text-base focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/70 md:text-base";

function validateSignup(values: SignupValues): SignupErrors {
  const errors: SignupErrors = {};

  const nameError = validateName(values.name);
  if (nameError) {
    errors.name = nameError;
  }

  const emailError = validateEmail(values.email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = validateNewPassword(values.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  const confirmationError = validatePasswordConfirmation(
    values.password,
    values.confirmPassword,
  );
  if (confirmationError) {
    errors.confirmPassword = confirmationError;
  }

  return errors;
}

export function SignupForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<SignupValues>(initialValues);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const isBusy = isSubmitting || isGoogleLoading;

  function updateField(field: keyof SignupValues, value: string) {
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
        callbackURL: "/dashboard",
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

    const nextErrors = validateSignup(values);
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

    const { error } = await authClient.signUp.email({
      name: values.name.trim(),
      email: values.email.trim(),
      password: values.password,
    });

    if (error) {
      setServerError(
        getAuthErrorMessage(
          error,
          "We couldn't create your account. Please try again.",
        ),
      );
      setIsSubmitting(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthCard
      badge="Passenger account"
      title="Create your account"
      description="Sign up to book train tickets and manage your journeys."
      headingId="signup-heading"
    >
      <div className="mt-6">
        <GoogleAuthButton
          disabled={isBusy}
          isLoading={isGoogleLoading}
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
        <FormField id="signup-name" label="Full name" error={errors.name}>
          <Input
            id="signup-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            value={values.name}
            disabled={isBusy}
            onChange={(event) => updateField("name", event.target.value)}
            aria-invalid={Boolean(errors.name) || undefined}
            aria-describedby={fieldDescribedBy("signup-name", errors.name)}
            className={inputClassName}
          />
        </FormField>

        <FormField id="signup-email" label="Email address" error={errors.email}>
          <Input
            id="signup-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            disabled={isBusy}
            onChange={(event) => updateField("email", event.target.value)}
            aria-invalid={Boolean(errors.email) || undefined}
            aria-describedby={fieldDescribedBy("signup-email", errors.email)}
            className={inputClassName}
          />
        </FormField>

        <FormField
          id="signup-password"
          label="Password"
          error={errors.password}
          hint={`Use at least ${MIN_PASSWORD_LENGTH} characters.`}
        >
          <PasswordInput
            id="signup-password"
            name="password"
            value={values.password}
            onChange={(value) => updateField("password", value)}
            autoComplete="new-password"
            placeholder="Create a password"
            disabled={isBusy}
            invalid={Boolean(errors.password)}
            describedBy={fieldDescribedBy(
              "signup-password",
              errors.password,
              `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
            )}
          />
        </FormField>

        <FormField
          id="signup-confirm-password"
          label="Confirm password"
          error={errors.confirmPassword}
        >
          <PasswordInput
            id="signup-confirm-password"
            name="confirmPassword"
            value={values.confirmPassword}
            onChange={(value) => updateField("confirmPassword", value)}
            autoComplete="new-password"
            placeholder="Repeat your password"
            disabled={isBusy}
            invalid={Boolean(errors.confirmPassword)}
            describedBy={fieldDescribedBy(
              "signup-confirm-password",
              errors.confirmPassword,
            )}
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
              Creating account…
            </>
          ) : (
            <>
              Create account
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
        >
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
