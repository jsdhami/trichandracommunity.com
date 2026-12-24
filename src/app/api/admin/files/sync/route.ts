import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin-api-auth";
import { isGoogleDriveConfigured } from "@/lib/google-drive";
import { syncMediaLibraryWithDrive } from "@/lib/google-drive-files";

export const runtime = "nodejs";

export async function POST() {
  const authorization = await requireAdminPermission("media");
  if ("response" in authorization) return authorization.response;
  if (!isGoogleDriveConfigured()) {
    return NextResponse.json(
      { error: "Google Drive OAuth and token encryption are not configured on this server." },
      { status: 503 },
    );
  }
  try {
    const result = await syncMediaLibraryWithDrive();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Could not sync media library with Google Drive.", error);
    return NextResponse.json({ error: "Could not sync the media library with Google Drive." }, { status: 500 });
  }
}
