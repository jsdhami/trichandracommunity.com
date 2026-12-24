import { NextResponse } from "next/server";
import { getMediaFile } from "@/lib/media-store";
import { GoogleDriveAccountError, GoogleDriveConfigurationError } from "@/lib/google-drive";
import { streamGoogleDriveFile } from "@/lib/google-drive-files";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "A valid file ID is required." }, { status: 400 });
  const file = await getMediaFile(id);
  if (!file || file.access_level !== "public") {
    return NextResponse.json({ error: "Public file not found." }, { status: 404 });
  }
  if (file.mime_type === "application/pdf") {
    if (new URL(request.url).searchParams.get("inline") === "1") {
      return NextResponse.redirect(new URL(`/api/files/${encodeURIComponent(file.id)}/preview`, request.url));
    }
    return NextResponse.json({ error: "PDF downloads are disabled. Use the Google Drive preview." }, { status: 403 });
  }
  try {
    const inline = new URL(request.url).searchParams.get("inline") === "1";
    return await streamGoogleDriveFile(file, request, inline);
  } catch (error) {
    if (error instanceof GoogleDriveConfigurationError || error instanceof GoogleDriveAccountError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const status = error && typeof error === "object" &&
      "response" in error && typeof error.response === "object" &&
      error.response && "status" in error.response && error.response.status === 404 ? 404 : 502;
    console.error("Could not serve a public Google Drive file download.", error);
    return NextResponse.json({ error: status === 404 ? "The Drive file no longer exists." : "The download could not be started." }, { status });
  }
}
