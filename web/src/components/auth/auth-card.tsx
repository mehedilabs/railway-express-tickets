import type { ReactNode } from "react";

type AuthCardProps = {
  badge: string;
  title: string;
  description: string;
  headingId: string;
  children: ReactNode;
};

export function AuthCard({
  badge,
  title,
  description,
  headingId,
  children,
}: AuthCardProps) {
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8"
    >
      <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
        {badge}
      </span>

      <h1
        id={headingId}
        className="mt-4 text-3xl font-bold tracking-tight text-foreground"
      >
        {title}
      </h1>

      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {description}
      </p>

      {children}
    </section>
  );
}

type AuthErrorAlertProps = {
  message?: string | null;
};

export function AuthErrorAlert({ message }: AuthErrorAlertProps) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm leading-6 text-destructive"
    >
      {message}
    </div>
  );
}
