"use client";

import { AlertTriangle, Loader2, Search, UserCog, X } from "lucide-react";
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

const LOAD_ERROR = "We couldn't load users right now. Please try again.";
const UPDATE_ERROR = "We couldn't update that user's role. Please try again.";

const ROLE_EDGE: Record<UserRole, string> = {
  ADMIN: "border-l-primary",
  OPERATOR: "border-l-amber-500",
  PASSENGER: "border-l-border",
};

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatJoined(value: string | null) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? dateFormatter.format(date)
    : "Unknown";
}

function isAdminUser(value: unknown): value is AdminUser {
  if (!value || typeof value !== "object") return false;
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
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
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

        if (!response.ok)
          throw new Error(readErrorMessage(payload, LOAD_ERROR));

        const list = payload as { users?: unknown; truncated?: unknown } | null;
        if (
          !list ||
          !Array.isArray(list.users) ||
          typeof list.truncated !== "boolean"
        ) {
          throw new Error(LOAD_ERROR);
        }

        setUsers(list.users.filter(isAdminUser));
        setTruncated(list.truncated);
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadError(error instanceof Error ? error.message : LOAD_ERROR);
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, reloadKey]);

  function closeDialog() {
    setSelectedUser(null);
    setNextRole(null);
    setUpdateError(null);
  }

  function requestRoleChange(user: AdminUser, role: UserRole) {
    if (role === user.role) return;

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

  function showUpdateError(message: string) {
    setUpdateError(message);
    toast.add({
      title: "Role not updated",
      description: message,
      type: "error",
    });
  }

  async function confirmRoleChange() {
    if (!selectedUser || !nextRole || isUpdating) return;

    setIsUpdating(true);
    setUpdateError(null);

    try {
      const response = await adminApiFetch(
        `/api/v1/admin/users/${selectedUser.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ role: nextRole }),
        },
      );
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        showUpdateError(readErrorMessage(payload, UPDATE_ERROR));
        return;
      }

      const updated = (payload as { user?: unknown } | null)?.user;
      if (!isAdminUser(updated)) throw new Error("Invalid response");

      setUsers((current) =>
        current.map((u) => (u.id === updated.id ? updated : u)),
      );
      closeDialog();
      toast.add({
        title: "Role updated",
        description: `${updated.name} is now ${getUserRoleLabel(updated.role)}.`,
        type: "success",
      });
      router.refresh();
    } catch {
      showUpdateError(UPDATE_ERROR);
    } finally {
      setIsUpdating(false);
    }
  }

  const hasQuery = query.trim().length > 0;
  const showSkeleton = isSearching && users.length === 0;
  const countOf = (role: UserRole) =>
    users.filter((u) => u.role === role).length;
  const roles = [
    {
      label: "Admins",
      count: countOf("ADMIN"),
      color: "bg-primary-foreground",
    },
    { label: "Operators", count: countOf("OPERATOR"), color: "bg-amber-300" },
    {
      label: "Passengers",
      count: countOf("PASSENGER"),
      color: "bg-primary-foreground/40",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Ticket header */}
      <section className="overflow-hidden rounded-3xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
        <div className="flex flex-col md:flex-row">
          <div className="relative flex-1 p-6 sm:p-8">
            <h1 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
              User management
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 opacity-85">
              Review Railway Express accounts and manage who travels as a
              passenger, works as an operator, or runs the system as an admin.
            </p>
          </div>

          {loadError ? null : (
            <div className="relative flex flex-col justify-center border-t-2 border-dashed border-primary-foreground/30 px-8 py-6 md:w-56 md:border-t-0 md:border-l-2">
              <p className="font-heading text-5xl font-extrabold tabular-nums">
                {showSkeleton ? "…" : users.length}
              </p>
              <p className="mt-1 text-sm opacity-85">
                {hasQuery ? "matched users" : "total users"}
              </p>
            </div>
          )}
        </div>

        {loadError ? null : (
          <div className="border-t border-primary-foreground/15 bg-black/10 px-6 py-4 sm:px-8">
            <div aria-hidden="true" className="flex h-2.5 gap-1">
              {roles.map((role) =>
                role.count > 0 ? (
                  <span
                    key={role.label}
                    className={cn("min-w-3 rounded-sm", role.color)}
                    style={{ flexGrow: role.count, flexBasis: 0 }}
                  />
                ) : null,
              )}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              {roles.map((role) => (
                <li key={role.label} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={cn("size-2.5 rounded-sm", role.color)}
                  />
                  {role.label}
                  <strong className="tabular-nums">
                    {showSkeleton ? "…" : role.count}
                  </strong>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Directory */}
      <section aria-labelledby="user-directory-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="user-directory-heading"
              className="font-heading text-xl font-bold"
            >
              User directory
            </h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {isSearching
                ? "Searching…"
                : `${users.length} ${users.length === 1 ? "user" : "users"} ${hasQuery ? "matched" : "registered"}`}
            </p>
          </div>

          <div className="relative w-full sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Search users by name or email"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name or email"
              autoComplete="off"
              className="h-11 rounded-full bg-card pr-11 pl-11 text-sm"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/70"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>
        </div>

        {truncated ? (
          <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
            Showing the first 200 users. Refine your search to narrow the list.
          </p>
        ) : null}

        <div className="mt-4">
          {loadError ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center"
            >
              <AlertTriangle
                aria-hidden="true"
                className="size-6 text-destructive"
              />
              <p className="text-sm font-semibold">Users could not be loaded</p>
              <p className="text-sm text-muted-foreground">{loadError}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReloadKey((v) => v + 1)}
                disabled={isSearching}
              >
                {isSearching ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                Try again
              </Button>
            </div>
          ) : showSkeleton ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((item) => (
                <Skeleton key={item} className="h-20 w-full rounded-2xl" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-10 text-center">
              <p className="font-heading font-bold">
                {hasQuery ? "No matching users" : "No users yet"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasQuery
                  ? `No accounts match “${query.trim()}”. Try a different name or email address.`
                  : "Registered accounts will appear here once people sign up."}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {users.map((user) => {
                const isSelf = user.id === currentUserId;

                return (
                  <li
                    key={user.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-2xl border border-l-4 bg-card p-4 transition-shadow hover:shadow-md sm:flex-row sm:items-center",
                      ROLE_EDGE[user.role],
                      isSelf && "bg-primary/5",
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <UserAvatar
                        name={user.name}
                        image={user.image}
                        className="size-11 text-xs"
                      />
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                          <span className="truncate">{user.name}</span>
                          {isSelf ? (
                            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">
                              You
                            </span>
                          ) : null}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {user.email || "No email address"}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground sm:w-36">
                      Joined {formatJoined(user.createdAt)}
                    </p>

                    <div
                      title={
                        isSelf ? "You can't change your own role." : undefined
                      }
                    >
                      <Select
                        value={user.role}
                        disabled={isSelf || isUpdating}
                        onValueChange={(value) => {
                          if (isUserRole(value)) requestRoleChange(user, value);
                        }}
                      >
                        <SelectTrigger
                          size="sm"
                          aria-label={`Change role for ${user.name}`}
                          className="h-9 w-full rounded-full px-4 sm:w-40"
                        >
                          <SelectValue>
                            {getUserRoleLabel(user.role)}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent align="end">
                          {USER_ROLE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <AlertDialog
        open={selectedUser !== null}
        onOpenChange={(open) => {
          if (!open && !isUpdating) closeDialog();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <UserCog aria-hidden="true" />
            </AlertDialogMedia>
            <AlertDialogTitle>Change this user&apos;s role?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedUser && nextRole
                ? `${selectedUser.name} will change from ${getUserRoleLabel(selectedUser.role)} to ${getUserRoleLabel(nextRole)}. This updates their access immediately.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {updateError ? (
            <p
              role="alert"
              className="rounded-xl bg-destructive/5 px-3 py-2 text-sm text-destructive"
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
                  <Loader2 className="size-4 animate-spin" /> Updating…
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
