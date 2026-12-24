import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import {
  getAdminProfile,
  getGoogleAdminPermissions,
  getGoogleAdminRole,
  hasConfiguredGoogleAdmins,
  normalizeAdminEmail,
  type AdminPermission,
  type AdminProfile,
  type AdminRole,
} from "@/lib/admin-users";

export const adminCookieName = "tcc_admin_session";
const sessionDurationSeconds = 8 * 60 * 60;
const googleAdminCallbackPath = "/api/admin/auth/google/callback";

function sessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : undefined;
}

export type AdminIdentity = {
  email: string;
  provider: "google";
  role: AdminRole;
  permissions: AdminPermission[];
  profile: AdminProfile;
};
type SessionIdentity = Pick<AdminIdentity, "email" | "provider">;

export async function isGoogleAdminEmailAllowed(email: string) {
  return (await getGoogleAdminRole(email)) !== null;
}

export async function isGoogleAdminLoginConfigured() {
  if (!sessionSecret() || !process.env.GOOGLE_CLIENT_ID?.trim() ||
      !process.env.GOOGLE_CLIENT_SECRET?.trim() || !(await hasConfiguredGoogleAdmins())) {
    return false;
  }
  const redirectUri = process.env.GOOGLE_ADMIN_REDIRECT_URI?.trim();
  if (!redirectUri) return false;
  try {
    const redirect = new URL(redirectUri);
    return (redirect.protocol === "https:" ||
      (redirect.protocol === "http:" && ["localhost", "127.0.0.1"].includes(redirect.hostname))) &&
      redirect.pathname === googleAdminCallbackPath && !redirect.username && !redirect.password &&
      !redirect.search && !redirect.hash;
  } catch {
    return false;
  }
}

export async function createAdminSession(email: string) {
  const secret = sessionSecret();
  if (!secret) throw new Error("ADMIN_SESSION_SECRET must contain at least 32 characters.");
  const expiresAt = Math.floor(Date.now() / 1000) + sessionDurationSeconds;
  const normalizedEmail = normalizeAdminEmail(email);
  if (!normalizedEmail || !(await isGoogleAdminEmailAllowed(normalizedEmail))) {
    throw new Error("This Google account is not authorized to administer the site.");
  }
  const payload = Buffer.from(JSON.stringify({ expiresAt, email: normalizedEmail, provider: "google" })).toString("base64url");
  const signature = createHmac("sha256", secret).update(`v2.${payload}`).digest("base64url");
  return { token: `v2.${payload}.${signature}`, maxAge: sessionDurationSeconds };
}

function verifySignature(secret: string, value: string, signature: string) {
  const expected = createHmac("sha256", secret).update(value).digest();
  let provided: Buffer;
  try {
    provided = Buffer.from(signature, "base64url");
  } catch {
    return false;
  }
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

function verifyAdminSession(token: string | undefined): SessionIdentity | null {
  const secret = sessionSecret();
  if (!secret || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v2" || !/^[A-Za-z0-9_-]+$/.test(parts[1]) ||
      !verifySignature(secret, `v2.${parts[1]}`, parts[2])) return null;
  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      expiresAt?: unknown;
      email?: unknown;
      provider?: unknown;
    };
    if (typeof claims.expiresAt !== "number" || !Number.isSafeInteger(claims.expiresAt) ||
        claims.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    if (claims.provider === "google" && typeof claims.email === "string" &&
        normalizeAdminEmail(claims.email) === claims.email) {
      return { email: claims.email, provider: "google" };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getAdminSession() {
  const cookieStore = await cookies();
  const identity = verifyAdminSession(cookieStore.get(adminCookieName)?.value);
  if (!identity) return null;
  const role = await getGoogleAdminRole(identity.email);
  if (!role) return null;
  return {
    ...identity,
    role,
    permissions: await getGoogleAdminPermissions(identity.email),
    profile: await getAdminProfile(identity.email),
  };
}

export async function hasAdminSession() {
  return !!(await getAdminSession());
}

export async function hasOwnerSession() {
  return (await getAdminSession())?.role === "owner";
}
