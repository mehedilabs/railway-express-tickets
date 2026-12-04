export function DashboardFallback() {
  return (
    <div className="min-h-svh bg-background" aria-busy="true">
      <div className="hidden md:block">
        <aside className="fixed inset-y-0 left-0 z-10 flex w-64 flex-col border-r border-border bg-sidebar p-4">
          <div className="h-12 w-full animate-pulse rounded-xl bg-muted" />
          <div className="mt-6 space-y-2">
            <div className="h-10 animate-pulse rounded-full bg-muted" />
            <div className="h-10 animate-pulse rounded-full bg-muted" />
          </div>
          <div className="mt-auto h-28 animate-pulse rounded-2xl bg-muted" />
        </aside>

        <div className="md:pl-64">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-card px-4 backdrop-blur-xl sm:px-6">
            <div className="h-9 w-9 animate-pulse rounded-xl bg-muted" />
            <div className="space-y-1.5">
              <div className="h-3 w-32 animate-pulse rounded bg-muted" />
              <div className="h-4 w-40 animate-pulse rounded bg-muted" />
            </div>
          </header>

          <div className="flex min-h-[60vh] flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
            <div className="h-40 animate-pulse rounded-3xl border border-border bg-card" />
            <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
              <div className="h-56 animate-pulse rounded-3xl border border-border bg-card" />
              <div className="h-56 animate-pulse rounded-3xl border border-border bg-card" />
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 lg:p-8 md:hidden">
        <div className="h-10 w-36 animate-pulse rounded-lg bg-muted" />
        <div className="mt-6 h-40 animate-pulse rounded-3xl border border-border bg-card" />
      </div>
    </div>
  );
}
