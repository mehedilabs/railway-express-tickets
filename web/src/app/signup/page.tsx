import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { sanitizeReturnPath } from "@/lib/redirect";

export const metadata: Metadata = {
  title: "Create account | Railway Express",
  description:
    "Create a Railway Express passenger account to book train tickets across Bangladesh.",
};

export default function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <SignupContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignupContent({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  const redirectPath = sanitizeReturnPath((await searchParams).redirect);

  return <SignupForm redirect={redirectPath} />;
}
