"use client";

import { Camera, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useId, useRef, useState } from "react";

import { UserAvatar } from "@/components/profile/user-avatar";
import { Button } from "@/components/ui/button";
import {
  AVATAR_ACCEPT,
  isAvatarMimeType,
  MAX_AVATAR_BYTES,
  MAX_AVATAR_MEGABYTES,
} from "@/lib/avatar-rules";

type AvatarUploaderProps = {
  name: string;
  image?: string | null;
};

type AvatarResponse = {
  image?: string;
  error?: string;
};

export function AvatarUploader({ name, image }: AvatarUploaderProps) {
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [currentImage, setCurrentImage] = useState(image ?? null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    if (!isAvatarMimeType(file.type)) {
      setStatus(null);
      setError("Choose a JPEG, PNG, or WebP image.");
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setStatus(null);
      setError(`Choose an image smaller than ${MAX_AVATAR_MEGABYTES} MB.`);
      return;
    }

    setIsUploading(true);
    setError(null);
    setStatus(null);

    try {
      const formData = new FormData();
      formData.set("file", file);

      const response = await fetch("/api/avatar", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json().catch(() => null)) as
        | AvatarResponse
        | null;

      if (!response.ok || !payload?.image) {
        setError(
          payload?.error ?? "We couldn't upload your photo. Please try again.",
        );
        return;
      }

      setCurrentImage(payload.image);
      setStatus("Profile photo updated.");
      router.refresh();
    } catch {
      setError("We couldn't upload your photo. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <UserAvatar name={name} image={currentImage} className="size-20 text-xl" />

      <div className="min-w-0">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={AVATAR_ACCEPT}
          disabled={isUploading}
          onChange={handleFileChange}
          className="sr-only"
        />

        <Button
          type="button"
          variant="outline"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="h-10 gap-2 rounded-xl border-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-visible:ring-ring/70"
        >
          {isUploading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Camera className="size-4" aria-hidden="true" />
          )}
          {isUploading
            ? "Uploading…"
            : currentImage
              ? "Change photo"
              : "Upload photo"}
        </Button>

        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          JPEG, PNG, or WebP. Maximum {MAX_AVATAR_MEGABYTES} MB.
        </p>

        {error ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        {status ? (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            {status}
          </p>
        ) : null}
      </div>
    </div>
  );
}
