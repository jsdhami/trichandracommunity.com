import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/admin-api-auth";
import {
  createOAuthState,
  GoogleDriveConfigurationError,
  googleDriveCallbackPath,
  googleOAuthStateCookieName,
  oauthStateCookieLifetimeSeconds,
  googleDriveAuthorizationUrl,
  hashOAuthState,
  saveOAuthState,
} from "@/lib/google-drive";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;
  let loginHint: string | undefined;
  try {
    const body = await request.json() as { email?: unknown };
    if (body.email !== undefined && typeof body.email !== "string") {
      return NextResponse.json({ error: "The Google account email is invalid." }, { status: 400 });
    }
    if (typeof body.email === "string" && body.email.trim()) {
      loginHint = body.email.trim().toLowerCase();
      if (loginHint.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginHint)) {
        return NextResponse.json({ error: "The Google account email is invalid." }, { status: 400 });
      }
    }
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  try {
    const state = createOAuthState();
    const authorizationUrl = googleDriveAuthorizationUrl(state, loginHint);
    await saveOAuthState(state);
    const response = NextResponse.json({ authorizationUrl });
    response.cookies.set(googleOAuthStateCookieName(state), hashOAuthState(state), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: googleDriveCallbackPath,
      maxAge: oauthStateCookieLifetimeSeconds,
    });
    return response;
  } catch (error) {
    if (error instanceof GoogleDriveConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("Could not start Google Drive authorization.", error);
    return NextResponse.json({ error: "Google Drive authorization could not be started." }, { status: 500 });
  }
}
