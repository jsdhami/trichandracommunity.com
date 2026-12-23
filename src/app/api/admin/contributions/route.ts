import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin-api-auth";
import { getContributions, recordContributionReview } from "@/lib/contribution-store";

export const runtime = "nodejs";

export async function GET() {
  const authorization = await requireAdminPermission("submissions");
  if ("response" in authorization) return authorization.response;

  try {
    return NextResponse.json({ contributions: await getContributions() });
  } catch (error) {
    console.error("Could not read community contributions.", error);
    return NextResponse.json({ error: "We could not load contributions." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const authorization = await requireAdminPermission("submissions");
  if ("response" in authorization) return authorization.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "A contribution review is required." }, { status: 400 });
  }

  const { id, status } = body as { id?: unknown; status?: unknown };
  if (typeof id !== "string" || id.length > 80 || (status !== "accepted" && status !== "declined")) {
    return NextResponse.json({ error: "Provide a valid contribution id and review status." }, { status: 400 });
  }

  try {
    const result = await recordContributionReview(id, status);
    if (result === "not-found") return NextResponse.json({ error: "Contribution not found." }, { status: 404 });
    if (result === "already-reviewed") return NextResponse.json({ error: "This contribution has already been reviewed." }, { status: 409 });
    return NextResponse.json({ id, status });
  } catch (error) {
    console.error("Could not record contribution review.", error);
    return NextResponse.json({ error: "We could not save this review." }, { status: 500 });
  }
}
