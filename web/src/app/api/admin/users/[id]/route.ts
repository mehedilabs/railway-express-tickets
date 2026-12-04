import { NextResponse } from "next/server";

import { requireAdminRequest } from "@/lib/admin-api";
import { isValidUserId, updateUserRole } from "@/lib/admin-users";
import { isUserRole } from "@/lib/roles";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const gate = await requireAdminRequest(request);

  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const { id } = await context.params;

  if (!isValidUserId(id)) {
    return NextResponse.json(
      { error: "That user ID is not valid." },
      { status: 400 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Send the new role as JSON." },
      { status: 400 },
    );
  }

  const requestedRole =
    body && typeof body === "object"
      ? (body as { role?: unknown }).role
      : undefined;

  if (!isUserRole(requestedRole)) {
    return NextResponse.json(
      { error: "Choose a valid role." },
      { status: 400 },
    );
  }

  try {
    const result = await updateUserRole(
      gate.session.user.id,
      id,
      requestedRole,
    );

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }

    return NextResponse.json(
      { user: result.user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[admin-users] Failed to update a user role", {
      name: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      { error: "We couldn't update that user's role. Please try again." },
      { status: 500 },
    );
  }
}
