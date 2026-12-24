import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { adminCookieName, getAdminSession, isGoogleAdminLoginConfigured } from "@/lib/admin-auth";

export async function GET() {
  const identity = await getAdminSession();
  let googleLoginEnabled = false;
  let configurationError: string | undefined;
  try {
    googleLoginEnabled = await isGoogleAdminLoginConfigured();
  } catch (error) {
    console.error("Could not check Google administrator sign-in configuration.", error instanceof Error ? error.name : "Unknown error");
    configurationError = "Google sign-in status could not be checked. Contact the site owner.";
  }
  return NextResponse.json({
    configured: googleLoginEnabled,
    authenticated: !!identity,
    identity,
    googleLoginEnabled,
    configurationError,
  });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(adminCookieName);
  return NextResponse.json({ authenticated: false });
}
