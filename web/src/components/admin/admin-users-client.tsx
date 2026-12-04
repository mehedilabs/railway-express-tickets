"use client";

import {
  AlertTriangle,
  Loader2,
  Search,
  ShieldCheck,
  TrainFront,
  UserCog,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { UserAvatar } from "@/components/profile/user-avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { adminApiFetch } from "@/lib/admin-api-client";
import type { AdminUser } from "@/lib/admin-types";
import {
  getUserRoleLabel,
  isUserRole,
  USER_ROLE_OPTIONS,
  type UserRole,
} from "@/lib/roles";
import { cn } from "@/lib/utils";

type AdminUsersClientProps = {
  initialUsers: AdminUser[];
  initialTruncated: boolean;
  initialError?: string | null;
  currentUserId: string;
};

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatJoined(value: string | null) {
  if (!value) {
    return "Unknown";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "Unknown" : dateFormatter.format(date);
}

function isAdminUser(value: unknown): value is AdminUser {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.id === "string" &&
    typeof record.name === "string" &&
    typeof record.email === "string" &&
    (record.image === null || typeof record.image === "string") &&
    isUserRole(record.role) &&
    (record.createdAt === null || typeof record.createdAt === "string")
  );
}

function readErrorMessage(value: unknown, fallback: string) {
  if (value && typeof value === "object") {
    const record = value as { detail?: unknown; error?: unknown };
    const message =
      typeof record.detail === "string" ? record.detail : record.error;

    if (typeof message === "string" && message.trim()) {
      return message;
    }
  }

  return fallback;
}

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase",
        role === "ADMIN" && "border-primary/25 bg-primary/10 text-primary",
        role === "OPERATOR" &&
          "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400",
        role === "PASSENGER" && "border-border bg-muted text-muted-foreground",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          role === "ADMIN" && "bg-primary",
          role === "OPERATOR" && "bg-amber-500",
          role === "PASSENGER" && "bg-muted-foreground/60",
        )}
      />
      {getUserRoleLabel(role)}
    </span>
  );
}

function YouBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-gradient-to-r from-primary to-brand-strong px-2 py-0.5 text-[10px] font-bold tracking-wider text-primary-foreground uppercase shadow-xs">
      You
    </span>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  loading,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  loading: boolean;
}) {
  return (
    <div className="group flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-all group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-md group-hover:shadow-primary/30">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
          {label}
        </p>
        {loading ? (
          <Skeleton className="mt-1 h-6 w-10" />
        ) : (
          <p className="font-heading text-2xl leading-none font-extrabold tracking-tight text-foreground">
            {value}
          </p>
        )}
      </div>
    </div>
  );
}

function RoleSelect({
  user,
  disabled,
  onSelect,
}: {
  user: AdminUser;
  disabled: boolean;
  onSelect: (role: UserRole) => void;
}) {
  return (
    <Select
      value={user.role}
      disabled={disabled}
      onValueChange={(value) => {
        if (isUserRole(value)) {
          onSelect(value);
        }
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={`Change role for ${user.name}`}
        className="h-9 w-full rounded-xl border-border/70 bg-card px-3 text-sm font-medium shadow-xs transition-colors hover:border-primary/30 hover:bg-primary/5 lg:w-40"
      >
        <SelectValue>{getUserRoleLabel(user.role)}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        {USER_ROLE_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function AdminUsersClient({
  initialUsers,
  initialTruncated,
  initialError = null,
  currentUserId,
}: AdminUsersClientProps) {
  const router = useRouter();
  const firstRun = useRef(true);
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);
  const [truncated, setTruncated] = useState(initialTruncated);
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [nextRole, setNextRole] = useState<UserRole | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setLoadError(null);

      try {
        const response = await adminApiFetch(
          `/api/v1/admin/users?query=${encodeURIComponent(query.trim())}`,
          {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          },
        );
        const payload: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            readErrorMessage(
              payload,
              "We couldn't load users right now. Please try again.",
            ),
          );
        }

        if (
          !payload ||
          typeof payload !== "object" ||
          !Array.isArray((payload as { users?: unknown }).users) ||
          typeof (payload as { truncated?: unknown }).truncated !== "boolean"
        ) {
          throw new Error(
            "We couldn't load users right now. Please try again.",
          );
        }

        const list = payload as { users: unknown[]; truncated: boolean };
        const validUsers = list.users.filter(isAdminUser);

        setUsers(validUsers);
        setTruncated(list.truncated);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setLoadError(
          error instanceof Error
            ? error.message
            : "We couldn't load users right now. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, reloadKey]);

  function requestRoleChange(user: AdminUser, role: UserRole) {
    if (role === user.role) {
      return;
    }

    if (user.id === currentUserId) {
      toast.add({
        title: "You can't change your own role",
        description: "Another administrator must update your account role.",
        type: "warning",
      });
      return;
    }

    setSelectedUser(user);
    setNextRole(role);
    setUpdateError(null);
  }

  async function confirmRoleChange() {
    if (!selectedUser || !nextRole || isUpdating) {
      return;
    }

    const target = selectedUser;
    const role = nextRole;

    setIsUpdating(true);
    setUpdateError(null);

    try {
      const response = await adminApiFetch(`/api/v1/admin/users/${target.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ role }),
      });
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message = readErrorMessage(
          payload,
          "We couldn't update that user's role. Please try again.",
        );
        setUpdateError(message);
        toast.add({
          title: "Role not updated",
          description: message,
          type: "error",
        });
        return;
      }

      const updatedUser =
        payload && typeof payload === "object"
          ? (payload as { user?: unknown }).user
          : undefined;

      if (!isAdminUser(updatedUser)) {
        throw new Error("Invalid response");
      }

      setUsers((current) =>
        current.map((user) =>
          user.id === updatedUser.id ? updatedUser : user,
        ),
      );
      setSelectedUser(null);
      setNextRole(null);
      toast.add({
        title: "Role updated",
        description: `${updatedUser.name} is now ${getUserRoleLabel(
          updatedUser.role,
        )}.`,
        type: "success",
      });
      router.refresh();
    } catch {
      const message = "We couldn't update that user's role. Please try again.";
      setUpdateError(message);
      toast.add({
        title: "Role not updated",
        description: message,
        type: "error",
      });
    } finally {
      setIsUpdating(false);
    }
  }

  const hasQuery = query.trim().length > 0;
  const showSkeleton = isSearching && users.length === 0;

  const adminCount = users.filter((user) => user.role === "ADMIN").length;
  const operatorCount = users.filter((user) => user.role === "OPERATOR").length;
  const passengerCount = users.filter(
    (user) => user.role === "PASSENGER",
  ).length;

  return (
    <div className="flex flex-col gap-6">
      {/* ───────── Hero ───────── */}
      <section
        aria-labelledby="admin-users-heading"
        className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/12 via-card to-brand-strong/10 p-6 shadow-sm sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-primary/15 blur-3xl"
        />
        <Users
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-6 size-44 -rotate-6 text-primary/[0.07] sm:size-56"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-xs backdrop-blur">
            <Users className="size-3.5" aria-hidden="true" />
            Administration
          </span>

          <h1
            id="admin-users-heading"
            className="mt-4 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl"
          >
            User{" "}
            <span className="bg-gradient-to-r from-primary to-brand-strong bg-clip-text text-transparent">
              management
            </span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
            Review every registered Railway Express account and manage who can
            operate as a passenger, operator, or administrator.
          </p>
        </div>
      </section>

      {/* ───────── Stats ───────── */}
      {loadError ? null : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label={hasQuery ? "Matched" : "Total users"}
            value={users.length}
            icon={Users}
            loading={showSkeleton}
          />
          <StatCard
            label="Admins"
            value={adminCount}
            icon={ShieldCheck}
            loading={showSkeleton}
          />
          <StatCard
            label="Operators"
            value={operatorCount}
            icon={TrainFront}
            loading={showSkeleton}
          />
          <StatCard
            label="Passengers"
            value={passengerCount}
            icon={UserRound}
            loading={showSkeleton}
          />
        </div>
      )}

      {/* ───────── Directory ───────── */}
      <section
        aria-labelledby="user-directory-heading"
        className="rounded-3xl border border-border/70 bg-card p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="user-directory-heading"
              className="font-heading text-lg font-bold text-foreground"
            >
              User directory
            </h2>
            <p
              className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"
              aria-live="polite"
            >
              {isSearching ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin text-primary"
                    aria-hidden="true"
                  />
                  Searching…
                </>
              ) : (
                <>
                  {users.length} {users.length === 1 ? "user" : "users"}
                  {hasQuery ? " matched" : " registered"}
                </>
              )}
            </p>
          </div>

          <div className="w-full sm:max-w-sm">
            <label htmlFor="admin-user-search" className="sr-only">
              Search users by name or email
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="admin-user-search"
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name or email"
                autoComplete="off"
                className="h-11 rounded-xl border-border/70 bg-muted/40 pr-10 pl-10 text-sm transition-colors focus-visible:bg-card"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {truncated ? (
          <p className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
            Showing the first 200 users. Refine your search to narrow the list.
          </p>
        ) : null}

        <div className="mt-5">
          {loadError ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive ring-8 ring-destructive/5">
                <AlertTriangle className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Users could not be loaded
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {loadError}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReloadKey((value) => value + 1)}
                disabled={isSearching}
                className="rounded-xl"
              >
                {isSearching ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                Try again
              </Button>
            </div>
          ) : showSkeleton ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 rounded-2xl border border-border/70 p-4"
                >
                  <Skeleton className="size-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-40 max-w-full" />
                    <Skeleton className="h-3 w-56 max-w-full" />
                  </div>
                  <Skeleton className="h-9 w-28" />
                </div>
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.03] p-10 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
                <Users className="size-6" aria-hidden="true" />
              </span>
              <div>
                <p className="font-heading text-base font-bold text-foreground">
                  {hasQuery ? "No matching users" : "No users yet"}
                </p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  {hasQuery
                    ? `No accounts match “${query.trim()}”. Try a different name or email address.`
                    : "Registered accounts will appear here once people sign up."}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-2xl border border-border/70 lg:block">
                <table className="w-full">
                  <caption className="sr-only">
                    Registered Railway Express users
                  </caption>
                  <thead className="bg-gradient-to-r from-primary/[0.07] via-muted/60 to-muted/60 text-left text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">
                        User
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Role
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Joined
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-right">
                        Manage role
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {users.map((user) => {
                      const isSelf = user.id === currentUserId;

                      return (
                        <tr
                          key={user.id}
                          className={cn(
                            "transition-colors hover:bg-primary/[0.04]",
                            isSelf && "bg-primary/[0.03]",
                          )}
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex min-w-0 items-center gap-3">
                              <UserAvatar
                                name={user.name}
                                image={user.image}
                                className="size-10 text-xs ring-2 ring-primary/15 ring-offset-2 ring-offset-card"
                              />
                              <div className="min-w-0">
                                <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                  <span className="truncate">{user.name}</span>
                                  {isSelf ? <YouBadge /> : null}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {user.email || "No email address"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <RoleBadge role={user.role} />
                          </td>
                          <td className="px-4 py-3.5 text-sm whitespace-nowrap text-muted-foreground">
                            {formatJoined(user.createdAt)}
                          </td>
                          <td className="px-5 py-3.5">
                            <div
                              className="flex justify-end"
                              title={
                                isSelf
                                  ? "You can't change your own role."
                                  : undefined
                              }
                            >
                              <RoleSelect
                                user={user}
                                disabled={isSelf || isUpdating}
                                onSelect={(role) =>
                                  requestRoleChange(user, role)
                                }
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="grid grid-cols-1 gap-3 lg:hidden">
                {users.map((user) => {
                  const isSelf = user.id === currentUserId;

                  return (
                    <article
                      key={user.id}
                      className={cn(
                        "rounded-2xl border border-border/70 p-4 transition-colors hover:border-primary/25",
                        isSelf && "border-primary/25 bg-primary/[0.03]",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <UserAvatar
                          name={user.name}
                          image={user.image}
                          className="size-11 text-xs ring-2 ring-primary/15 ring-offset-2 ring-offset-card"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                            <span className="truncate">{user.name}</span>
                            {isSelf ? <YouBadge /> : null}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {user.email || "No email address"}
                          </p>
                          <div className="mt-2">
                            <RoleBadge role={user.role} />
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-xs text-muted-foreground">
                          Joined {formatJoined(user.createdAt)}
                        </span>
                        <div
                          title={
                            isSelf
                              ? "You can't change your own role."
                              : undefined
                          }
                        >
                          <RoleSelect
                            user={user}
                            disabled={isSelf || isUpdating}
                            onSelect={(role) => requestRoleChange(user, role)}
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* ───────── Confirm dialog ───────── */}
      <AlertDialog
        open={selectedUser !== null}
        onOpenChange={(open) => {
          if (!open && !isUpdating) {
            setSelectedUser(null);
            setNextRole(null);
            setUpdateError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <UserCog aria-hidden="true" />
            </AlertDialogMedia>
            <AlertDialogTitle>Change this user&apos;s role?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedUser && nextRole ? (
                <>
                  <span className="font-semibold text-foreground">
                    {selectedUser.name}
                  </span>{" "}
                  will change from{" "}
                  <span className="font-semibold text-foreground">
                    {getUserRoleLabel(selectedUser.role)}
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold text-foreground">
                    {getUserRoleLabel(nextRole)}
                  </span>
                  . This updates their access immediately.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {updateError ? (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {updateError}
            </p>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isUpdating}
              onClick={confirmRoleChange}
            >
              {isUpdating ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Updating…
                </>
              ) : (
                "Change role"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
