import { NextResponse } from "next/server";

import { requireAdminRequest } from "@/lib/admin-api";
import { listAdminUsers } from "@/lib/admin-users";

export async function GET(request: Request) {
  const gate = await requireAdminRequest(request);

  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  try {
    const query = new URL(request.url).searchParams.get("query") ?? "";
    const result = await listAdminUsers(query);

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[admin-users] Failed to list users", {
      name: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      { error: "We couldn't load users right now. Please try again." },
      { status: 500 },
    );
  }
}
