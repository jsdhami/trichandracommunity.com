import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
import { google, type drive_v3 } from "googleapis";
import { executeSql, getDatabase, queryAll, queryOne, withTransaction } from "@/lib/database";

const driveScopes = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/drive.metadata.readonly",
];
const adminIdentityScopes = ["openid", "email", "profile"];
const folderMimeType = "application/vnd.google-apps.folder";
const retryableStatusCodes = new Set([408, 429, 500, 502, 503, 504]);
export const googleDriveCallbackPath = "/api/admin/drive/callback";
export const googleAdminCallbackPath = "/api/admin/auth/google/callback";
export const oauthStateCookieLifetimeSeconds = 10 * 60;

export class GoogleDriveConfigurationError extends Error {}
export class GoogleDriveAccountError extends Error {}

export type GoogleDriveAccountRecord = {
  id: string;
  email: string;
  refresh_token_encrypted: string | null;
  status: "connected" | "reconnect_required" | "disconnected";
  priority: number;
  enabled: number;
  root_folder_name: string;
  root_folder_id: string | null;
  storage_usage_bytes: number | null;
  storage_drive_usage_bytes: number | null;
  storage_limit_bytes: number | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
};

type QuotaSnapshot = {
  usageBytes: number | null;
  driveUsageBytes: number | null;
  limitBytes: number | null;
  syncedAt: string;
};

type UploadedDriveFile = {
  id: string;
  webViewLink: string | null;
  sizeBytes: number;
};

type CachedDriveClient = { refreshTokenEncrypted: string; client: drive_v3.Drive };
type DriveClientGlobal = typeof globalThis & {
  triChandraDriveClients?: Map<string, CachedDriveClient>;
};

function driveClientCache() {
  const global = globalThis as DriveClientGlobal;
  global.triChandraDriveClients ??= new Map();
  return global.triChandraDriveClients;
}

function invalidateDriveClient(id: string) {
  driveClientCache().delete(id);
}

function googleEnvironment() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) {
    throw new GoogleDriveConfigurationError(
      "Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI on the server.",
    );
  }
  try {
    const redirect = new URL(redirectUri);
    if (redirect.protocol !== "https:" &&
      !(redirect.protocol === "http:" && ["localhost", "127.0.0.1"].includes(redirect.hostname))) {
      throw new Error("Invalid redirect scheme.");
    }
    if (redirect.username || redirect.password || redirect.search || redirect.hash) {
      throw new Error("Invalid redirect URL.");
    }
  } catch {
    throw new GoogleDriveConfigurationError(
      "GOOGLE_REDIRECT_URI must be an HTTPS callback URL or a localhost HTTP URL.",
    );
  }
  return { clientId, clientSecret, redirectUri };
}

function encryptionKey() {
  const configured = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY?.trim();
  if (!configured) {
    throw new GoogleDriveConfigurationError("GOOGLE_TOKEN_ENCRYPTION_KEY must be configured on the server.");
  }
  const key = Buffer.from(configured, "base64");
  if (key.length !== 32) {
    throw new GoogleDriveConfigurationError(
      "GOOGLE_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.",
    );
  }
  return key;
}

export function isGoogleDriveConfigured() {
  try {
    googleEnvironment();
    encryptionKey();
    return true;
  } catch (error) {
    if (error instanceof GoogleDriveConfigurationError) return false;
    throw error;
  }
}

export function createGoogleOAuthClient() {
  const { clientId, clientSecret, redirectUri } = googleEnvironment();
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function createGoogleAdminOAuthClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GOOGLE_ADMIN_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) {
    throw new GoogleDriveConfigurationError(
      "Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_ADMIN_REDIRECT_URI on the server.",
    );
  }
  try {
    const redirect = new URL(redirectUri);
    if ((redirect.protocol !== "https:" &&
      !(redirect.protocol === "http:" && ["localhost", "127.0.0.1"].includes(redirect.hostname))) ||
      redirect.pathname !== googleAdminCallbackPath || redirect.username || redirect.password ||
      redirect.search || redirect.hash) {
      throw new Error("Invalid admin redirect URL.");
    }
  } catch {
    throw new GoogleDriveConfigurationError(
      `GOOGLE_ADMIN_REDIRECT_URI must be an HTTPS URL ending in ${googleAdminCallbackPath} or a localhost HTTP URL.`,
    );
  }
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function googleAdminAuthorizationUrl(state: string) {
  return createGoogleAdminOAuthClient().generateAuthUrl({
    access_type: "online",
    include_granted_scopes: false,
    prompt: "select_account",
    scope: adminIdentityScopes,
    state,
  });
}

export function googleDriveAuthorizationUrl(state: string, loginHint?: string) {
  const client = createGoogleOAuthClient();
  return client.generateAuthUrl({
    access_type: "offline",
    include_granted_scopes: true,
    prompt: "consent select_account",
    scope: driveScopes,
    state,
    ...(loginHint ? { login_hint: loginHint } : {}),
  });
}

export function hashOAuthState(state: string) {
  return createHash("sha256").update(state).digest("hex");
}

export function googleOAuthStateCookieName(state: string) {
  return `tcc_oauth_state_${hashOAuthState(state)}`;
}

export function verifyGoogleOAuthStateCookie(state: string, value: string | undefined) {
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) return false;
  const expected = Buffer.from(hashOAuthState(state), "hex");
  const provided = Buffer.from(value, "hex");
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export function createOAuthState() {
  return randomBytes(32).toString("base64url");
}

export function encryptRefreshToken(refreshToken: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), nonce);
  const encrypted = Buffer.concat([cipher.update(refreshToken, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("base64"), cipher.getAuthTag().toString("base64"), encrypted.toString("base64")].join(".");
}

function decryptRefreshToken(envelope: string) {
  const [version, nonceValue, tagValue, encryptedValue, extra] = envelope.split(".");
  if (version !== "v1" || !nonceValue || !tagValue || !encryptedValue || extra) {
    throw new GoogleDriveConfigurationError("The stored Google refresh token has an invalid format.");
  }
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(nonceValue, "base64"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export async function getGoogleDriveAccount(id: string) {
  const database = await getDatabase();
  return queryOne<GoogleDriveAccountRecord>(
    database,
    "SELECT * FROM google_drive_accounts WHERE id = ?",
    [id],
  );
}

export async function findGoogleDriveAccountByEmail(email: string) {
  const database = await getDatabase();
  return queryOne<GoogleDriveAccountRecord>(
    database,
    "SELECT * FROM google_drive_accounts WHERE email = ?",
    [email.toLowerCase()],
  );
}

export async function storeGoogleDriveAccount(email: string, refreshToken?: string) {
  const database = await getDatabase();
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > 254) {
    throw new GoogleDriveAccountError("Google did not return a usable account email.");
  }
  const existing = await findGoogleDriveAccountByEmail(normalizedEmail);
  const now = new Date().toISOString();
  if (!refreshToken && !existing?.refresh_token_encrypted) {
    throw new GoogleDriveAccountError(
      "Google did not provide a refresh token. Reconnect with consent to grant offline access.",
    );
  }
  const encrypted = refreshToken ? encryptRefreshToken(refreshToken) : existing?.refresh_token_encrypted ?? null;
  if (existing) {
    invalidateDriveClient(existing.id);
    await executeSql(
      database,
      `UPDATE google_drive_accounts
       SET refresh_token_encrypted = @token, status = 'connected',
         enabled = CASE WHEN status = 'disconnected' THEN 1 ELSE enabled END,
         updated_at = @now
       WHERE id = @id`,
      { token: encrypted, now, id: existing.id },
    );
    return existing.id;
  }

  const id = randomUUID();
  const maxPriority = await queryOne<{ priority: number }>(
    database,
    "SELECT COALESCE(MAX(priority), 0) AS priority FROM google_drive_accounts WHERE status != 'disconnected'",
  );
  await executeSql(
    database,
    `INSERT INTO google_drive_accounts (id, email, refresh_token_encrypted, status, priority, enabled, created_at, updated_at)
     VALUES (@id, @email, @token, 'connected', @priority, 1, @now, @now)`,
    {
      id,
      email: normalizedEmail,
      token: encrypted,
      priority: Number(maxPriority?.priority ?? 0) + 100,
      now,
    },
  );
  return id;
}

export async function consumeOAuthState(state: string) {
  const database = await getDatabase();
  const stateHash = hashOAuthState(state);
  return withTransaction(database, async (transaction) => {
    const record = await queryOne<{ expires_at: string }>(
      transaction,
      "SELECT expires_at FROM google_drive_oauth_states WHERE state_hash = ?",
      [stateHash],
    );
    await executeSql(
      transaction,
      "DELETE FROM google_drive_oauth_states WHERE state_hash = ?",
      [stateHash],
    );
    return !!record && record.expires_at > new Date().toISOString();
  });
}

export async function saveOAuthState(state: string) {
  const database = await getDatabase();
  const now = new Date();
  await executeSql(
    database,
    "DELETE FROM google_drive_oauth_states WHERE expires_at <= ?",
    [now.toISOString()],
  );
  await executeSql(
    database,
    `INSERT INTO google_drive_oauth_states (state_hash, created_at, expires_at)
     VALUES (?, ?, ?)`,
    [
      hashOAuthState(state),
      now.toISOString(),
      new Date(now.getTime() + oauthStateCookieLifetimeSeconds * 1000).toISOString(),
    ],
  );
}

export async function listGoogleDriveAccounts() {
  const database = await getDatabase();
  const rows = await queryAll<GoogleDriveAccountRecord & {
    file_count: number;
    managed_bytes: number;
    published_reference_count: number;
  }>(
    database,
    `SELECT accounts.*,
       (SELECT COUNT(*) FROM media_files AS files
         WHERE files.drive_account_id = accounts.id AND files.status = 'ready') AS file_count,
       (SELECT COALESCE(SUM(files.size_bytes + files.thumbnail_size_bytes), 0) FROM media_files AS files
         WHERE files.drive_account_id = accounts.id AND files.status = 'ready') AS managed_bytes,
       (SELECT COUNT(DISTINCT files.id) FROM media_files AS files
         JOIN catalog_file_references AS refs ON refs.file_id = files.id
         JOIN catalog_items AS content ON content.section = refs.section AND content.slug = refs.slug
         WHERE files.drive_account_id = accounts.id AND files.status = 'ready' AND content.status = 'published')
         AS published_reference_count
     FROM google_drive_accounts AS accounts
     ORDER BY accounts.priority ASC, accounts.created_at ASC`,
  );
  return rows.map((row) => ({
    ...row,
    file_count: Number(row.file_count ?? 0),
    managed_bytes: Number(row.managed_bytes ?? 0),
    published_reference_count: Number(row.published_reference_count ?? 0),
  }));
}

export async function updateGoogleDriveAccount(
  id: string,
  update: { priority?: number; enabled?: boolean; rootFolderName?: string },
) {
  const account = await getGoogleDriveAccount(id);
  if (!account) throw new GoogleDriveAccountError("Google Drive account not found.");
  const database = await getDatabase();
  if (update.rootFolderName !== undefined) {
    const rootFolderName = update.rootFolderName.replace(/[\u0000-\u001f\u007f]/g, "").trim();
    if (!rootFolderName || rootFolderName.length > 100) {
      throw new GoogleDriveAccountError("The root folder name must be between 1 and 100 characters.");
    }
    await withTransaction(database, async (transaction) => {
      await executeSql(
        transaction,
        `UPDATE google_drive_accounts
         SET root_folder_name = @name, root_folder_id = NULL, updated_at = @now WHERE id = @id`,
        { name: rootFolderName, now: new Date().toISOString(), id },
      );
      await executeSql(
        transaction,
        "DELETE FROM google_drive_folders WHERE account_id = ?",
        [id],
      );
    });
  }
  if (update.priority !== undefined || update.enabled !== undefined) {
    await executeSql(
      database,
      `UPDATE google_drive_accounts
       SET priority = COALESCE(@priority, priority),
           enabled = COALESCE(@enabled, enabled),
           updated_at = @now
       WHERE id = @id`,
      {
        id,
        priority: update.priority ?? null,
        enabled: update.enabled === undefined ? null : update.enabled ? 1 : 0,
        now: new Date().toISOString(),
      },
    );
  }
}

export async function markGoogleDriveAccountReconnectRequired(id: string) {
  invalidateDriveClient(id);
  const database = await getDatabase();
  await executeSql(
    database,
    "UPDATE google_drive_accounts SET status = 'reconnect_required', updated_at = ? WHERE id = ?",
    [new Date().toISOString(), id],
  );
}

export async function markGoogleDriveAccountDisconnected(id: string) {
  invalidateDriveClient(id);
  const database = await getDatabase();
  await executeSql(
    database,
    `UPDATE google_drive_accounts
     SET status = 'disconnected', enabled = 0, refresh_token_encrypted = NULL, updated_at = ?
     WHERE id = ?`,
    [new Date().toISOString(), id],
  );
}

function googleErrorDetails(error: unknown) {
  if (!error || typeof error !== "object") return { status: 0, message: "" };
  const source = error as {
    code?: number | string;
    message?: string;
    response?: { status?: number; data?: { error?: { status?: string; errors?: Array<{ reason?: string }> } } };
  };
  const status = Number(source.response?.status ?? source.code ?? 0);
  const reason = source.response?.data?.error?.errors?.[0]?.reason ?? "";
  return { status, reason, message: source.message ?? "" };
}

export function isGoogleReauthorizationError(error: unknown) {
  const details = googleErrorDetails(error);
  return details.status === 401 ||
    /invalid_grant|token has been expired or revoked/i.test(details.message) ||
    /UNAUTHENTICATED/.test(details.reason ?? "");
}

function isRetryableGoogleError(error: unknown) {
  const details = googleErrorDetails(error);
  return retryableStatusCodes.has(details.status) ||
    ["rateLimitExceeded", "userRateLimitExceeded", "backendError"].includes(details.reason ?? "");
}

async function retryGoogleRequest<T>(operation: () => Promise<T>) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= 2 || !isRetryableGoogleError(error)) throw error;
      const delay = 300 * (2 ** attempt) + Math.floor(Math.random() * 150);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

export async function googleDriveForAccount(id: string) {
  const account = await getGoogleDriveAccount(id);
  if (!account || account.status !== "connected" || !account.refresh_token_encrypted) {
    throw new GoogleDriveAccountError("Reconnect this Google Drive account before using it.");
  }
  const cache = driveClientCache();
  const cached = cache.get(id);
  if (cached?.refreshTokenEncrypted === account.refresh_token_encrypted) {
    return { account, client: cached.client };
  }
  const auth = createGoogleOAuthClient();
  const refreshToken = decryptRefreshToken(account.refresh_token_encrypted);
  auth.setCredentials({ refresh_token: refreshToken });
  auth.on("tokens", (tokens) => {
    if (tokens.refresh_token) {
      void getDatabase()
        .then((database) => executeSql(
          database,
          `UPDATE google_drive_accounts
           SET refresh_token_encrypted = ?, updated_at = ? WHERE id = ?`,
          [encryptRefreshToken(tokens.refresh_token!), new Date().toISOString(), id],
        ))
        .catch((error) => {
          console.error("Could not persist rotated Google Drive refresh token.", error);
        });
    }
  });
  try {
    await auth.getAccessToken();
  } catch (error) {
    if (isGoogleReauthorizationError(error)) await markGoogleDriveAccountReconnectRequired(id);
    throw error;
  }
  const client = google.drive({ version: "v3", auth });
  const latestToken = (await getGoogleDriveAccount(id))?.refresh_token_encrypted ?? account.refresh_token_encrypted;
  cache.set(id, { refreshTokenEncrypted: latestToken, client });
  return { account, client };
}

function bytes(value: string | number | null | undefined) {
  if (value === undefined || value === null || value === "") return null;
  const numeric = Number(value);
  return Number.isSafeInteger(numeric) && numeric >= 0 ? numeric : null;
}

export async function syncGoogleDriveQuota(accountId: string): Promise<QuotaSnapshot> {
  const { client } = await googleDriveForAccount(accountId);
  try {
    const result = await retryGoogleRequest(() => client.about.get({
      fields: "user(emailAddress),storageQuota(limit,usage,usageInDrive)",
    }));
    const quota = result.data.storageQuota;
    const snapshot: QuotaSnapshot = {
      usageBytes: bytes(quota?.usage),
      driveUsageBytes: bytes(quota?.usageInDrive),
      limitBytes: bytes(quota?.limit),
      syncedAt: new Date().toISOString(),
    };
    const database = await getDatabase();
    await executeSql(
      database,
      `UPDATE google_drive_accounts
       SET storage_usage_bytes = @usage, storage_drive_usage_bytes = @driveUsage,
           storage_limit_bytes = @limit, last_synced_at = @syncedAt, updated_at = @syncedAt
       WHERE id = @id`,
      {
        id: accountId,
        usage: snapshot.usageBytes,
        driveUsage: snapshot.driveUsageBytes,
        limit: snapshot.limitBytes,
        syncedAt: snapshot.syncedAt,
      },
    );
    return snapshot;
  } catch (error) {
    if (isGoogleReauthorizationError(error)) await markGoogleDriveAccountReconnectRequired(accountId);
    throw error;
  }
}

function escapeDriveQuery(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function findChildFolder(
  client: drive_v3.Drive,
  name: string,
  parentId: string,
) {
  const result = await retryGoogleRequest(() => client.files.list({
    q: `name = '${escapeDriveQuery(name)}' and mimeType = '${folderMimeType}' and '${escapeDriveQuery(parentId)}' in parents and trashed = false`,
    pageSize: 10,
    orderBy: "createdTime",
    fields: "files(id,name,mimeType)",
  }));
  return result.data.files?.find((file) => file.id)?.id ?? null;
}

async function findFolderByAppKey(client: drive_v3.Drive, key: string) {
  const result = await retryGoogleRequest(() => client.files.list({
    q: `appProperties has { key='tccFolderKey' and value='${escapeDriveQuery(key)}' } and trashed = false`,
    pageSize: 1,
    fields: "files(id,mimeType)",
  }));
  const folder = result.data.files?.find((file) => file.id && file.mimeType === folderMimeType);
  return folder?.id ?? null;
}

async function createFolder(
  client: drive_v3.Drive,
  name: string,
  parentId: string,
  key: string,
) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const existing = await findFolderByAppKey(client, key);
      if (existing) return existing;
      const result = await client.files.create({
        requestBody: {
          name,
          mimeType: folderMimeType,
          parents: [parentId],
          appProperties: { tccFolderKey: key },
        },
        fields: "id",
      });
      if (!result.data.id) throw new GoogleDriveAccountError("Google Drive did not return a folder ID.");
      return result.data.id;
    } catch (error) {
      if (attempt >= 2 || !isRetryableGoogleError(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * (2 ** attempt) + Math.floor(Math.random() * 150)));
    }
  }
}

async function ensureChildFolder(
  client: drive_v3.Drive,
  accountId: string,
  name: string,
  parentId: string,
  folderKey: string,
) {
  const database = await getDatabase();
  const cached = await queryOne<{ folder_id: string }>(
    database,
    "SELECT folder_id FROM google_drive_folders WHERE account_id = ? AND folder_key = ?",
    [accountId, folderKey],
  );
  if (cached) {
    try {
      const existing = await retryGoogleRequest(() => client.files.get({
        fileId: cached.folder_id,
        fields: "id,mimeType,trashed",
      }));
      if (existing.data.mimeType === folderMimeType && !existing.data.trashed) return cached.folder_id;
    } catch (error) {
      if (!isMissingDriveFile(error)) throw error;
    }
    await executeSql(
      database,
      "DELETE FROM google_drive_folders WHERE account_id = ? AND folder_key = ?",
      [accountId, folderKey],
    );
  }

  const folderId = await findChildFolder(client, name, parentId) ??
    await createFolder(client, name, parentId, folderKey);
  await executeSql(
    database,
    `INSERT INTO google_drive_folders (account_id, folder_key, folder_id, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(account_id, folder_key) DO UPDATE SET folder_id = excluded.folder_id, updated_at = excluded.updated_at`,
    [accountId, folderKey, folderId, new Date().toISOString()],
  );
  return folderId;
}

function isMissingDriveFile(error: unknown) {
  return googleErrorDetails(error).status === 404;
}

const categoryFolderNames: Record<string, string> = {
  campuses: "Campuses",
  articles: "Articles",
  notices: "Notices",
  opportunities: "Opportunities",
  "study-materials": "Study Materials",
  "past-questions": "Past Questions",
  "research-papers": "Research Papers",
  general: "General",
};

export async function ensureGoogleDriveFolder(
  accountId: string,
  category: string,
  mediaKind: "image" | "document" | "thumbnail",
) {
  const { account, client } = await googleDriveForAccount(accountId);
  let rootId = account.root_folder_id;
  if (rootId) {
    try {
      const root = await retryGoogleRequest(() => client.files.get({
        fileId: rootId!,
        fields: "id,mimeType,trashed",
      }));
      if (root.data.mimeType !== folderMimeType || root.data.trashed) rootId = null;
    } catch (error) {
      if (!isMissingDriveFile(error)) throw error;
      rootId = null;
    }
  }
  if (!rootId) {
    rootId = await findChildFolder(client, account.root_folder_name, "root") ??
      await createFolder(client, account.root_folder_name, "root", "root");
    const database = await getDatabase();
    await executeSql(
      database,
      "UPDATE google_drive_accounts SET root_folder_id = ?, updated_at = ? WHERE id = ?",
      [rootId, new Date().toISOString(), accountId],
    );
    await executeSql(
      database,
      "DELETE FROM google_drive_folders WHERE account_id = ?",
      [accountId],
    );
  }

  if (mediaKind === "thumbnail") {
    return ensureChildFolder(client, accountId, "Thumbnails", rootId, "thumbnails");
  }
  const branchName = mediaKind === "image" ? "Images" : "Documents";
  const branchKey = mediaKind === "image" ? "images" : "documents";
  const branchId = await ensureChildFolder(client, accountId, branchName, rootId, branchKey);
  const folderName = categoryFolderNames[category];
  if (!folderName) throw new GoogleDriveAccountError("Choose a supported Google Drive file category.");
  return ensureChildFolder(client, accountId, folderName, branchId, `${branchKey}/${category}`);
}

async function findUploadedFile(client: drive_v3.Drive, operationId: string) {
  const result = await retryGoogleRequest(() => client.files.list({
    q: `appProperties has { key='tccUploadId' and value='${escapeDriveQuery(operationId)}' } and trashed = false`,
    pageSize: 1,
    fields: "files(id,name,webViewLink,size)",
  }));
  const file = result.data.files?.find((entry) => entry.id);
  if (!file?.id) return null;
  return {
    id: file.id,
    webViewLink: file.webViewLink ?? null,
    sizeBytes: bytes(file.size) ?? 0,
  } satisfies UploadedDriveFile;
}

async function makePublicInDrive(client: drive_v3.Drive, fileId: string) {
  try {
    const existing = await retryGoogleRequest(() => client.permissions.list({
      fileId,
      fields: "permissions(id,type,role,deleted)",
    }));
    if (existing.data.permissions?.some((permission) =>
      permission.type === "anyone" && permission.role === "reader" && !permission.deleted,
    )) return true;
    await retryGoogleRequest(() => client.permissions.create({
      fileId,
      requestBody: { type: "anyone", role: "reader" },
      fields: "id",
    }));
    return true;
  } catch (error) {
    const details = googleErrorDetails(error);
    if (details.status === 403 || details.status === 400) {
      console.warn("Google Drive policy prevented an anyone-reader link; public website access will use the server proxy.");
      return false;
    }
    throw error;
  }
}

async function setDriveFileDownloadRestriction(client: drive_v3.Drive, fileId: string) {
  const updated = await retryGoogleRequest(() => client.files.update({
    fileId,
    requestBody: { copyRequiresWriterPermission: true },
    fields: "id,copyRequiresWriterPermission",
  }));
  if (updated.data.copyRequiresWriterPermission !== true) {
    throw new GoogleDriveAccountError("Google Drive did not confirm the no-download restriction.");
  }
}

export async function uploadGoogleDriveObject(input: {
  accountId: string;
  folderId: string;
  name: string;
  mimeType: string;
  body: Buffer;
  operationId: string;
  publicAccess: boolean;
  restrictDownloads?: boolean;
}): Promise<UploadedDriveFile> {
  const { client } = await googleDriveForAccount(input.accountId);
  for (let attempt = 0; ; attempt += 1) {
    try {
      const existing = await findUploadedFile(client, input.operationId);
      const file = existing ?? await retryGoogleRequest(async () => {
        const created = await client.files.create({
          requestBody: {
            name: input.name,
            mimeType: input.mimeType,
            parents: [input.folderId],
            appProperties: { tccUploadId: input.operationId },
          },
          media: { mimeType: input.mimeType, body: Readable.from(input.body) },
          uploadType: "resumable",
          fields: "id,name,webViewLink,size",
        });
        if (!created.data.id) throw new GoogleDriveAccountError("Google Drive did not return a file ID.");
        return {
          id: created.data.id,
          webViewLink: created.data.webViewLink ?? null,
          sizeBytes: bytes(created.data.size) ?? input.body.length,
        } satisfies UploadedDriveFile;
      });
      if (input.restrictDownloads) await setDriveFileDownloadRestriction(client, file.id);
      if (input.publicAccess) {
        const canOpenInDrive = await makePublicInDrive(client, file.id);
        if (!canOpenInDrive) file.webViewLink = null;
      }
      return file;
    } catch (error) {
      if (attempt >= 2 || !isRetryableGoogleError(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * (2 ** attempt) + Math.floor(Math.random() * 150)));
    }
  }
}

export async function restrictGoogleDriveFileDownloads(accountId: string, fileId: string) {
  const { client } = await googleDriveForAccount(accountId);
  try {
    await setDriveFileDownloadRestriction(client, fileId);
  } catch (error) {
    if (isGoogleReauthorizationError(error)) await markGoogleDriveAccountReconnectRequired(accountId);
    throw error;
  }
}

export async function deleteGoogleDriveObject(accountId: string, fileId: string | null) {
  if (!fileId) return;
  const { client } = await googleDriveForAccount(accountId);
  try {
    await retryGoogleRequest(() => client.files.delete({ fileId }));
  } catch (error) {
    if (!isMissingDriveFile(error)) throw error;
  }
}

export async function isGoogleDriveFileMissingOrTrashed(
  accountId: string,
  fileId: string,
): Promise<boolean> {
  const { client } = await googleDriveForAccount(accountId);
  try {
    const metadata = await retryGoogleRequest(() => client.files.get({
      fileId,
      fields: "id,trashed",
    }));
    return metadata.data.trashed === true;
  } catch (error) {
    if (isMissingDriveFile(error)) return true;
    if (isGoogleReauthorizationError(error)) await markGoogleDriveAccountReconnectRequired(accountId);
    throw error;
  }
}

export async function getGoogleDriveObject(
  accountId: string,
  fileId: string,
  range?: string,
) {
  const { client } = await googleDriveForAccount(accountId);
  try {
    const metadata = await retryGoogleRequest(() => client.files.get({
      fileId,
      fields: "id,trashed",
    }));
    if (metadata.data.trashed === true) {
      const missingError = new Error("The Google Drive file has been moved to Trash.") as Error & {
        response?: { status: number };
      };
      missingError.response = { status: 404 };
      throw missingError;
    }
    return await retryGoogleRequest(() => client.files.get(
      { fileId, alt: "media" },
      {
        responseType: "stream",
        ...(range ? { headers: { Range: range } } : {}),
      },
    ));
  } catch (error) {
    if (isGoogleReauthorizationError(error)) await markGoogleDriveAccountReconnectRequired(accountId);
    throw error;
  }
}

export async function revokeGoogleDriveToken(account: GoogleDriveAccountRecord) {
  if (!account.refresh_token_encrypted) return;
  const client = createGoogleOAuthClient();
  const token = decryptRefreshToken(account.refresh_token_encrypted);
  try {
    await client.revokeToken(token);
  } catch (error) {
    const details = googleErrorDetails(error);
    if (details.status && details.status !== 400 && details.status !== 401) throw error;
  }
}
