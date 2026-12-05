import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { sanitizeReturnPath } from "@/lib/redirect";

export const metadata: Metadata = {
  title: "Sign in | Railway Express",
  description:
    "Sign in to your Railway Express account to manage train ticket bookings.",
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  const redirectPath = sanitizeReturnPath((await searchParams).redirect);

  return <LoginForm redirect={redirectPath} />;
}
