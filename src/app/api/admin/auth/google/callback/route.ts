import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  createGoogleAdminOAuthClient,
  googleAdminCallbackPath,
  googleOAuthStateCookieName,
  verifyGoogleOAuthStateCookie,
  consumeOAuthState,
  GoogleDriveConfigurationError,
} from "@/lib/google-drive";
import {
  adminCookieName,
  createAdminSession,
  isGoogleAdminEmailAllowed,
  isGoogleAdminLoginConfigured,
} from "@/lib/admin-auth";
import { syncGoogleAdminProfile } from "@/lib/admin-users";

export const runtime = "nodejs";
const statePattern = /^[A-Za-z0-9_-]{43}$/;

function adminRedirect(request: Request, result: string, state?: string) {
  const url = new URL("/admin", request.url);
  url.searchParams.set("login", result);
  const response = NextResponse.redirect(url);
  if (state && statePattern.test(state)) {
    response.cookies.set(googleOAuthStateCookieName(state), "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: googleAdminCallbackPath,
      maxAge: 0,
    });
  }
  return response;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  if (!statePattern.test(state)) return adminRedirect(request, "google-invalid-state");
  const cookieStore = await cookies();
  const stateCookie = cookieStore.get(googleOAuthStateCookieName(state))?.value;
  if (!verifyGoogleOAuthStateCookie(state, stateCookie) || !(await consumeOAuthState(state))) {
    return adminRedirect(request, "google-invalid-state", state);
  }
  if (params.has("error")) return adminRedirect(request, "google-denied", state);
  if (!code || code.length > 4096) return adminRedirect(request, "google-failed", state);
  if (!(await isGoogleAdminLoginConfigured())) return adminRedirect(request, "google-setup-required", state);

  try {
    const oauth = createGoogleAdminOAuthClient();
    const { tokens } = await oauth.getToken(code);
    if (!tokens.id_token) return adminRedirect(request, "google-failed", state);
    const ticket = await oauth.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const claims = ticket.getPayload();
    const email = claims?.email?.trim().toLowerCase();
    if (!email || claims?.email_verified !== true || !(await isGoogleAdminEmailAllowed(email))) {
      return adminRedirect(request, "google-not-authorized", state);
    }

    await syncGoogleAdminProfile(email, claims.name, claims.picture);
    const { token, maxAge } = await createAdminSession(email);
    const response = adminRedirect(request, "google-signed-in", state);
    response.cookies.set(adminCookieName, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge,
    });
    return response;
  } catch (error) {
    if (error instanceof GoogleDriveConfigurationError) {
      return adminRedirect(request, "google-setup-required", state);
    }
    console.error("Google administrator sign-in failed.", error instanceof Error ? error.name : "Unknown error");
    return adminRedirect(request, "google-failed", state);
  }
}
