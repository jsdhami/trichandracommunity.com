import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/admin-api-auth";
import { getDatabase, queryOne } from "@/lib/database";
import {
  getGoogleDriveAccount,
  GoogleDriveAccountError,
  markGoogleDriveAccountDisconnected,
  revokeGoogleDriveToken,
  updateGoogleDriveAccount,
} from "@/lib/google-drive";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, { params }: RouteContext) {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;
  const { id } = await params;
  if (!idPattern.test(id)) return NextResponse.json({ error: "A valid account ID is required." }, { status: 400 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Account settings must be an object." }, { status: 400 });
  }
  const source = body as Record<string, unknown>;
  if ((source.priority !== undefined && (!Number.isInteger(source.priority) || Number(source.priority) < 1 || Number(source.priority) > 10_000)) ||
      (source.enabled !== undefined && typeof source.enabled !== "boolean") ||
      (source.rootFolderName !== undefined && typeof source.rootFolderName !== "string")) {
    return NextResponse.json({ error: "Account settings are invalid." }, { status: 400 });
  }
  try {
    await updateGoogleDriveAccount(id, {
      ...(source.priority !== undefined ? { priority: Number(source.priority) } : {}),
      ...(source.enabled !== undefined ? { enabled: source.enabled } : {}),
      ...(source.rootFolderName !== undefined ? { rootFolderName: source.rootFolderName } : {}),
    });
    return NextResponse.json({ saved: true });
  } catch (error) {
    if (error instanceof GoogleDriveAccountError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("Could not update Google Drive account settings.", error);
    return NextResponse.json({ error: "Account settings could not be saved." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;
  const { id } = await params;
  if (!idPattern.test(id)) return NextResponse.json({ error: "A valid account ID is required." }, { status: 400 });
  const account = await getGoogleDriveAccount(id);
  if (!account) return NextResponse.json({ error: "Google Drive account not found." }, { status: 404 });
  const database = await getDatabase();
  const references = (await queryOne<{ file_count: number; published_file_count: number }>(
    database,
    `SELECT COUNT(DISTINCT files.id) AS file_count,
       COUNT(DISTINCT CASE WHEN content.status = 'published' THEN files.id END) AS published_file_count
     FROM media_files AS files
     LEFT JOIN catalog_file_references AS refs ON refs.file_id = files.id
     LEFT JOIN catalog_items AS content ON content.section = refs.section AND content.slug = refs.slug
     WHERE files.drive_account_id = ? AND files.status = 'ready'`,
    [id],
  )) ?? { file_count: 0, published_file_count: 0 };

  try {
    await revokeGoogleDriveToken(account);
    await markGoogleDriveAccountDisconnected(id);
    return NextResponse.json({
      disconnected: true,
      retainedFiles: Number(references.file_count),
      publishedFilesAffected: Number(references.published_file_count),
      warning: references.file_count
        ? "Files remain in Drive and in the catalog. Add this account again with the same Google email to restore access."
        : "",
    });
  } catch (error) {
    console.error("Could not revoke the Google Drive account token.", error);
    return NextResponse.json({ error: "The account could not be disconnected. Try again after checking the connection." }, { status: 502 });
  }
}
