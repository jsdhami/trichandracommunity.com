import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/admin-api-auth";
import {
  disableAdminEditor,
  updateAdminEditor,
  validateAdminPermissions,
  validateAdminProfile,
} from "@/lib/admin-users";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, { params }: RouteContext) {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;
  const { id } = await params;
  if (!idPattern.test(id)) return NextResponse.json({ error: "A valid editor ID is required." }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Editor profile and permissions are required." }, { status: 400 });
  }
  const source = body as Record<string, unknown>;
  const profile = validateAdminProfile(source.profile);
  if (typeof profile === "string") return NextResponse.json({ error: profile }, { status: 400 });
  const permissions = validateAdminPermissions(source.permissions);
  if (typeof permissions === "string") return NextResponse.json({ error: permissions }, { status: 400 });

  try {
    if (!(await updateAdminEditor(id, profile, permissions))) {
      return NextResponse.json({ error: "Editor account not found." }, { status: 404 });
    }
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Could not update an editor profile.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Editor profile and permissions could not be updated." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;
  const { id } = await params;
  if (!idPattern.test(id)) return NextResponse.json({ error: "A valid editor ID is required." }, { status: 400 });
  try {
    if (!(await disableAdminEditor(id))) return NextResponse.json({ error: "Active editor account not found." }, { status: 404 });
    return NextResponse.json({ disabled: true });
  } catch (error) {
    console.error("Could not disable an editor account.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Editor access could not be removed." }, { status: 500 });
  }
}
