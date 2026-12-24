import { executeSql, getDatabase, queryAll, queryOne, type SqlExecutor } from "@/lib/database";
import type { MediaAsset } from "@/lib/content-model";

export type MediaCategory =
  | "campuses"
  | "articles"
  | "notices"
  | "opportunities"
  | "study-materials"
  | "past-questions"
  | "research-papers"
  | "general";

export const mediaCategories: MediaCategory[] = [
  "campuses",
  "articles",
  "notices",
  "opportunities",
  "study-materials",
  "past-questions",
  "research-papers",
  "general",
];

export type MediaFileRecord = {
  id: string;
  original_name: string;
  provider: "google-drive" | "cloudflare-r2";
  object_key: string;
  thumbnail_key: string | null;
  public_url: string | null;
  thumbnail_url: string | null;
  mime_type: string;
  size_bytes: number;
  thumbnail_size_bytes: number;
  category: MediaCategory;
  access_level: "public" | "private";
  download_restricted: number;
  title: string;
  description: string;
  alt_text: string;
  caption: string;
  sha256: string;
  drive_account_id: string | null;
  drive_file_id: string | null;
  drive_folder_id: string | null;
  drive_web_view_link: string | null;
  image_width: number | null;
  image_height: number | null;
  page_count: number | null;
  uploaded_by: string;
  uploaded_at: string;
  status: "ready";
};

export type MediaFileFilters = {
  query: string;
  category: string;
  accountId?: string;
  type: "all" | "images" | "pdfs";
  page: number;
  pageSize: number;
};

export type MediaStorageStats = {
  fileCount: number;
  totalBytes: number;
  imageCount: number;
  imageBytes: number;
  pdfCount: number;
  pdfBytes: number;
  uploads: number;
  downloads: number;
};

function accessUrl(file: MediaFileRecord, thumbnail = false) {
  if (file.access_level === "public") {
    return `/api/files/${encodeURIComponent(file.id)}/download?inline=1${thumbnail ? "&thumbnail=1" : ""}`;
  }
  return `/api/admin/files/${encodeURIComponent(file.id)}/download?inline=1${thumbnail ? "&thumbnail=1" : ""}`;
}

export function toMediaAsset(
  file: MediaFileRecord,
  overrides: { alt?: string; caption?: string; title?: string; description?: string } = {},
): MediaAsset {
  return {
    id: file.id,
    provider: file.provider,
    name: file.original_name,
    ...(overrides.title || file.title ? { title: overrides.title ?? file.title } : {}),
    ...(overrides.description || file.description ? { description: overrides.description ?? file.description } : {}),
    mimeType: file.mime_type,
    url: accessUrl(file),
    ...(file.thumbnail_key ? { thumbnailUrl: accessUrl(file, true) } : {}),
    sizeBytes: file.size_bytes,
    category: file.category,
    accessLevel: file.access_level,
    ...(file.drive_account_id ? { driveAccountId: file.drive_account_id } : {}),
    ...(file.drive_file_id ? { driveFileId: file.drive_file_id } : {}),
    ...(file.drive_web_view_link ? { driveViewUrl: file.drive_web_view_link } : {}),
    uploadedAt: file.uploaded_at,
    ...(file.image_width ? { imageWidth: file.image_width } : {}),
    ...(file.image_height ? { imageHeight: file.image_height } : {}),
    ...(file.page_count ? { pageCount: file.page_count } : {}),
    ...(overrides.alt || file.alt_text ? { alt: overrides.alt ?? file.alt_text } : {}),
    ...(overrides.caption || file.caption ? { caption: overrides.caption ?? file.caption } : {}),
  };
}

export async function getMediaFile(id: string, executor?: SqlExecutor) {
  const database = executor ?? await getDatabase();
  return queryOne<MediaFileRecord>(
    database,
    "SELECT * FROM media_files WHERE id = ? AND status = 'ready'",
    [id],
  );
}

export async function listMediaFiles(filters: MediaFileFilters) {
  const where: string[] = ["media_files.status = 'ready'"];
  const parameters: Record<string, string | number> = {};
  const query = filters.query.trim().replace(/[\\%_]/g, "\\$&");
  if (query) {
    where.push("(media_files.original_name LIKE @query ESCAPE '\\' OR media_files.title LIKE @query ESCAPE '\\')");
    parameters.query = `%${query}%`;
  }
  if (filters.category) {
    where.push("media_files.category = @category");
    parameters.category = filters.category;
  }
  if (filters.accountId) {
    where.push("media_files.drive_account_id = @accountId");
    parameters.accountId = filters.accountId;
  }
  if (filters.type === "images") where.push("media_files.mime_type LIKE 'image/%'");
  if (filters.type === "pdfs") where.push("media_files.mime_type = 'application/pdf'");

  const clause = `WHERE ${where.join(" AND ")}`;
  const database = await getDatabase();
  const totalRow = await queryOne<{ count: number }>(
    database,
    `SELECT COUNT(*) AS count FROM media_files ${clause}`,
    parameters,
  );
  const total = Number(totalRow?.count ?? 0);
  const files = await queryAll<MediaFileRecord & { usage_count: number; account_email: string | null }>(
    database,
    `SELECT media_files.*, google_drive_accounts.email AS account_email,
       (SELECT COUNT(DISTINCT section || '/' || slug) FROM catalog_file_references WHERE file_id = media_files.id) AS usage_count
     FROM media_files
     LEFT JOIN google_drive_accounts ON google_drive_accounts.id = media_files.drive_account_id
     ${clause}
     ORDER BY uploaded_at DESC
     LIMIT @limit OFFSET @offset`,
    { ...parameters, limit: filters.pageSize, offset: (filters.page - 1) * filters.pageSize },
  );
  return {
    files: files.map((file) => ({
      ...toMediaAsset(file),
      usageCount: Number(file.usage_count ?? 0),
      accountEmail: file.account_email ?? null,
    })),
    total,
  };
}

export async function getMediaStorageStats(): Promise<MediaStorageStats> {
  const database = await getDatabase();
  const row = await queryOne<{
    file_count: number;
    total_bytes: number;
    image_count: number | null;
    image_bytes: number;
    pdf_count: number | null;
    pdf_bytes: number;
  }>(
    database,
    `SELECT
       COUNT(*) AS file_count,
       COALESCE(SUM(size_bytes + thumbnail_size_bytes), 0) AS total_bytes,
       SUM(CASE WHEN mime_type LIKE 'image/%' THEN 1 ELSE 0 END) AS image_count,
       COALESCE(SUM(CASE WHEN mime_type LIKE 'image/%' THEN size_bytes + thumbnail_size_bytes ELSE 0 END), 0) AS image_bytes,
       SUM(CASE WHEN mime_type = 'application/pdf' THEN 1 ELSE 0 END) AS pdf_count,
       COALESCE(SUM(CASE WHEN mime_type = 'application/pdf' THEN size_bytes ELSE 0 END), 0) AS pdf_bytes
     FROM media_files WHERE status = 'ready'`,
  );
  const events = await queryOne<{ uploads: number | null; downloads: number | null }>(
    database,
    `SELECT
       SUM(CASE WHEN action IN ('upload', 'replace') THEN 1 ELSE 0 END) AS uploads,
       SUM(CASE WHEN action = 'download' THEN 1 ELSE 0 END) AS downloads
     FROM media_file_events`,
  );
  return {
    fileCount: Number(row?.file_count ?? 0),
    totalBytes: Number(row?.total_bytes ?? 0),
    imageCount: Number(row?.image_count ?? 0),
    imageBytes: Number(row?.image_bytes ?? 0),
    pdfCount: Number(row?.pdf_count ?? 0),
    pdfBytes: Number(row?.pdf_bytes ?? 0),
    uploads: Number(events?.uploads ?? 0),
    downloads: Number(events?.downloads ?? 0),
  };
}

export async function recordMediaEvent(
  fileId: string,
  action: "upload" | "download" | "delete" | "replace",
  executor?: SqlExecutor,
) {
  const database = executor ?? await getDatabase();
  await executeSql(
    database,
    "INSERT INTO media_file_events (file_id, action, occurred_at) VALUES (?, ?, ?)",
    [fileId, action, new Date().toISOString()],
  );
}

export async function checkUploadRateLimit() {
  const database = await getDatabase();
  const now = new Date();
  await executeSql(
    database,
    "DELETE FROM media_upload_attempts WHERE attempted_at < ?",
    [new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString()],
  );
  await executeSql(
    database,
    "INSERT INTO media_upload_attempts (attempted_at) VALUES (?)",
    [now.toISOString()],
  );
  const counts = await queryOne<{ recent: number | null; daily: number }>(
    database,
    `SELECT
       SUM(CASE WHEN attempted_at >= @tenMinutesAgo THEN 1 ELSE 0 END) AS recent,
       COUNT(*) AS daily
     FROM media_upload_attempts`,
    {
      tenMinutesAgo: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
    },
  );
  return Number(counts?.recent ?? 0) <= 20 && Number(counts?.daily ?? 0) <= 100;
}
