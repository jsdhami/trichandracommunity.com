import { randomUUID } from "node:crypto";
import { getDatabase } from "@/lib/database";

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

function saveProfile(email: string, profile: AdminProfileInput) {
  getDatabase().prepare(`
    INSERT INTO admin_profiles (email, display_name, title, bio, avatar_url, updated_at)
    VALUES (@email, @displayName, @title, @bio, @avatarUrl, @updatedAt)
    ON CONFLICT(email) DO UPDATE SET
      display_name = excluded.display_name,
      title = excluded.title,
      bio = excluded.bio,
      avatar_url = excluded.avatar_url,
      updated_at = excluded.updated_at
  `).run({ email, ...profile, updatedAt: new Date().toISOString() });
}

export function getAdminProfile(email: string): AdminProfile {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) throw new Error("A valid admin email is required to load a profile.");
  const profile = getDatabase().prepare(`
    SELECT display_name, title, bio, avatar_url, updated_at
    FROM admin_profiles WHERE email = ? COLLATE NOCASE
  `).get(normalizedEmail) as {
    display_name: string;
    title: string;
    bio: string;
    avatar_url: string;
    updated_at: string;
  } | undefined;
  return {
    email: normalizedEmail,
    displayName: profile?.display_name ?? "",
    title: profile?.title ?? "",
    bio: profile?.bio ?? "",
    avatarUrl: profile?.avatar_url ?? "",
    updatedAt: profile?.updated_at ?? "",
  };
}

export function updateAdminProfile(email: string, profile: AdminProfileInput): AdminProfile {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) throw new Error("A valid admin email is required to update a profile.");
  saveProfile(normalizedEmail, profile);
  return getAdminProfile(normalizedEmail);
}

export function syncGoogleAdminProfile(email: string, displayName: unknown, avatarUrl: unknown) {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) return;
  const rawName = typeof displayName === "string" ? displayName.trim().slice(0, 80) : "";
  let safeAvatar = "";
  if (typeof avatarUrl === "string") {
    const profile = validateAdminProfile({ displayName: "", title: "", bio: "", avatarUrl });
    if (typeof profile !== "string") safeAvatar = profile.avatarUrl;
  }
  const database = getDatabase();
  const now = new Date().toISOString();
  database.prepare(`
    INSERT OR IGNORE INTO admin_profiles (email, display_name, avatar_url, updated_at)
    VALUES (?, ?, ?, ?)
  `).run(normalizedEmail, rawName, safeAvatar, now);
  database.prepare(`
    UPDATE admin_profiles SET
      display_name = CASE WHEN display_name = '' THEN ? ELSE display_name END,
      avatar_url = CASE WHEN avatar_url = '' THEN ? ELSE avatar_url END,
      updated_at = ?
    WHERE email = ? COLLATE NOCASE
  `).run(rawName, safeAvatar, now, normalizedEmail);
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

function migrateLegacyEditors() {
  const database = getDatabase();
  const migrated = database.prepare("SELECT value FROM app_metadata WHERE key = ?").get(legacyMigrationKey);
  if (migrated) return;

  const ownerEmail = getConfiguredOwnerEmail();
  const now = new Date().toISOString();
  const insert = database.prepare(`
    INSERT OR IGNORE INTO admin_editor_accounts (id, email, status, created_by_email, created_at)
    VALUES (?, ?, 'active', ?, ?)
  `);
  database.transaction(() => {
    for (const email of legacyAdminEmails()) {
      if (email !== ownerEmail) insert.run(randomUUID(), email, ownerEmail, now);
    }
    database.prepare("INSERT OR IGNORE INTO app_metadata (key, value) VALUES (?, 'done')").run(legacyMigrationKey);
  })();
}

export function getGoogleAdminRole(email: string): AdminRole | null {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) return null;
  migrateLegacyEditors();
  if (normalizedEmail === getConfiguredOwnerEmail()) return "owner";
  const editor = getDatabase().prepare(`
    SELECT 1 FROM admin_editor_accounts
    WHERE email = ? COLLATE NOCASE AND status = 'active'
  `).get(normalizedEmail);
  return editor ? "editor" : null;
}

export function getGoogleAdminPermissions(email: string): AdminPermission[] {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) return [];
  migrateLegacyEditors();
  if (normalizedEmail === getConfiguredOwnerEmail()) return [...adminPermissions];
  const editor = getDatabase().prepare(`
    SELECT permissions_json FROM admin_editor_accounts
    WHERE email = ? COLLATE NOCASE AND status = 'active'
  `).get(normalizedEmail) as { permissions_json: string } | undefined;
  return editor ? parseAdminPermissions(editor.permissions_json) : [];
}

export function hasConfiguredGoogleAdmins() {
  migrateLegacyEditors();
  if (getConfiguredOwnerEmail()) return true;
  const activeEditor = getDatabase().prepare(`
    SELECT 1 FROM admin_editor_accounts WHERE status = 'active' LIMIT 1
  `).get();
  return !!activeEditor;
}

export function listAdminEditors(): AdminEditorAccount[] {
  migrateLegacyEditors();
  const ownerEmail = getConfiguredOwnerEmail();
  return getDatabase().prepare(`
    SELECT id, email, status, permissions_json, created_by_email, created_at
    FROM admin_editor_accounts
    WHERE (? IS NULL OR email <> ? COLLATE NOCASE)
    ORDER BY status, email COLLATE NOCASE
  `).all(ownerEmail, ownerEmail) as AdminEditorAccount[];
}

export class AdminEditorConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminEditorConflictError";
  }
}

export function createAdminEditor(email: string, createdByEmail: string | null) {
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail) throw new AdminEditorConflictError("Enter a valid editor email address.");
  if (normalizedEmail === getConfiguredOwnerEmail()) {
    throw new AdminEditorConflictError("The owner account cannot be added as an editor.");
  }
  migrateLegacyEditors();

  const database = getDatabase();
  const existing = database.prepare(`
    SELECT id, status FROM admin_editor_accounts WHERE email = ? COLLATE NOCASE
  `).get(normalizedEmail) as { id: string; status: "active" | "disabled" } | undefined;
  if (existing?.status === "active") {
    throw new AdminEditorConflictError("This Google account already has editor access.");
  }

  const now = new Date().toISOString();
  const id = existing?.id ?? randomUUID();
  if (existing) {
    database.prepare(`
      UPDATE admin_editor_accounts
      SET status = 'active', created_by_email = ?, created_at = ?
      WHERE id = ?
    `).run(createdByEmail, now, id);
  } else {
    database.prepare(`
      INSERT INTO admin_editor_accounts (id, email, status, created_by_email, created_at)
      VALUES (?, ?, 'active', ?, ?)
    `).run(id, normalizedEmail, createdByEmail, now);
  }
  return database.prepare(`
    SELECT id, email, status, permissions_json, created_by_email, created_at
    FROM admin_editor_accounts WHERE id = ?
  `).get(id) as AdminEditorAccount;
}

export function updateAdminEditor(
  id: string,
  profile: AdminProfileInput,
  permissions: AdminPermission[],
): AdminEditorAccount | null {
  const database = getDatabase();
  const editor = database.prepare("SELECT email FROM admin_editor_accounts WHERE id = ?").get(id) as { email: string } | undefined;
  if (!editor) return null;
  const transaction = database.transaction(() => {
    database.prepare(`
      UPDATE admin_editor_accounts SET permissions_json = ? WHERE id = ?
    `).run(JSON.stringify(permissions), id);
    database.prepare(`
      INSERT INTO admin_profiles (email, display_name, title, bio, avatar_url, updated_at)
      VALUES (@email, @displayName, @title, @bio, @avatarUrl, @updatedAt)
      ON CONFLICT(email) DO UPDATE SET
        display_name = excluded.display_name,
        title = excluded.title,
        bio = excluded.bio,
        avatar_url = excluded.avatar_url,
        updated_at = excluded.updated_at
    `).run({ email: editor.email, ...profile, updatedAt: new Date().toISOString() });
  });
  transaction();
  return database.prepare(`
    SELECT id, email, status, permissions_json, created_by_email, created_at
    FROM admin_editor_accounts WHERE id = ?
  `).get(id) as AdminEditorAccount;
}

export function disableAdminEditor(id: string) {
  return getDatabase().prepare(`
    UPDATE admin_editor_accounts SET status = 'disabled'
    WHERE id = ? AND email <> COALESCE(?, '') COLLATE NOCASE AND status = 'active'
  `).run(id, getConfiguredOwnerEmail()).changes > 0;
}
