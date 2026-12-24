import { createClient, type Client, type InArgs, type Transaction } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";

export type SqlExecutor = Pick<Client, "execute">;
export type DatabaseClient = Client;
export type DatabaseTransaction = Transaction;

type DatabaseGlobal = typeof globalThis & {
  triChandraDatabasePromise?: Promise<Client>;
};
const databaseGlobal = globalThis as DatabaseGlobal;

export async function queryAll<T>(
  executor: SqlExecutor,
  sql: string,
  args: InArgs = [],
): Promise<T[]> {
  const result = await executor.execute({ sql, args });
  return result.rows as unknown as T[];
}

export async function queryOne<T>(
  executor: SqlExecutor,
  sql: string,
  args: InArgs = [],
): Promise<T | undefined> {
  const result = await executor.execute({ sql, args });
  return (result.rows[0] as unknown as T | undefined) ?? undefined;
}

export async function executeSql(
  executor: SqlExecutor,
  sql: string,
  args: InArgs = [],
) {
  return executor.execute({ sql, args });
}

export async function withTransaction<T>(
  client: Client,
  operation: (transaction: Transaction) => Promise<T>,
): Promise<T> {
  const transaction = await client.transaction("write");
  try {
    const result = await operation(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {
      // Transaction may already be closed or rolled back by the server.
    }
    throw error;
  } finally {
    transaction.close();
  }
}

export function isConstraintError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; cause?: unknown };
  if (typeof candidate.code === "string" && candidate.code.startsWith("SQLITE_CONSTRAINT")) {
    return true;
  }
  if (candidate.cause && typeof candidate.cause === "object") {
    const causeCode = (candidate.cause as { code?: unknown }).code;
    if (typeof causeCode === "string" && causeCode.startsWith("SQLITE_CONSTRAINT")) {
      return true;
    }
  }
  return false;
}

async function initializeDatabase(): Promise<Client> {
  const tursoUrl = process.env.TC_TURSO_DATABASE_URL?.trim();
  const tursoAuthToken = process.env.TC_TURSO_AUTH_TOKEN?.trim();

  let client: Client;
  let isLocalFile = false;

  if (tursoUrl) {
    client = createClient({
      url: tursoUrl,
      ...(tursoAuthToken ? { authToken: tursoAuthToken } : {}),
    });
  } else {
    if (process.env.VERCEL) {
      throw new Error("TC_TURSO_DATABASE_URL must be configured when deploying on Vercel.");
    }
    const configuredPath = process.env.TC_TURSO_DATABASE_PATH?.trim() || undefined;
    if (configuredPath && !isAbsolute(configuredPath)) {
      throw new Error("TC_TURSO_DATABASE_PATH must be an absolute path when configured.");
    }
    const databasePath = configuredPath ?? join(process.cwd(), ".local-data", "trichandra.sqlite");
    mkdirSync(configuredPath ? dirname(databasePath) : join(process.cwd(), ".local-data"), { recursive: true });
    client = createClient({ url: pathToFileURL(databasePath).href });
    isLocalFile = true;
  }

  if (isLocalFile) {
    await client.execute("PRAGMA journal_mode = WAL");
  }
  await client.execute("PRAGMA foreign_keys = ON");

  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS contributions (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
      email TEXT NOT NULL CHECK (length(email) <= 254),
      type TEXT NOT NULL,
      title TEXT NOT NULL CHECK (length(title) BETWEEN 4 AND 120),
      details TEXT NOT NULL CHECK (length(details) BETWEEN 20 AND 3000),
      status TEXT NOT NULL DEFAULT 'pending-review'
        CHECK (status IN ('pending-review', 'accepted', 'declined')),
      submitted_at TEXT NOT NULL,
      reviewed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS contributions_status_submitted_at
      ON contributions(status, submitted_at DESC);
    CREATE TABLE IF NOT EXISTS catalog_items (
      section TEXT NOT NULL,
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      category TEXT NOT NULL,
      detail TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
      status TEXT NOT NULL DEFAULT 'published'
        CHECK (status IN ('draft', 'published', 'scheduled', 'archived')),
      body_json TEXT NOT NULL DEFAULT '',
      body_text TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      published_at TEXT,
      scheduled_at TEXT,
      featured_image_json TEXT NOT NULL DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      references_json TEXT NOT NULL DEFAULT '[]',
      seo_title TEXT NOT NULL DEFAULT '',
      seo_description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (section, slug)
    );
    CREATE INDEX IF NOT EXISTS catalog_items_section_title
      ON catalog_items(section, title);
    CREATE INDEX IF NOT EXISTS catalog_items_section_category
      ON catalog_items(section, category COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS app_metadata (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_editor_accounts (
      id TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
      permissions_json TEXT NOT NULL DEFAULT '["content","media","submissions"]',
      created_by_email TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_editor_accounts_status_email
      ON admin_editor_accounts(status, email COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS admin_profiles (
      email TEXT PRIMARY KEY COLLATE NOCASE,
      display_name TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS google_drive_accounts (
      id TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL UNIQUE,
      refresh_token_encrypted TEXT,
      status TEXT NOT NULL DEFAULT 'connected'
        CHECK (status IN ('connected', 'reconnect_required', 'disconnected')),
      priority INTEGER NOT NULL DEFAULT 100,
      enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
      root_folder_name TEXT NOT NULL DEFAULT 'Tri-Chandra Community',
      root_folder_id TEXT,
      storage_usage_bytes INTEGER,
      storage_drive_usage_bytes INTEGER,
      storage_limit_bytes INTEGER,
      last_synced_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS google_drive_accounts_enabled_priority
      ON google_drive_accounts(enabled, status, priority, created_at);
    CREATE TABLE IF NOT EXISTS google_drive_oauth_states (
      state_hash TEXT PRIMARY KEY NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS google_drive_folders (
      account_id TEXT NOT NULL REFERENCES google_drive_accounts(id) ON DELETE CASCADE,
      folder_key TEXT NOT NULL,
      folder_id TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (account_id, folder_key)
    );
    CREATE TABLE IF NOT EXISTS media_files (
      id TEXT PRIMARY KEY NOT NULL,
      original_name TEXT NOT NULL,
      object_key TEXT NOT NULL UNIQUE,
      thumbnail_key TEXT,
      public_url TEXT,
      thumbnail_url TEXT,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
      thumbnail_size_bytes INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL,
      access_level TEXT NOT NULL CHECK (access_level IN ('public', 'private')),
      download_restricted INTEGER NOT NULL DEFAULT 0 CHECK (download_restricted IN (0, 1)),
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      alt_text TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      sha256 TEXT NOT NULL,
      image_width INTEGER,
      image_height INTEGER,
      page_count INTEGER,
      uploaded_by TEXT NOT NULL DEFAULT 'admin',
      uploaded_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'deleting'))
    );
    CREATE INDEX IF NOT EXISTS media_files_category_uploaded
      ON media_files(category, uploaded_at DESC);
    CREATE INDEX IF NOT EXISTS media_files_mime_uploaded
      ON media_files(mime_type, uploaded_at DESC);
    CREATE INDEX IF NOT EXISTS media_files_sha256
      ON media_files(sha256);
    CREATE TABLE IF NOT EXISTS catalog_file_references (
      file_id TEXT NOT NULL REFERENCES media_files(id) ON DELETE RESTRICT,
      section TEXT NOT NULL,
      slug TEXT NOT NULL,
      reference_type TEXT NOT NULL CHECK (reference_type IN ('featured', 'attachment', 'inline')),
      position INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (section, slug, reference_type, position, file_id),
      FOREIGN KEY (section, slug) REFERENCES catalog_items(section, slug) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS catalog_file_references_file
      ON catalog_file_references(file_id);
    CREATE TABLE IF NOT EXISTS media_file_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_id TEXT NOT NULL,
      action TEXT NOT NULL CHECK (action IN ('upload', 'download', 'delete', 'replace')),
      occurred_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS media_file_events_action_time
      ON media_file_events(action, occurred_at DESC);
    CREATE TABLE IF NOT EXISTS media_upload_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempted_at TEXT NOT NULL
    );
  `);

  const editorColumns = new Set(
    (await queryAll<{ name: string }>(client, "PRAGMA table_info(admin_editor_accounts)")).map((column) => column.name),
  );
  if (!editorColumns.has("permissions_json")) {
    await client.execute(
      `ALTER TABLE admin_editor_accounts ADD COLUMN permissions_json TEXT NOT NULL DEFAULT '["content","media","submissions"]'`,
    );
  }

  const columns = new Set(
    (await queryAll<{ name: string }>(client, "PRAGMA table_info(catalog_items)")).map((column) => column.name),
  );
  const mediaColumns = new Set(
    (await queryAll<{ name: string }>(client, "PRAGMA table_info(media_files)")).map((column) => column.name),
  );
  const mediaAdditions: Array<[string, string]> = [
    ["provider", "TEXT NOT NULL DEFAULT 'cloudflare-r2'"],
    ["drive_account_id", "TEXT REFERENCES google_drive_accounts(id) ON DELETE RESTRICT"],
    ["drive_file_id", "TEXT"],
    ["drive_folder_id", "TEXT"],
    ["drive_web_view_link", "TEXT"],
    ["download_restricted", "INTEGER NOT NULL DEFAULT 0"],
    ["title", "TEXT NOT NULL DEFAULT ''"],
    ["description", "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [name, definition] of mediaAdditions) {
    if (!mediaColumns.has(name)) {
      await client.execute(`ALTER TABLE media_files ADD COLUMN ${name} ${definition}`);
    }
  }
  if (!mediaColumns.has("thumbnail_size_bytes")) {
    await client.execute("ALTER TABLE media_files ADD COLUMN thumbnail_size_bytes INTEGER NOT NULL DEFAULT 0");
  }
  const additions: Array<[string, string]> = [
    ["status", "TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'scheduled', 'archived'))"],
    ["body_json", "TEXT NOT NULL DEFAULT ''"],
    ["body_text", "TEXT NOT NULL DEFAULT ''"],
    ["author", "TEXT NOT NULL DEFAULT ''"],
    ["tags_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["published_at", "TEXT"],
    ["scheduled_at", "TEXT"],
    ["featured_image_json", "TEXT NOT NULL DEFAULT ''"],
    ["attachments_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["metadata_json", "TEXT NOT NULL DEFAULT '{}'"],
    ["references_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["seo_title", "TEXT NOT NULL DEFAULT ''"],
    ["seo_description", "TEXT NOT NULL DEFAULT ''"],
    ["created_at", "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [name, definition] of additions) {
    if (!columns.has(name)) {
      await client.execute(`ALTER TABLE catalog_items ADD COLUMN ${name} ${definition}`);
    }
  }

  await client.executeMultiple(`
    CREATE INDEX IF NOT EXISTS catalog_items_section_status_published
      ON catalog_items(section, status, published_at DESC);
    CREATE INDEX IF NOT EXISTS media_files_provider_account
      ON media_files(provider, drive_account_id, uploaded_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS media_files_drive_location
      ON media_files(drive_account_id, drive_file_id)
      WHERE drive_account_id IS NOT NULL AND drive_file_id IS NOT NULL;
    DELETE FROM google_drive_oauth_states WHERE expires_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
    UPDATE catalog_items
    SET status = CASE WHEN published = 1 THEN 'published' ELSE 'draft' END
    WHERE status IS NULL OR status = '' OR (status = 'published' AND published = 0);
    UPDATE catalog_items
    SET published_at = updated_at
    WHERE status = 'published' AND (published_at IS NULL OR published_at = '' OR published_at = 'Updated recently');
    UPDATE catalog_items
    SET published_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE status = 'published' AND published_at = 'Updated recently';
    UPDATE catalog_items
    SET created_at = CASE
      WHEN updated_at = 'Updated recently' THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      ELSE updated_at
    END
    WHERE created_at IS NULL OR created_at = '' OR created_at = 'Updated recently';
    CREATE VIRTUAL TABLE IF NOT EXISTS catalog_items_fts USING fts5(
      section UNINDEXED, slug UNINDEXED, title, summary, category, detail, body_text, tags_text, author
    );
    CREATE TRIGGER IF NOT EXISTS catalog_items_fts_insert AFTER INSERT ON catalog_items BEGIN
      INSERT INTO catalog_items_fts(rowid, section, slug, title, summary, category, detail, body_text, tags_text, author)
      VALUES (new.rowid, new.section, new.slug, new.title, new.summary, new.category, new.detail, new.body_text, new.tags_json, new.author);
    END;
    CREATE TRIGGER IF NOT EXISTS catalog_items_fts_update AFTER UPDATE ON catalog_items BEGIN
      DELETE FROM catalog_items_fts WHERE rowid = old.rowid;
      INSERT INTO catalog_items_fts(rowid, section, slug, title, summary, category, detail, body_text, tags_text, author)
      VALUES (new.rowid, new.section, new.slug, new.title, new.summary, new.category, new.detail, new.body_text, new.tags_json, new.author);
    END;
    CREATE TRIGGER IF NOT EXISTS catalog_items_fts_delete AFTER DELETE ON catalog_items BEGIN
      DELETE FROM catalog_items_fts WHERE rowid = old.rowid;
    END;
    INSERT INTO catalog_items_fts(rowid, section, slug, title, summary, category, detail, body_text, tags_text, author)
    SELECT item.rowid, item.section, item.slug, item.title, item.summary, item.category, item.detail, item.body_text, item.tags_json, item.author
    FROM catalog_items AS item
    WHERE NOT EXISTS (SELECT 1 FROM catalog_items_fts AS search WHERE search.rowid = item.rowid);
  `);

  return client;
}

export async function getDatabase(): Promise<Client> {
  if (!databaseGlobal.triChandraDatabasePromise) {
    databaseGlobal.triChandraDatabasePromise = initializeDatabase().catch((error) => {
      databaseGlobal.triChandraDatabasePromise = undefined;
      throw error;
    });
  }
  return databaseGlobal.triChandraDatabasePromise;
}
