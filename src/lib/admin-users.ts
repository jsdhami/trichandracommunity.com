import { randomUUID } from "node:crypto";
import { executeSql, getDatabase, queryAll, queryOne, withTransaction } from "@/lib/database";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const legacyMigrationKey = "legacy_admin_editors_v1";

export type AdminRole = "owner" | "editor";
export const adminPermissions = ["content", "media", "submissions"] as const;
export type AdminPermission = (typeof adminPermissions)[number];
export type AdminProfileInput = {
  displayName: string;
  title: string;
  bio: string;
  avatarUrl: string;
};
export type AdminProfile = AdminProfileInput & {
  email: string;
  updatedAt: string;
};
export type AdminEditorAccount = {
  id: string;
  email: string;
  status: "active" | "disabled";
  permissions_json: string;
  created_by_email: string | null;
  created_at: string;
};

export function normalizeAdminEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

export function validateAdminProfile(value: unknown): AdminProfileInput | string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "Profile details are invalid.";
  const source = value as Record<string, unknown>;
  const fields: Array<[keyof AdminProfileInput, number]> = [
    ["displayName", 80],
    ["title", 100],
    ["bio", 500],
    ["avatarUrl", 2048],
  ];
  const profile: AdminProfileInput = { displayName: "", title: "", bio: "", avatarUrl: "" };
  for (const [field, maximum] of fields) {
    const raw = source[field];
    if (typeof raw !== "string" || raw.trim().length > maximum) return "Profile fields must be text within the allowed length.";
    profile[field] = raw.trim();
  }
  if (profile.avatarUrl) {
    try {
      const avatar = new URL(profile.avatarUrl);
      if (avatar.protocol !== "https:" || avatar.username || avatar.password) {
        return "Profile pictures must use a secure https URL.";
      }
      profile.avatarUrl = avatar.href;
    } catch {
      return "Enter a valid secure profile picture URL.";
    }
  }
  return profile;
}

export function validateAdminPermissions(value: unknown): AdminPermission[] | string {
  if (!Array.isArray(value) || value.length > adminPermissions.length ||
      value.some((permission) => !adminPermissions.includes(permission as AdminPermission))) {
    return "Choose valid workspace permissions.";
  }
  return adminPermissions.filter((permission) => value.includes(permission));
}

export function parseAdminPermissions(value: unknown): AdminPermission[] {
  let permissions = value;
  if (typeof value === "string") {
    try {
      permissions = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(permissions)) return [];
  return adminPermissions.filter((permission) => permissions.includes(permission));
}

async function saveProfile(email: string, profile: AdminProfileInput) {
  const database = await getDatabase();
  await executeSql(
    database,
    `INSERT INTO admin_profiles (email, display_name, title, bio, avatar_url, updated_at)
     VALUES (@email, @displayName, @title, @bio, @avatarUrl, @updatedAt)
     ON CONFLICT(email) DO UPDATE SET
       display_name = excluded.display_name,
       title = excluded.title,
       bio = excluded.bio,
       avatar_url = excluded.avatar_url,
       updated_at = excluded.updated_at`,
    {
      email,
      displayName: profile.displayName,
      title: profile.title,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      updatedAt: new Date().toISOString(),
    },
  );
}

export async function getAdminProfile(email: string): Promise<AdminProfile> {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) throw new Error("A valid admin email is required to load a profile.");
  const database = await getDatabase();
  const profile = await queryOne<{
    display_name: string;
    title: string;
    bio: string;
    avatar_url: string;
    updated_at: string;
  }>(
    database,
    `SELECT display_name, title, bio, avatar_url, updated_at
     FROM admin_profiles WHERE email = ? COLLATE NOCASE`,
    [normalizedEmail],
  );
  return {
    email: normalizedEmail,
    displayName: profile?.display_name ?? "",
    title: profile?.title ?? "",
    bio: profile?.bio ?? "",
    avatarUrl: profile?.avatar_url ?? "",
    updatedAt: profile?.updated_at ?? "",
  };
}

export async function updateAdminProfile(email: string, profile: AdminProfileInput): Promise<AdminProfile> {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) throw new Error("A valid admin email is required to update a profile.");
  await saveProfile(normalizedEmail, profile);
  return getAdminProfile(normalizedEmail);
}

export async function syncGoogleAdminProfile(email: string, displayName: unknown, avatarUrl: unknown) {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) return;
  const rawName = typeof displayName === "string" ? displayName.trim().slice(0, 80) : "";
  let safeAvatar = "";
  if (typeof avatarUrl === "string") {
    const profile = validateAdminProfile({ displayName: "", title: "", bio: "", avatarUrl });
    if (typeof profile !== "string") safeAvatar = profile.avatarUrl;
  }
  const database = await getDatabase();
  const now = new Date().toISOString();
  await executeSql(
    database,
    `INSERT OR IGNORE INTO admin_profiles (email, display_name, avatar_url, updated_at)
     VALUES (?, ?, ?, ?)`,
    [normalizedEmail, rawName, safeAvatar, now],
  );
  await executeSql(
    database,
    `UPDATE admin_profiles SET
       display_name = CASE WHEN display_name = '' THEN ? ELSE display_name END,
       avatar_url = CASE WHEN avatar_url = '' THEN ? ELSE avatar_url END,
       updated_at = ?
     WHERE email = ? COLLATE NOCASE`,
    [rawName, safeAvatar, now, normalizedEmail],
  );
}

function legacyAdminEmails() {
  return [...new Set(
    (process.env.ADMIN_GOOGLE_EMAILS ?? "")
      .split(",")
      .map((value) => normalizeAdminEmail(value))
      .filter((email): email is string => !!email),
  )];
}

export function getConfiguredOwnerEmail() {
  return normalizeAdminEmail(process.env.ADMIN_SUPERADMIN_EMAIL) ?? legacyAdminEmails()[0] ?? null;
}

async function migrateLegacyEditors() {
  const database = await getDatabase();
  const migrated = await queryOne(
    database,
    "SELECT value FROM app_metadata WHERE key = ?",
    [legacyMigrationKey],
  );
  if (migrated) return;

  const ownerEmail = getConfiguredOwnerEmail();
  const now = new Date().toISOString();
  await withTransaction(database, async (transaction) => {
    for (const email of legacyAdminEmails()) {
      if (email !== ownerEmail) {
        await executeSql(
          transaction,
          `INSERT OR IGNORE INTO admin_editor_accounts (id, email, status, created_by_email, created_at)
           VALUES (?, ?, 'active', ?, ?)`,
          [randomUUID(), email, ownerEmail, now],
        );
      }
    }
    await executeSql(
      transaction,
      "INSERT OR IGNORE INTO app_metadata (key, value) VALUES (?, 'done')",
      [legacyMigrationKey],
    );
  });
}

export async function getGoogleAdminRole(email: string): Promise<AdminRole | null> {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) return null;
  await migrateLegacyEditors();
  if (normalizedEmail === getConfiguredOwnerEmail()) return "owner";
  const database = await getDatabase();
  const editor = await queryOne(
    database,
    `SELECT 1 FROM admin_editor_accounts
     WHERE email = ? COLLATE NOCASE AND status = 'active'`,
    [normalizedEmail],
  );
  return editor ? "editor" : null;
}

export async function getGoogleAdminPermissions(email: string): Promise<AdminPermission[]> {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) return [];
  await migrateLegacyEditors();
  if (normalizedEmail === getConfiguredOwnerEmail()) return [...adminPermissions];
  const database = await getDatabase();
  const editor = await queryOne<{ permissions_json: string }>(
    database,
    `SELECT permissions_json FROM admin_editor_accounts
     WHERE email = ? COLLATE NOCASE AND status = 'active'`,
    [normalizedEmail],
  );
  return editor ? parseAdminPermissions(editor.permissions_json) : [];
}

export async function hasConfiguredGoogleAdmins() {
  await migrateLegacyEditors();
  if (getConfiguredOwnerEmail()) return true;
  const database = await getDatabase();
  const activeEditor = await queryOne(
    database,
    "SELECT 1 FROM admin_editor_accounts WHERE status = 'active' LIMIT 1",
  );
  return !!activeEditor;
}

export async function listAdminEditors(): Promise<AdminEditorAccount[]> {
  await migrateLegacyEditors();
  const ownerEmail = getConfiguredOwnerEmail();
  const database = await getDatabase();
  return queryAll<AdminEditorAccount>(
    database,
    `SELECT id, email, status, permissions_json, created_by_email, created_at
     FROM admin_editor_accounts
     WHERE (? IS NULL OR email <> ? COLLATE NOCASE)
     ORDER BY status, email COLLATE NOCASE`,
    [ownerEmail, ownerEmail],
  );
}

export class AdminEditorConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminEditorConflictError";
  }
}

export async function createAdminEditor(email: string, createdByEmail: string | null) {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) throw new AdminEditorConflictError("Enter a valid editor email address.");
  if (normalizedEmail === getConfiguredOwnerEmail()) {
    throw new AdminEditorConflictError("The owner account cannot be added as an editor.");
  }
  await migrateLegacyEditors();

  const database = await getDatabase();
  const existing = await queryOne<{ id: string; status: "active" | "disabled" }>(
    database,
    "SELECT id, status FROM admin_editor_accounts WHERE email = ? COLLATE NOCASE",
    [normalizedEmail],
  );
  if (existing?.status === "active") {
    throw new AdminEditorConflictError("This Google account already has editor access.");
  }

  const now = new Date().toISOString();
  const id = existing?.id ?? randomUUID();
  if (existing) {
    await executeSql(
      database,
      `UPDATE admin_editor_accounts
       SET status = 'active', created_by_email = ?, created_at = ?
       WHERE id = ?`,
      [createdByEmail, now, id],
    );
  } else {
    await executeSql(
      database,
      `INSERT INTO admin_editor_accounts (id, email, status, created_by_email, created_at)
       VALUES (?, ?, 'active', ?, ?)`,
      [id, normalizedEmail, createdByEmail, now],
    );
  }
  return (await queryOne<AdminEditorAccount>(
    database,
    `SELECT id, email, status, permissions_json, created_by_email, created_at
     FROM admin_editor_accounts WHERE id = ?`,
    [id],
  )) as AdminEditorAccount;
}

export async function updateAdminEditor(
  id: string,
  profile: AdminProfileInput,
  permissions: AdminPermission[],
): Promise<AdminEditorAccount | null> {
  const database = await getDatabase();
  const editor = await queryOne<{ email: string }>(
    database,
    "SELECT email FROM admin_editor_accounts WHERE id = ?",
    [id],
  );
  if (!editor) return null;
  await withTransaction(database, async (transaction) => {
    await executeSql(
      transaction,
      "UPDATE admin_editor_accounts SET permissions_json = ? WHERE id = ?",
      [JSON.stringify(permissions), id],
    );
    await executeSql(
      transaction,
      `INSERT INTO admin_profiles (email, display_name, title, bio, avatar_url, updated_at)
       VALUES (@email, @displayName, @title, @bio, @avatarUrl, @updatedAt)
       ON CONFLICT(email) DO UPDATE SET
         display_name = excluded.display_name,
         title = excluded.title,
         bio = excluded.bio,
         avatar_url = excluded.avatar_url,
         updated_at = excluded.updated_at`,
      {
        email: editor.email,
        displayName: profile.displayName,
        title: profile.title,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
        updatedAt: new Date().toISOString(),
      },
    );
  });
  return (await queryOne<AdminEditorAccount>(
    database,
    `SELECT id, email, status, permissions_json, created_by_email, created_at
     FROM admin_editor_accounts WHERE id = ?`,
    [id],
  )) ?? null;
}

export async function disableAdminEditor(id: string) {
  const database = await getDatabase();
  const result = await executeSql(
    database,
    `UPDATE admin_editor_accounts SET status = 'disabled'
     WHERE id = ? AND email <> COALESCE(?, '') COLLATE NOCASE AND status = 'active'`,
    [id, getConfiguredOwnerEmail()],
  );
  return result.rowsAffected > 0;
}
