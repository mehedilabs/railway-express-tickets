import { UserRound } from "lucide-react";

import { cn } from "@/lib/utils";

type UserAvatarProps = {
  name: string;
  image?: string | null;
  className?: string;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) {
    return null;
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

export function UserAvatar({ name, image, className }: UserAvatarProps) {
  const initials = getInitials(name);

  return (
    <span
      className={cn(
        "relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary text-lg font-bold text-secondary-foreground",
        className,
      )}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatars come from external providers and user uploads
        <img
          src={image}
          alt={`${name}'s avatar`}
          className="size-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : initials ? (
        <span aria-hidden="true">{initials}</span>
      ) : (
        <UserRound aria-hidden="true" className="size-1/2" />
      )}
    </span>
  );
}
