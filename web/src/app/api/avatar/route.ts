import { NextResponse } from "next/server";

import { uploadAvatarFromRequest } from "@/lib/avatar-upload";
import { auth } from "@/lib/auth";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json(
      { error: "You must be signed in to update your avatar." },
      { status: 401 },
    );
  }

  const result = await uploadAvatarFromRequest(request);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  try {
    await auth.api.updateUser({
      body: { image: result.image },
      headers: request.headers,
    });
  } catch {
    return NextResponse.json(
      { error: "We couldn't update your avatar. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ image: result.image });
}
