import { NextResponse } from "next/server";

import {
  AvatarStorageError,
  AvatarStorageNotConfiguredError,
  matchesAvatarSignature,
  uploadAvatarToImgbb,
} from "@/lib/avatar-storage";
import {
  isAvatarMimeType,
  MAX_AVATAR_BYTES,
  MAX_AVATAR_MEGABYTES,
} from "@/lib/avatar-rules";
import { auth } from "@/lib/auth";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json(
      { error: "You must be signed in to update your avatar." },
      { status: 401 },
    );
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Send the image as multipart form data." },
      { status: 400 },
    );
  }

  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Choose an image to upload." },
      { status: 400 },
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "The selected image is empty." },
      { status: 400 },
    );
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return NextResponse.json(
      { error: `Choose an image smaller than ${MAX_AVATAR_MEGABYTES} MB.` },
      { status: 400 },
    );
  }

  if (!isAvatarMimeType(file.type)) {
    return NextResponse.json(
      { error: "Choose a JPEG, PNG, or WebP image." },
      { status: 400 },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (!matchesAvatarSignature(bytes, file.type)) {
    return NextResponse.json(
      { error: "The selected file is not a valid image." },
      { status: 400 },
    );
  }

  try {
    const image = await uploadAvatarToImgbb(bytes, file.type);

    await auth.api.updateUser({
      body: { image },
      headers: request.headers,
    });

    return NextResponse.json({ image });
  } catch (error) {
    if (error instanceof AvatarStorageNotConfiguredError) {
      return NextResponse.json(
        { error: "Avatar uploads are not configured yet." },
        { status: 503 },
      );
    }

    if (error instanceof AvatarStorageError) {
      return NextResponse.json(
        { error: "We couldn't upload your photo. Please try again." },
        { status: 502 },
      );
    }

    return NextResponse.json(
      { error: "We couldn't update your avatar. Please try again." },
      { status: 500 },
    );
  }
}
