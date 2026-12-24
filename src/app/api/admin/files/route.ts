import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin-api-auth";
import { getMediaStorageStats, listMediaFiles, mediaCategories } from "@/lib/media-store";
import { isGoogleDriveConfigured, listGoogleDriveAccounts } from "@/lib/google-drive";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const authorization = await requireAdminPermission("media");
  if ("response" in authorization) return authorization.response;
  const searchParams = new URL(request.url).searchParams;
  const query = searchParams.get("q")?.trim() ?? "";
  const category = searchParams.get("category")?.trim() ?? "";
  const accountId = searchParams.get("accountId")?.trim() ?? "";
  const typeValue = searchParams.get("type") ?? "all";
  const page = Number(searchParams.get("page") ?? 1);
  const pageSize = Number(searchParams.get("pageSize") ?? 30);
  if (query.length > 100) return NextResponse.json({ error: "Search text must be 100 characters or fewer." }, { status: 400 });
  if (category && !mediaCategories.includes(category as typeof mediaCategories[number])) {
    return NextResponse.json({ error: "Choose a valid file category." }, { status: 400 });
  }
  if (accountId && !/^[0-9a-f-]{36}$/i.test(accountId)) {
    return NextResponse.json({ error: "Choose a valid Google Drive account." }, { status: 400 });
  }
  if (!["all", "images", "pdfs"].includes(typeValue)) {
    return NextResponse.json({ error: "Choose a valid file type filter." }, { status: 400 });
  }
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    return NextResponse.json({ error: "Page must be positive and page size must be between 1 and 50." }, { status: 400 });
  }

  try {
    const result = await listMediaFiles({
      query,
      category,
      accountId,
      type: typeValue as "all" | "images" | "pdfs",
      page,
      pageSize,
    });
    const providerConfigured = isGoogleDriveConfigured();
    const allAccounts = await listGoogleDriveAccounts();
    return NextResponse.json({
      ...result,
      page,
      pageSize,
      totalPages: Math.ceil(result.total / pageSize),
      stats: await getMediaStorageStats(),
      configured: providerConfigured && allAccounts.some((account) =>
        account.enabled && account.status === "connected",
      ),
      providerConfigured,
      accounts: allAccounts.filter((account) => account.status !== "disconnected").map((account) => ({
        id: account.id,
        email: account.email,
        status: account.status,
        enabled: !!account.enabled,
      })),
    });
  } catch (error) {
    console.error("Could not load the media library.", error);
    return NextResponse.json({ error: "We could not load the media library." }, { status: 500 });
  }
}
