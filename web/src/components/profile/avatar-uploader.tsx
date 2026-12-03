"use client";

import { Camera, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useEffect, useId, useRef, useState } from "react";

import { UserAvatar } from "@/components/profile/user-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AVATAR_ACCEPT, MAX_AVATAR_MEGABYTES, validateAvatarFile } from "@/lib/avatar-rules";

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
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!previewUrl) {
      return;
    }

    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function resetSelection() {
    setSelectedFile(null);
    setPreviewUrl(null);
    setError(null);
  }

  function handleOpenChange(open: boolean) {
    if (isUploading) {
      return;
    }

    setIsDialogOpen(open);

    if (open) {
      resetSelection();
      setStatus(null);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    const validation = validateAvatarFile(file);

    if (!validation.valid) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setError(validation.error);
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
    setStatus(null);
  }

  async function handleUpload() {
    if (!selectedFile || isUploading) {
      return;
    }

    setIsUploading(true);
    setError(null);
    setStatus(null);

    try {
      const formData = new FormData();
      formData.set("file", selectedFile);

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
      resetSelection();
      router.refresh();
    } catch {
      setError("We couldn't upload your photo. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  const previewImage = previewUrl ?? currentImage;

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <UserAvatar
        name={name}
        image={currentImage}
        className="size-20 text-xl"
      />

      <div className="min-w-0">
        <Dialog open={isDialogOpen} onOpenChange={handleOpenChange}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Change profile photo</DialogTitle>
              <DialogDescription>
                Choose a JPEG, PNG, or WebP image up to {MAX_AVATAR_MEGABYTES} MB.
                Your current photo stays until the new one is ready.
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-4">
              <UserAvatar
                name={name}
                image={previewImage}
                className="size-20 text-xl"
              />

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

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUploading}
                    onClick={() => inputRef.current?.click()}
                    className="h-10 gap-2 rounded-xl border-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-visible:ring-ring/70"
                  >
                    {isUploading ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera className="size-4" aria-hidden="true" />
                    )}
                    {isUploading ? "Selecting…" : "Choose photo"}
                  </Button>

                  {selectedFile ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isUploading}
                      onClick={() => {
                        setSelectedFile(null);
                        setPreviewUrl(null);
                        setError(null);
                        if (inputRef.current) {
                          inputRef.current.value = "";
                        }
                      }}
                      className="h-10 rounded-xl px-4 text-sm font-semibold"
                    >
                      Remove photo
                    </Button>
                  ) : null}
                </div>

                {selectedFile ? (
                  <p className="mt-2 truncate text-xs text-muted-foreground">
                    {selectedFile.name}
                  </p>
                ) : null}

                {isUploading ? (
                  <div
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                  >
                    <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
                  </div>
                ) : null}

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

            <DialogFooter>
              {status ? (
                <DialogClose render={<Button size="sm">Done</Button>}>
                  Done
                </DialogClose>
              ) : (
                <>
                  <DialogClose render={<Button variant="outline" size="sm" disabled={isUploading}>Cancel</Button>}>
                    Cancel
                  </DialogClose>
                  <Button
                    type="button"
                    onClick={handleUpload}
                    disabled={isUploading || !selectedFile}
                    className="rounded-xl"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        Uploading…
                      </>
                    ) : (
                      "Upload"
                    )}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Button
          type="button"
          variant="outline"
          disabled={isUploading}
          onClick={() => setIsDialogOpen(true)}
          className="h-11 gap-2 rounded-xl border-border bg-card px-5 text-sm font-semibold hover:bg-muted focus-visible:ring-ring/70"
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
