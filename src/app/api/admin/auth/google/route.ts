import { NextResponse } from "next/server";
import {
  googleAdminCallbackPath,
  googleAdminAuthorizationUrl,
  googleOAuthStateCookieName,
  oauthStateCookieLifetimeSeconds,
  createOAuthState,
  hashOAuthState,
  saveOAuthState,
} from "@/lib/google-drive";
import { isGoogleAdminLoginConfigured } from "@/lib/admin-auth";

export const runtime = "nodejs";

function adminRedirect(request: Request, result: string) {
  const url = new URL("/admin", request.url);
  url.searchParams.set("login", result);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  try {
    if (!(await isGoogleAdminLoginConfigured())) return adminRedirect(request, "google-setup-required");
    const state = createOAuthState();
    const authorizationUrl = googleAdminAuthorizationUrl(state);
    await saveOAuthState(state);
    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set(googleOAuthStateCookieName(state), hashOAuthState(state), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: googleAdminCallbackPath,
      maxAge: oauthStateCookieLifetimeSeconds,
    });
    return response;
  } catch (error) {
    console.error("Could not start Google administrator sign-in.", error instanceof Error ? error.name : "Unknown error");
    return adminRedirect(request, "google-setup-required");
  }
}
