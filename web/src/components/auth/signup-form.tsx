"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";

import { FormField, fieldDescribedBy } from "@/components/auth/form-field";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<SignupValues>(initialValues);
  const [errors, setErrors] = useState<SignupErrors>({});

  function updateField(field: keyof SignupValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validateSignup(values);
    setErrors(nextErrors);

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      formRef.current
        ?.querySelector<HTMLInputElement>(`[name="${firstInvalidField}"]`)
        ?.focus();
    }
  }

  return (
    <section
      aria-labelledby="signup-heading"
      className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8"
    >
      <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
        Passenger account
      </span>

      <h1
        id="signup-heading"
        className="mt-4 text-3xl font-bold tracking-tight text-foreground"
      >
        Create your account
      </h1>

      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Sign up to book train tickets and manage your journeys.
      </p>

      <div className="mt-6">
        <GoogleAuthButton />
      </div>

      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        <span className="text-xs font-medium text-muted-foreground">
          or continue with email
        </span>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>

      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <FormField id="signup-name" label="Full name" error={errors.name}>
          <Input
            id="signup-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            value={values.name}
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
            invalid={Boolean(errors.confirmPassword)}
            describedBy={fieldDescribedBy(
              "signup-confirm-password",
              errors.confirmPassword,
            )}
          />
        </FormField>

        <Button
          type="submit"
          className="h-11 w-full gap-2 rounded-xl text-sm font-semibold hover:bg-brand-strong focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          Create account
          <ArrowRight className="size-4" aria-hidden="true" />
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
    </section>
  );
}
