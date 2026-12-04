import {
  Camera,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getRoleLabel } from "@/components/dashboard/dashboard-role";
import { AvatarUploader } from "@/components/profile/avatar-uploader";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Your profile | Railway Express",
  description: "Manage the photo and details shown on your account.",
};

function ContentSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
      <div className="h-44 rounded-3xl bg-muted" />
      <div className="h-72 rounded-3xl bg-muted" />
      <div className="h-40 rounded-3xl bg-muted" />
    </div>
  );
}

export default function DashboardProfilePage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <DashboardProfileContent />
    </Suspense>
  );
}

async function DashboardProfileContent() {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  const { user } = session;
  const roleLabel = getRoleLabel(user.role);

  const details = [
    { label: "Full name", value: user.name, icon: UserRound },
    { label: "Email address", value: user.email, icon: Mail },
    { label: "Account type", value: roleLabel, icon: ShieldCheck },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* ───────── Hero ───────── */}
      <section
        aria-labelledby="profile-heading"
        className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/12 via-card to-brand-strong/10 p-6 shadow-sm sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-primary/15 blur-3xl"
        />
        <UserRound
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-6 size-44 -rotate-6 text-primary/[0.07] sm:size-56"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-xs backdrop-blur">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Your account
          </span>

          <h1
            id="profile-heading"
            className="mt-4 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl"
          >
            Your{" "}
            <span className="bg-gradient-to-r from-primary to-brand-strong bg-clip-text text-transparent">
              profile
            </span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
            Keep your account photo up to date. It appears wherever your profile
            is shown across Railway Express.
          </p>
        </div>
      </section>

      {/* ───────── Profile photo ───────── */}
      <section
        aria-labelledby="profile-photo-heading"
        className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-8"
      >
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Camera className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id="profile-photo-heading"
              className="font-heading text-lg font-bold text-foreground"
            >
              Profile photo
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Photos you upload are stored securely and used only for your
              account.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.03] p-4 sm:p-6">
          <AvatarUploader name={user.name} image={user.image} />
        </div>

        <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" aria-hidden="true" />
          Your photo is private to your account.
        </p>
      </section>

      {/* ───────── Account details ───────── */}
      <section
        aria-labelledby="account-details-heading"
        className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-8"
      >
        <h2
          id="account-details-heading"
          className="font-heading text-lg font-bold text-foreground"
        >
          Account details
        </h2>

        <dl className="mt-5 grid gap-4 sm:grid-cols-3">
          {details.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-border/60 bg-muted/40 p-4 transition-colors hover:border-primary/20 hover:bg-primary/5"
            >
              <dt className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                <span className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <item.icon className="size-3.5" aria-hidden="true" />
                </span>
                {item.label}
              </dt>
              <dd className="mt-2.5 text-sm font-semibold break-words text-foreground">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
