import { createHash, randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import sharp from "sharp";
import { executeSql, getDatabase, queryAll, queryOne, withTransaction } from "@/lib/database";
import { refreshCatalogMediaReferences } from "@/lib/catalog-store";
import {
  deleteGoogleDriveObject,
  ensureGoogleDriveFolder,
  GoogleDriveAccountError,
  GoogleDriveConfigurationError,
  getGoogleDriveAccount,
  getGoogleDriveObject,
  isGoogleDriveConfigured,
  isGoogleDriveFileMissingOrTrashed,
  isGoogleReauthorizationError,
  listGoogleDriveAccounts,
  markGoogleDriveAccountReconnectRequired,
  restrictGoogleDriveFileDownloads,
  syncGoogleDriveQuota,
  uploadGoogleDriveObject,
  type GoogleDriveAccountRecord,
} from "@/lib/google-drive";
import {
  getMediaFile,
  recordMediaEvent,
  toMediaAsset,
  type MediaCategory,
  type MediaFileRecord,
} from "@/lib/media-store";
import type { MediaAsset } from "@/lib/content-model";

export const maxImageUploadBytes = 12 * 1024 * 1024;
export const maxPdfUploadBytes = 50 * 1024 * 1024;

const imageTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".gif", "image/gif"],
]);

export class MediaValidationError extends Error {}
export class MediaConflictError extends Error {}
export class MediaNotFoundError extends Error {}
export class DriveAllocationError extends Error {}
export class DrivePartialDeleteError extends Error {
  constructor(readonly cause: unknown) {
    super("The thumbnail was deleted, but the original file could not be removed.");
  }
}

type UploadResult = {
  asset: MediaAsset;
  reused: boolean;
  warning?: string;
};

type DriveUploadPair = {
  accountId: string;
  originalId: string;
  originalFolderId: string;
  originalViewUrl: string | null;
  thumbnailId: string | null;
  thumbnailSize: number;
};

function safeOriginalName(name: string) {
  const cleaned = name.replace(/[\\/]/g, "_").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 180);
  return cleaned || "uploaded-file";
}

function detectMimeType(bytes: Buffer) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6))) return "image/gif";
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (bytes.length >= 5 && bytes.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
  return "";
}

function matchingExtension(name: string, mimeType: string) {
  const extension = name.match(/\.[^.]+$/)?.[0].toLowerCase() ?? "";
  if (mimeType === "application/pdf") return extension === ".pdf";
  return imageTypes.get(extension) === mimeType;
}

async function readUploadFile(file: File) {
  if (file.size < 1) throw new MediaValidationError("Choose a non-empty image or PDF.");
  if (file.size > maxPdfUploadBytes) throw new MediaValidationError("Files must be 50 MB or smaller.");
  return Buffer.from(await file.arrayBuffer());
}

function hasCapacity(account: GoogleDriveAccountRecord, requiredBytes: number) {
  if (account.storage_limit_bytes === null) return true;
  if (account.storage_usage_bytes === null) return false;
  return Math.max(0, account.storage_limit_bytes - account.storage_usage_bytes) >= requiredBytes;
}

function isStorageQuotaError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const source = error as {
    response?: { status?: number; data?: { error?: { errors?: Array<{ reason?: string }>; message?: string } } };
  };
  const reason = source.response?.data?.error?.errors?.[0]?.reason ?? "";
  const message = source.response?.data?.error?.message ?? "";
  return source.response?.status === 403 && /storageFull|quotaExceeded/i.test(`${reason} ${message}`);
}

async function deleteUploadedPair(pair: DriveUploadPair) {
  for (const id of [pair.thumbnailId, pair.originalId]) {
    if (!id) continue;
    try {
      await deleteGoogleDriveObject(pair.accountId, id);
    } catch (error) {
      console.error("Could not clean up an incomplete Google Drive upload.", error);
    }
  }
}

async function uploadToEligibleAccount(input: {
  name: string;
  mimeType: string;
  body: Buffer;
  thumbnailBuffer: Buffer | null;
  category: MediaCategory;
  accessLevel: "public" | "private";
}) {
  const accounts = (await listGoogleDriveAccounts()).filter((account) =>
    account.status === "connected" && account.enabled,
  );
  if (!accounts.length) {
    throw new DriveAllocationError("Connect and enable a Google Drive account before uploading files.");
  }

  const database = await getDatabase();
  const requiredBytes = input.body.length + (input.thumbnailBuffer?.length ?? 0);
  let capacityCount = 0;
  let finalError: unknown;
  for (const savedAccount of accounts) {
    try {
      await syncGoogleDriveQuota(savedAccount.id);
      const currentAccount = await queryOne<GoogleDriveAccountRecord>(
        database,
        "SELECT * FROM google_drive_accounts WHERE id = ?",
        [savedAccount.id],
      );
      if (!currentAccount || currentAccount.status !== "connected" || !hasCapacity(currentAccount, requiredBytes)) continue;
      capacityCount += 1;

      const isImage = input.mimeType.startsWith("image/");
      const originalFolderId = await ensureGoogleDriveFolder(
        currentAccount.id,
        input.category,
        isImage ? "image" : "document",
      );
      const pair: DriveUploadPair = {
        accountId: currentAccount.id,
        originalId: "",
        originalFolderId,
        originalViewUrl: null,
        thumbnailId: null,
        thumbnailSize: input.thumbnailBuffer?.length ?? 0,
      };
      try {
        const original = await uploadGoogleDriveObject({
          accountId: currentAccount.id,
          folderId: originalFolderId,
          name: input.name,
          mimeType: input.mimeType,
          body: input.body,
          operationId: randomUUID(),
          publicAccess: input.accessLevel === "public",
          restrictDownloads: input.mimeType === "application/pdf",
        });
        pair.originalId = original.id;
        pair.originalViewUrl = original.webViewLink;

        if (input.thumbnailBuffer) {
          const thumbnailFolderId = await ensureGoogleDriveFolder(currentAccount.id, input.category, "thumbnail");
          const thumbnail = await uploadGoogleDriveObject({
            accountId: currentAccount.id,
            folderId: thumbnailFolderId,
            name: `${input.name.replace(/\.[^.]+$/, "")}-thumbnail.webp`,
            mimeType: "image/webp",
            body: input.thumbnailBuffer,
            operationId: randomUUID(),
            publicAccess: input.accessLevel === "public",
          });
          pair.thumbnailId = thumbnail.id;
        }
        return pair;
      } catch (error) {
        await deleteUploadedPair(pair);
        throw error;
      }
    } catch (error) {
      finalError = error;
      if (isGoogleReauthorizationError(error)) {
        await markGoogleDriveAccountReconnectRequired(savedAccount.id);
        continue;
      }
      if (isStorageQuotaError(error)) continue;
      console.error(`Google Drive upload failed for ${savedAccount.email}.`, error);
    }
  }

  if (!capacityCount) {
    throw new DriveAllocationError("No enabled Google Drive account has enough reported available storage for this file.");
  }
  if (finalError) {
    throw new DriveAllocationError("The upload failed on eligible Google Drive accounts. Check account status and retry once.");
  }
  throw new DriveAllocationError("All enabled Google Drive accounts are unavailable or have reached their storage limits.");
}

export async function uploadMediaFile(
  file: File,
  category: MediaCategory,
  accessLevel: "public" | "private",
  replaceId?: string,
  details: { alt?: string; caption?: string; title?: string; description?: string } = {},
): Promise<UploadResult> {
  if (!isGoogleDriveConfigured()) {
    throw new GoogleDriveConfigurationError("Google Drive OAuth and token encryption are not configured on this server.");
  }

  const originalName = safeOriginalName(file.name);
  const declaredMime = file.type.trim().toLowerCase();
  const buffer = await readUploadFile(file);
  const detectedMime = detectMimeType(buffer);
  if (!detectedMime) throw new MediaValidationError("This file is not a supported image or PDF.");
  if (declaredMime && declaredMime !== detectedMime) {
    throw new MediaValidationError("The uploaded file content does not match its declared file type.");
  }
  if (!matchingExtension(originalName, detectedMime)) {
    throw new MediaValidationError("The file extension does not match its actual content.");
  }
  if (detectedMime.startsWith("image/") && buffer.length > maxImageUploadBytes) {
    throw new MediaValidationError("Images must be 12 MB or smaller.");
  }

  const existing = replaceId ? await getMediaFile(replaceId) : undefined;
  if (replaceId && !existing) throw new MediaNotFoundError("The file to replace could not be found.");
  if (existing && (existing.mime_type.startsWith("image/") !== detectedMime.startsWith("image/") ||
      existing.access_level !== accessLevel)) {
    throw new MediaValidationError("Replacement files must keep the same access level and media type.");
  }

  const sha256 = createHash("sha256").update(buffer).digest("hex");
  const existingAccount = existing?.drive_account_id ? await getGoogleDriveAccount(existing.drive_account_id) : undefined;
  if (existing?.provider === "google-drive" && existing.sha256 === sha256 && existingAccount?.status === "connected") {
    return { asset: toMediaAsset(existing), reused: true };
  }
  const database = await getDatabase();
  const duplicate = await queryOne<MediaFileRecord>(
    database,
    `SELECT files.* FROM media_files AS files
     INNER JOIN google_drive_accounts AS accounts ON accounts.id = files.drive_account_id
     WHERE files.provider = 'google-drive' AND files.sha256 = @sha256 AND files.mime_type = @mimeType
       AND files.access_level = @accessLevel AND files.status = 'ready' AND accounts.status = 'connected'
       AND (@replaceId IS NULL OR files.id != @replaceId)
     LIMIT 1`,
    { sha256, mimeType: detectedMime, accessLevel, replaceId: replaceId ?? null },
  );
  if (duplicate) {
    const stale = duplicate.drive_account_id && duplicate.drive_file_id
      ? await isGoogleDriveFileMissingOrTrashed(duplicate.drive_account_id, duplicate.drive_file_id).catch(() => false)
      : false;
    if (stale) {
      await removeUnreferencedMediaRecord(duplicate.id);
    } else {
      if (replaceId) {
        throw new MediaConflictError("An identical file is already in the Drive library. Select the existing file instead of replacing it.");
      }
      return { asset: toMediaAsset(duplicate), reused: true };
    }
  }

  let thumbnailBuffer: Buffer | null = null;
  let imageWidth: number | null = null;
  let imageHeight: number | null = null;
  if (detectedMime.startsWith("image/")) {
    try {
      const metadata = await sharp(buffer, { limitInputPixels: 40_000_000 }).metadata();
      if (!metadata.width || !metadata.height || !metadata.format) {
        throw new MediaValidationError("The uploaded image could not be decoded.");
      }
      imageWidth = metadata.width;
      imageHeight = metadata.height;
      thumbnailBuffer = await sharp(buffer, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 720, height: 540, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer();
    } catch (error) {
      if (error instanceof MediaValidationError) throw error;
      throw new MediaValidationError("The uploaded image could not be decoded or optimized.");
    }
  }

  const uploaded = await uploadToEligibleAccount({
    name: originalName,
    mimeType: detectedMime,
    body: buffer,
    thumbnailBuffer,
    category,
    accessLevel,
  });
  const id = existing?.id ?? randomUUID();
  const uploadedAt = new Date().toISOString();
  const record = {
    id,
    original_name: originalName,
    object_key: `drive:${uploaded.accountId}:${uploaded.originalId}`,
    thumbnail_key: uploaded.thumbnailId,
    public_url: accessLevel === "public" ? `/api/files/${encodeURIComponent(id)}/download` : null,
    thumbnail_url: uploaded.thumbnailId && accessLevel === "public"
      ? `/api/files/${encodeURIComponent(id)}/download?thumbnail=1`
      : null,
    mime_type: detectedMime,
    size_bytes: buffer.length,
    thumbnail_size_bytes: uploaded.thumbnailSize,
    category,
    access_level: accessLevel,
    download_restricted: detectedMime === "application/pdf" ? 1 : 0,
    title: details.title?.trim().slice(0, 240) || existing?.title || originalName,
    description: details.description?.trim().slice(0, 2000) || existing?.description || "",
    alt_text: details.alt?.trim().slice(0, 500) || existing?.alt_text || (detectedMime.startsWith("image/") ? originalName : ""),
    caption: details.caption?.trim().slice(0, 500) || existing?.caption || "",
    sha256,
    image_width: imageWidth,
    image_height: imageHeight,
    drive_account_id: uploaded.accountId,
    drive_file_id: uploaded.originalId,
    drive_folder_id: uploaded.originalFolderId,
    drive_web_view_link: uploaded.originalViewUrl,
    uploaded_at: uploadedAt,
  };
  let databaseCommitted = false;
  try {
    await withTransaction(database, async (transaction) => {
      if (existing) {
        await executeSql(
          transaction,
          `UPDATE media_files SET
             provider = 'google-drive', original_name = @original_name, object_key = @object_key,
             thumbnail_key = @thumbnail_key, public_url = @public_url, thumbnail_url = @thumbnail_url,
             mime_type = @mime_type, size_bytes = @size_bytes, thumbnail_size_bytes = @thumbnail_size_bytes,
             category = @category, access_level = @access_level, download_restricted = @download_restricted,
             title = @title, description = @description,
             alt_text = @alt_text, caption = @caption,
             sha256 = @sha256, image_width = @image_width, image_height = @image_height,
             drive_account_id = @drive_account_id, drive_file_id = @drive_file_id,
             drive_folder_id = @drive_folder_id, drive_web_view_link = @drive_web_view_link,
             uploaded_at = @uploaded_at, status = 'ready'
           WHERE id = @id`,
          record,
        );
        await refreshCatalogMediaReferences({ ...existing, ...record, provider: "google-drive" } as MediaFileRecord, transaction);
        await executeSql(
          transaction,
          "INSERT INTO media_file_events (file_id, action, occurred_at) VALUES (?, 'replace', ?)",
          [id, uploadedAt],
        );
      } else {
        await executeSql(
          transaction,
          `INSERT INTO media_files (
             id, provider, original_name, object_key, thumbnail_key, public_url, thumbnail_url,
             mime_type, size_bytes, thumbnail_size_bytes, category, access_level, download_restricted,
             title, description, alt_text, caption,
             sha256, image_width, image_height, uploaded_by, uploaded_at, drive_account_id,
             drive_file_id, drive_folder_id, drive_web_view_link
           ) VALUES (
             @id, 'google-drive', @original_name, @object_key, @thumbnail_key, @public_url, @thumbnail_url,
             @mime_type, @size_bytes, @thumbnail_size_bytes, @category, @access_level, @download_restricted,
             @title, @description, @alt_text, @caption,
             @sha256, @image_width, @image_height, 'admin', @uploaded_at, @drive_account_id,
             @drive_file_id, @drive_folder_id, @drive_web_view_link
           )`,
          record,
        );
        await executeSql(
          transaction,
          "INSERT INTO media_file_events (file_id, action, occurred_at) VALUES (?, 'upload', ?)",
          [id, uploadedAt],
        );
      }
    });
    databaseCommitted = true;
  } catch (error) {
    await deleteUploadedPair({
      accountId: uploaded.accountId,
      originalId: uploaded.originalId,
      originalFolderId: uploaded.originalFolderId,
      originalViewUrl: uploaded.originalViewUrl,
      thumbnailId: uploaded.thumbnailId,
      thumbnailSize: uploaded.thumbnailSize,
    });
    throw error;
  }

  let warning: string | undefined;
  if (existing?.provider === "google-drive" && existing.drive_account_id) {
    try {
      await deleteGoogleDriveObject(existing.drive_account_id, existing.drive_file_id);
      await deleteGoogleDriveObject(existing.drive_account_id, existing.thumbnail_key);
    } catch (error) {
      console.error("The replacement is active, but the previous Google Drive file could not be removed.", error);
      warning = "The replacement is active, but the previous Drive file could not be removed.";
    }
  } else if (existing && existing.provider !== "google-drive") {
    warning = "This legacy file was replaced in Drive. Its old external-storage copy could not be removed automatically.";
  }

  const saved = await getMediaFile(id);
  if (!databaseCommitted || !saved) throw new Error("The uploaded file metadata could not be read after saving.");
  return { asset: toMediaAsset(saved), reused: false, ...(warning ? { warning } : {}) };
}

export async function deleteGoogleDriveMediaFile(file: MediaFileRecord) {
  if (file.provider !== "google-drive" || !file.drive_account_id) {
    throw new MediaConflictError("This legacy file must be replaced with a Google Drive copy before it can be deleted.");
  }
  let thumbnailDeleted = false;
  try {
    if (file.thumbnail_key) {
      await deleteGoogleDriveObject(file.drive_account_id, file.thumbnail_key);
      thumbnailDeleted = true;
    }
    await deleteGoogleDriveObject(file.drive_account_id, file.drive_file_id);
  } catch (error) {
    if (thumbnailDeleted) throw new DrivePartialDeleteError(error);
    throw error;
  }
}

async function removeUnreferencedMediaRecord(id: string): Promise<"removed" | "referenced"> {
  const database = await getDatabase();
  return withTransaction(database, async (transaction) => {
    const references = await queryOne<{ count: number }>(
      transaction,
      `SELECT COUNT(DISTINCT section || '/' || slug) AS count
       FROM catalog_file_references WHERE file_id = ?`,
      [id],
    );
    if (Number(references?.count ?? 0) > 0) return "referenced";
    const result = await executeSql(
      transaction,
      "DELETE FROM media_files WHERE id = ? AND status = 'ready'",
      [id],
    );
    if (result.rowsAffected > 0) {
      await recordMediaEvent(id, "delete", transaction);
    }
    return "removed";
  });
}

export type DriveSyncResult = {
  checked: number;
  removed: number;
  skippedReferenced: number;
  errors: number;
};

export async function syncMediaLibraryWithDrive(): Promise<DriveSyncResult> {
  const database = await getDatabase();
  const files = await queryAll<Pick<MediaFileRecord, "id" | "drive_account_id" | "drive_file_id">>(
    database,
    `SELECT files.id, files.drive_account_id, files.drive_file_id
     FROM media_files AS files
     INNER JOIN google_drive_accounts AS accounts ON accounts.id = files.drive_account_id
     WHERE files.provider = 'google-drive'
       AND files.status = 'ready'
       AND files.drive_account_id IS NOT NULL
       AND files.drive_file_id IS NOT NULL
       AND accounts.status = 'connected'`,
  );

  let removed = 0;
  let skippedReferenced = 0;
  let errors = 0;

  for (const file of files) {
    if (!file.drive_account_id || !file.drive_file_id) continue;
    try {
      const missing = await isGoogleDriveFileMissingOrTrashed(file.drive_account_id, file.drive_file_id);
      if (!missing) continue;
      const outcome = await removeUnreferencedMediaRecord(file.id);
      if (outcome === "removed") removed += 1;
      else skippedReferenced += 1;
    } catch (error) {
      errors += 1;
      console.error(`Could not verify Google Drive file ${file.drive_file_id}.`, error);
    }
  }

  return { checked: files.length, removed, skippedReferenced, errors };
}

export async function ensureGoogleDrivePdfDownloadRestricted(file: MediaFileRecord) {
  if (file.mime_type !== "application/pdf") {
    throw new MediaConflictError("Drive preview is available only for PDF files.");
  }
  if (file.provider !== "google-drive" || !file.drive_account_id || !file.drive_file_id) {
    throw new MediaConflictError("This legacy PDF must be replaced with a Google Drive copy before preview.");
  }
  if (file.download_restricted) return;
  await restrictGoogleDriveFileDownloads(file.drive_account_id, file.drive_file_id);
  const database = await getDatabase();
  await executeSql(
    database,
    `UPDATE media_files SET download_restricted = 1
     WHERE id = ? AND provider = 'google-drive' AND status = 'ready'`,
    [file.id],
  );
}

function contentDisposition(name: string, inline: boolean) {
  const fallback = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${inline ? "inline" : "attachment"}; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

function responseHeader(headers: unknown, name: string) {
  if (!headers || typeof headers !== "object") return undefined;
  const source = headers as Record<string, string | number | undefined> & { get?: (key: string) => string | null };
  const value = source.get?.(name) ?? source[name.toLowerCase()];
  return value === undefined || value === null ? undefined : String(value);
}

export async function streamGoogleDriveFile(
  file: MediaFileRecord,
  request: Request,
  inline: boolean,
) {
  if (file.provider !== "google-drive" || !file.drive_account_id || !file.drive_file_id) {
    return Response.json({ error: "This legacy file must be re-uploaded to Google Drive." }, { status: 410 });
  }
  const search = new URL(request.url).searchParams;
  const thumbnail = search.get("thumbnail") === "1";
  const driveFileId = thumbnail ? file.thumbnail_key : file.drive_file_id;
  if (!driveFileId) return Response.json({ error: "File preview is not available." }, { status: 404 });
  const range = thumbnail ? undefined : request.headers.get("range") ?? undefined;
  const object = await getGoogleDriveObject(file.drive_account_id, driveFileId, range);
  const body = object.data as Readable;
  const status = object.status === 206 ? 206 : 200;
  const contentType = thumbnail ? "image/webp" : file.mime_type;
  const filename = thumbnail ? `${file.id}.webp` : file.original_name;
  const headers = new Headers({
    "Content-Type": contentType,
    "Content-Disposition": contentDisposition(filename, thumbnail || inline),
    "Cache-Control": file.access_level === "public" ? "public, max-age=300" : "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  });
  const contentLength = responseHeader(object.headers, "content-length");
  const contentRange = responseHeader(object.headers, "content-range");
  if (contentLength) headers.set("Content-Length", contentLength);
  if (contentRange) headers.set("Content-Range", contentRange);
  if (!range && !thumbnail) await recordMediaEvent(file.id, "download");
  let canceled = false;
  let terminated = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      body.on("data", (chunk: Buffer) => {
        if (!canceled && !terminated) controller.enqueue(chunk);
      });
      body.on("end", () => {
        if (!canceled && !terminated) {
          terminated = true;
          controller.close();
        }
      });
      body.on("error", (error: Error) => {
        if (!canceled && !terminated) {
          terminated = true;
          controller.error(error);
        }
      });
      body.on("close", () => {
        if (!canceled && !terminated && !body.readableEnded) {
          terminated = true;
          controller.error(new GoogleDriveAccountError("The Google Drive download stream ended unexpectedly."));
        }
      });
    },
    cancel(reason) {
      canceled = true;
      body.destroy(reason instanceof Error ? reason : undefined);
    },
  });
  return new Response(stream, { status, headers });
}
