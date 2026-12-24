import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  consumeOAuthState,
  createGoogleOAuthClient,
  GoogleDriveConfigurationError,
  GoogleDriveAccountError,
  googleDriveCallbackPath,
  googleOAuthStateCookieName,
  verifyGoogleOAuthStateCookie,
  storeGoogleDriveAccount,
  syncGoogleDriveQuota,
} from "@/lib/google-drive";

export const runtime = "nodejs";

function adminRedirect(request: Request, result: string, state?: string) {
  const url = new URL(request.url);
  url.pathname = "/admin";
  url.search = "";
  url.searchParams.set("drive", result);
  const response = NextResponse.redirect(url);
  if (state && /^[A-Za-z0-9_-]{43}$/.test(state)) {
    response.cookies.set(googleOAuthStateCookieName(state), "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: googleDriveCallbackPath,
      maxAge: 0,
    });
  }
  return response;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(state)) return adminRedirect(request, "invalid-state");
  const cookieStore = await cookies();
  if (!verifyGoogleOAuthStateCookie(state, cookieStore.get(googleOAuthStateCookieName(state))?.value) ||
      !(await consumeOAuthState(state))) {
    return adminRedirect(request, "invalid-state", state);
  }
  if (params.has("error")) return adminRedirect(request, "authorization-denied", state);
  if (!code || code.length > 4096) return adminRedirect(request, "authorization-failed", state);

  try {
    const oauth = createGoogleOAuthClient();
    const { tokens } = await oauth.getToken(code);
    oauth.setCredentials(tokens);
    const profile = await (await import("googleapis")).google.oauth2({ version: "v2", auth: oauth }).userinfo.get();
    const email = profile.data.email?.trim().toLowerCase();
    const refreshToken = tokens.refresh_token;
    if (!email || profile.data.verified_email === false) {
      throw new GoogleDriveAccountError(
        "Google did not provide a verified account email.",
      );
    }
    const accountId = await storeGoogleDriveAccount(email, refreshToken ?? undefined);
    try {
      await syncGoogleDriveQuota(accountId);
    } catch (error) {
      console.warn("Google Drive account connected, but its storage quota could not be refreshed.", error);
    }
    return adminRedirect(request, "connected", state);
  } catch (error) {
    if (error instanceof GoogleDriveConfigurationError) return adminRedirect(request, "setup-required", state);
    if (error instanceof GoogleDriveAccountError) return adminRedirect(request, "refresh-required", state);
    console.error("Google Drive OAuth callback failed.", error);
    return adminRedirect(request, "authorization-failed", state);
  }
}
