import { NextResponse } from "next/server";

import { uploadAvatarFromRequest } from "@/lib/avatar-upload";

function getConfiguredOrigin() {
  const value = process.env.BETTER_AUTH_URL;

  if (!value) {
    return null;
  }

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function isVerifiedSignupUpload(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return false;
  }

  try {
    const requestOrigin = new URL(request.url).origin;
    return origin === requestOrigin || origin === getConfiguredOrigin();
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isVerifiedSignupUpload(request)) {
    return NextResponse.json(
      { error: "This request could not be verified." },
      { status: 403 },
    );
  }

  const result = await uploadAvatarFromRequest(request);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ image: result.image });
}
