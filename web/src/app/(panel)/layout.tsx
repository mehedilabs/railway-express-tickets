// app/(panel)/layout.tsx
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { DashboardFallback } from "@/components/dashboard/dashboard-fallback";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getSession } from "@/lib/session";

async function PanelShell({ children }: { children: ReactNode }) {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  const { user } = session;

  return (
    <DashboardShell
      user={{
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
      }}
    >
      {children}
    </DashboardShell>
  );
}

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <PanelShell>{children}</PanelShell>
    </Suspense>
  );
}
