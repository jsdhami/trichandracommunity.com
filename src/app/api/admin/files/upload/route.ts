import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin-api-auth";
import { checkUploadRateLimit, mediaCategories } from "@/lib/media-store";
import {
  MediaConflictError,
  MediaNotFoundError,
  MediaValidationError,
  maxPdfUploadBytes,
  uploadMediaFile,
  DriveAllocationError,
} from "@/lib/google-drive-files";
import { GoogleDriveConfigurationError, isGoogleDriveConfigured } from "@/lib/google-drive";

export const runtime = "nodejs";

const maximumRequestBytes = maxPdfUploadBytes + 1024 * 1024;

export async function POST(request: Request) {
  const authorization = await requireAdminPermission("media");
  if ("response" in authorization) return authorization.response;
  if (!isGoogleDriveConfigured()) {
    return NextResponse.json({ error: "Google Drive OAuth and token encryption are not configured on this server." }, { status: 503 });
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumRequestBytes) {
    return NextResponse.json({ error: "Files must be 50 MB or smaller." }, { status: 413 });
  }
  if (!(await checkUploadRateLimit())) {
    return NextResponse.json({ error: "Upload limit reached. Try again later." }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Upload data could not be read." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image or PDF to upload." }, { status: 400 });
  const rawCategory = form.get("category");
  const category = typeof rawCategory === "string" ? rawCategory : "general";
  if (!mediaCategories.includes(category as typeof mediaCategories[number])) {
    return NextResponse.json({ error: "Choose a valid file category." }, { status: 400 });
  }
  const rawAccessLevel = form.get("accessLevel");
  const accessLevel = rawAccessLevel === "private" ? "private" : rawAccessLevel === "public" || rawAccessLevel === null ? "public" : "";
  if (!accessLevel) return NextResponse.json({ error: "Choose public or private file access." }, { status: 400 });
  const alt = form.get("alt");
  const caption = form.get("caption");
  if ((alt !== null && typeof alt !== "string") || (caption !== null && typeof caption !== "string")) {
    return NextResponse.json({ error: "Image alternative text and caption must be text." }, { status: 400 });
  }

  try {
    const result = await uploadMediaFile(file, category as typeof mediaCategories[number], accessLevel, undefined, {
      alt: typeof alt === "string" ? alt : undefined,
      caption: typeof caption === "string" ? caption : undefined,
    });
    return NextResponse.json(result, { status: result.reused ? 200 : 201 });
  } catch (error) {
    if (error instanceof MediaValidationError) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof MediaConflictError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof MediaNotFoundError) return NextResponse.json({ error: error.message }, { status: 404 });
    if (error instanceof GoogleDriveConfigurationError) return NextResponse.json({ error: error.message }, { status: 503 });
    if (error instanceof DriveAllocationError) return NextResponse.json({ error: error.message }, { status: 503 });
    console.error("Could not upload file to Google Drive.", error);
    return NextResponse.json({ error: "The file could not be uploaded to Google Drive." }, { status: 502 });
  }
}
