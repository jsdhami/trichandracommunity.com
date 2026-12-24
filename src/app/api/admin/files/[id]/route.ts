import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin-api-auth";
import { executeSql, getDatabase, queryOne, withTransaction } from "@/lib/database";
import {
  MediaConflictError,
  MediaNotFoundError,
  MediaValidationError,
  maxPdfUploadBytes,
  uploadMediaFile,
  deleteGoogleDriveMediaFile,
  DriveAllocationError,
  DrivePartialDeleteError,
} from "@/lib/google-drive-files";
import { checkUploadRateLimit, getMediaFile, recordMediaEvent, type MediaFileRecord } from "@/lib/media-store";
import { GoogleDriveAccountError, GoogleDriveConfigurationError, isGoogleDriveConfigured } from "@/lib/google-drive";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maximumRequestBytes = maxPdfUploadBytes + 1024 * 1024;

export async function PATCH(request: Request, { params }: RouteContext) {
  const authorization = await requireAdminPermission("media");
  if ("response" in authorization) return authorization.response;
  const { id } = await params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "A valid file ID is required." }, { status: 400 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "File metadata must be an object." }, { status: 400 });
  }
  const source = body as Record<string, unknown>;
  if ((source.alt !== undefined && typeof source.alt !== "string") ||
      (source.caption !== undefined && typeof source.caption !== "string") ||
      (source.title !== undefined && typeof source.title !== "string") ||
      (source.description !== undefined && typeof source.description !== "string") ||
      (typeof source.title === "string" && source.title.length > 240) ||
      (typeof source.description === "string" && source.description.length > 2000) ||
      (source.pageCount !== undefined && (!Number.isInteger(source.pageCount) || Number(source.pageCount) < 1 || Number(source.pageCount) > 100_000))) {
    return NextResponse.json({ error: "File metadata is invalid." }, { status: 400 });
  }
  const file = await getMediaFile(id);
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  if (source.pageCount !== undefined && file.mime_type !== "application/pdf") {
    return NextResponse.json({ error: "Page count is only available for PDF files." }, { status: 400 });
  }
  const database = await getDatabase();
  await executeSql(
    database,
    `UPDATE media_files SET alt_text = @alt, caption = @caption, title = @title,
       description = @description, page_count = @pageCount
     WHERE id = @id AND status = 'ready'`,
    {
      id,
      alt: typeof source.alt === "string" ? source.alt.trim().slice(0, 500) : file.alt_text,
      caption: typeof source.caption === "string" ? source.caption.trim().slice(0, 500) : file.caption,
      title: typeof source.title === "string" ? source.title.trim() : file.title,
      description: typeof source.description === "string" ? source.description.trim() : file.description,
      pageCount: typeof source.pageCount === "number" ? source.pageCount : file.page_count,
    },
  );
  return NextResponse.json({ saved: true });
}

export async function PUT(request: Request, { params }: RouteContext) {
  const authorization = await requireAdminPermission("media");
  if ("response" in authorization) return authorization.response;
  if (!isGoogleDriveConfigured()) return NextResponse.json({ error: "Google Drive OAuth and token encryption are not configured on this server." }, { status: 503 });
  const { id } = await params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "A valid file ID is required." }, { status: 400 });
  const existing = await getMediaFile(id);
  if (!existing) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumRequestBytes) {
    return NextResponse.json({ error: "Files must be 50 MB or smaller." }, { status: 413 });
  }
  if (!(await checkUploadRateLimit())) return NextResponse.json({ error: "Upload limit reached. Try again later." }, { status: 429 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Replacement upload data could not be read." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a replacement image or PDF." }, { status: 400 });
  try {
    const result = await uploadMediaFile(file, existing.category, existing.access_level, id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof MediaValidationError) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof MediaConflictError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof MediaNotFoundError) return NextResponse.json({ error: error.message }, { status: 404 });
    if (error instanceof GoogleDriveConfigurationError || error instanceof GoogleDriveAccountError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof DriveAllocationError) return NextResponse.json({ error: error.message }, { status: 503 });
    console.error("Could not replace the Google Drive file.", error);
    return NextResponse.json({ error: "The replacement file could not be stored." }, { status: 502 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const authorization = await requireAdminPermission("media");
  if ("response" in authorization) return authorization.response;
  const { id } = await params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "A valid file ID is required." }, { status: 400 });

  const database = await getDatabase();
  let file: MediaFileRecord | undefined;
  try {
    file = await withTransaction(database, async (transaction) => {
      const current = await queryOne<MediaFileRecord>(transaction, "SELECT * FROM media_files WHERE id = ?", [id]);
      if (!current) throw new MediaNotFoundError("File not found.");
      const references = await queryOne<{ count: number }>(
        transaction,
        `SELECT COUNT(DISTINCT section || '/' || slug) AS count
         FROM catalog_file_references WHERE file_id = ?`,
        [id],
      );
      const count = Number(references?.count ?? 0);
      if (count) {
        throw new MediaConflictError(`This file is used by ${count} content record${count === 1 ? "" : "s"} and cannot be deleted.`);
      }
      await executeSql(transaction, "UPDATE media_files SET status = 'deleting' WHERE id = ?", [id]);
      return current;
    });
  } catch (error) {
    if (error instanceof MediaNotFoundError) return NextResponse.json({ error: error.message }, { status: 404 });
    if (error instanceof MediaConflictError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Could not reserve the Google Drive file for deletion.", error);
    return NextResponse.json({ error: "The file could not be prepared for deletion." }, { status: 500 });
  }

  try {
    await deleteGoogleDriveMediaFile(file);
  } catch (error) {
    if (error instanceof DrivePartialDeleteError) {
      await executeSql(
        database,
        `UPDATE media_files SET status = 'ready', thumbnail_key = NULL,
           thumbnail_url = NULL, thumbnail_size_bytes = 0 WHERE id = ?`,
        [id],
      );
    } else {
      await executeSql(database, "UPDATE media_files SET status = 'ready' WHERE id = ?", [id]);
    }
    if (error instanceof MediaConflictError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof GoogleDriveConfigurationError || error instanceof GoogleDriveAccountError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("Could not delete the Google Drive file.", error);
    return NextResponse.json({ error: "Google Drive could not delete the file. The file remains in the library; try again." }, { status: 502 });
  }

  try {
    await withTransaction(database, async (transaction) => {
      await executeSql(transaction, "DELETE FROM media_files WHERE id = ? AND status = 'deleting'", [id]);
      await recordMediaEvent(id, "delete", transaction);
    });
  } catch (error) {
    console.error("Google Drive file was removed, but its metadata could not be deleted.", error);
    return NextResponse.json({ error: "The Drive object was removed, but its file record could not be deleted. Retry removal." }, { status: 500 });
  }
  return NextResponse.json({ deleted: true });
}
