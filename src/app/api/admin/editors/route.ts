import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/admin-api-auth";
import {
  AdminEditorConflictError,
  createAdminEditor,
  getAdminProfile,
  listAdminEditors,
  normalizeAdminEmail,
  parseAdminPermissions,
} from "@/lib/admin-users";

export const runtime = "nodejs";

async function publicEditor(editor: Awaited<ReturnType<typeof listAdminEditors>>[number]) {
  return {
    id: editor.id,
    email: editor.email,
    status: editor.status,
    createdAt: editor.created_at,
    profile: await getAdminProfile(editor.email),
    permissions: parseAdminPermissions(editor.permissions_json),
  };
}

export async function GET() {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;
  try {
    const editors = await listAdminEditors();
    return NextResponse.json({
      owner: { email: authorization.identity.email, profile: authorization.identity.profile },
      editors: await Promise.all(editors.map(publicEditor)),
    });
  } catch (error) {
    console.error("Could not load editor accounts.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Editor accounts could not be loaded." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "An editor account is required." }, { status: 400 });
  }
  const email = normalizeAdminEmail((body as Record<string, unknown>).email);
  if (!email) return NextResponse.json({ error: "Enter a valid Google account email address." }, { status: 400 });

  try {
    const editor = await createAdminEditor(email, authorization.identity.email);
    return NextResponse.json({ editor: await publicEditor(editor) }, { status: 201 });
  } catch (error) {
    if (error instanceof AdminEditorConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Could not create an editor account.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Editor access could not be granted." }, { status: 500 });
  }
}
