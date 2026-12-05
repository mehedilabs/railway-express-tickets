"use client";

import { ArrowRight, ImagePlus, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import { AuthCard, AuthErrorAlert } from "@/components/auth/auth-card";
import { FormField, fieldDescribedBy } from "@/components/auth/form-field";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/profile/user-avatar";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { AVATAR_ACCEPT, MAX_AVATAR_MEGABYTES, validateAvatarFile } from "@/lib/avatar-rules";
import {
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateName,
  validateNewPassword,
  validatePasswordConfirmation,
} from "@/lib/auth-validation";
import { withRedirect } from "@/lib/redirect";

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

async function uploadSignupPhoto(file: File) {
  const formData = new FormData();
  formData.set("file", file);

  const response = await fetch("/api/signup/avatar", {
    method: "POST",
    body: formData,
  });
  const payload = (await response.json().catch(() => null)) as
    | { image?: string; error?: string }
    | null;

  if (!response.ok || !payload?.image) {
    throw new Error(
      payload?.error ?? "We couldn't upload your photo. Please try again.",
    );
  }

  return payload.image;
}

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

export function SignupForm({ redirect }: { redirect?: string | null }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<SignupValues>(initialValues);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const isBusy = isSubmitting || isGoogleLoading;

  // Where to go after a successful sign-up (defaults to the dashboard).
  const nextPath = redirect ?? "/dashboard";

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploadedPhotoImage, setUploadedPhotoImage] = useState<string | null>(
    null,
  );

  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photoPreview) {
      return;
    }

    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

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

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    const validation = validateAvatarFile(file);

    if (!validation.valid) {
      setPhotoError(validation.error);
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }

    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setPhotoError(null);
    setUploadedPhotoImage(null);
  }

  function handleRemovePhoto() {
    setPhotoFile(null);
    setPhotoPreview(null);
    setPhotoError(null);
    setUploadedPhotoImage(null);

    if (photoInputRef.current) {
      photoInputRef.current.value = "";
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
    setPhotoError(null);

    let image: string | undefined;

    if (photoFile) {
      setIsUploadingPhoto(true);

      try {
        image = uploadedPhotoImage ?? (await uploadSignupPhoto(photoFile));
        setUploadedPhotoImage(image);
      } catch (uploadError) {
        setPhotoError(
          uploadError instanceof Error
            ? uploadError.message
            : "We couldn't upload your photo. Please try again.",
        );
        setIsUploadingPhoto(false);
        setIsSubmitting(false);
        return;
      } finally {
        setIsUploadingPhoto(false);
      }
    }

    const { error } = await authClient.signUp.email({
      name: values.name.trim(),
      email: values.email.trim(),
      password: values.password,
      ...(image ? { image } : {}),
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

    router.push(nextPath);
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

        <div className="rounded-xl border border-border bg-background/40 p-4">
          <div className="flex items-center gap-4">
            <UserAvatar
              name={values.name.trim() || "New passenger"}
              image={photoPreview}
              className="size-16 text-base"
            />

            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                Profile photo{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                JPEG, PNG, or WebP. Maximum {MAX_AVATAR_MEGABYTES} MB.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  ref={photoInputRef}
                  id="signup-photo"
                  type="file"
                  accept={AVATAR_ACCEPT}
                  disabled={isBusy}
                  onChange={handlePhotoChange}
                  className="sr-only"
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => photoInputRef.current?.click()}
                  className="h-10 gap-2 rounded-xl border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted focus-visible:ring-ring/70"
                >
                  {isUploadingPhoto ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="size-4" aria-hidden="true" />
                  )}
                  {isUploadingPhoto
                    ? "Uploading photo..."
                    : photoFile
                      ? "Change photo"
                      : "Choose photo"}
                </Button>

                {photoFile ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isBusy}
                    onClick={handleRemovePhoto}
                    className="h-10 rounded-xl px-4 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" aria-hidden="true" />
                    Remove
                  </Button>
                ) : null}
              </div>

              {photoFile ? (
                <p className="mt-2 truncate text-xs text-muted-foreground">
                  {photoFile.name}
                </p>
              ) : null}

              {photoError ? (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {photoError}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <Button
          type="submit"
          disabled={isBusy}
          className="h-11 w-full gap-2 rounded-xl text-sm font-semibold hover:bg-brand-strong focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          {isUploadingPhoto ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Uploading photo…
            </>
          ) : isSubmitting ? (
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
          href={withRedirect("/login", redirect ?? null)}
          className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
        >
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
