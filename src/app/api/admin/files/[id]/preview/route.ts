import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin-api-auth";
import { getMediaFile } from "@/lib/media-store";
import { GoogleDriveAccountError, GoogleDriveConfigurationError } from "@/lib/google-drive";
import { ensureGoogleDrivePdfDownloadRestricted, MediaConflictError } from "@/lib/google-drive-files";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: RouteContext) {
  const authorization = await requireAdminPermission("media");
  if ("response" in authorization) return authorization.response;
  const { id } = await params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "A valid file ID is required." }, { status: 400 });
  const file = await getMediaFile(id);
  if (!file || file.access_level !== "private") {
    return NextResponse.json({ error: "Private PDF not found." }, { status: 404 });
  }
  try {
    await ensureGoogleDrivePdfDownloadRestricted(file);
    if (!file.drive_file_id) {
      return NextResponse.json({ error: "This PDF has no Google Drive file ID." }, { status: 409 });
    }
    const view = new URL(request.url).searchParams.get("open") === "1" ? "view" : "preview";
    return NextResponse.redirect(
      `https://drive.google.com/file/d/${encodeURIComponent(file.drive_file_id)}/${view}`,
      { status: 302, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof MediaConflictError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof GoogleDriveConfigurationError || error instanceof GoogleDriveAccountError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("Could not enforce Google Drive PDF restrictions.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Google Drive could not enforce the PDF download restriction. Preview is unavailable." }, { status: 502 });
  }
}
