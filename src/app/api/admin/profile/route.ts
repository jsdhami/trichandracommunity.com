import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/admin-api-auth";
import { updateAdminProfile, validateAdminProfile } from "@/lib/admin-users";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const profile = validateAdminProfile(body);
  if (typeof profile === "string") return NextResponse.json({ error: profile }, { status: 400 });

  try {
    return NextResponse.json({ profile: await updateAdminProfile(authorization.identity.email, profile) });
  } catch (error) {
    console.error("Could not update the owner profile.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "The owner profile could not be updated." }, { status: 500 });
  }
}
