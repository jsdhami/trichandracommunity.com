import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { catalog } from "@/lib/catalog";
import { CatalogMediaError, createCatalogEntry, getCatalogPage } from "@/lib/catalog-store";
import { requireAdminPermission } from "@/lib/admin-api-auth";
import { contentStatuses } from "@/lib/content-model";
import { validateCatalogInput } from "@/lib/cms-validation";

export const runtime = "nodejs";

function isConflict(error: unknown) {
  return !!error && typeof error === "object" && "code" in error &&
    typeof error.code === "string" && error.code.startsWith("SQLITE_CONSTRAINT");
}

export async function GET(request: Request) {
  const authorization = await requireAdminPermission("content");
  if ("response" in authorization) return authorization.response;
  const searchParams = new URL(request.url).searchParams;
  const section = searchParams.get("section") ?? undefined;
  if (section && !catalog[section]) return NextResponse.json({ error: "Choose a valid content section." }, { status: 400 });
  const status = searchParams.get("status") ?? "all";
  if (status !== "all" && !contentStatuses.includes(status as typeof contentStatuses[number])) {
    return NextResponse.json({ error: "Choose a valid publishing status." }, { status: 400 });
  }
  const query = searchParams.get("q")?.trim() ?? "";
  const category = searchParams.get("category")?.trim() ?? "";
  if (query.length > 100 || category.length > 100) {
    return NextResponse.json({ error: "Search and category filters must be 100 characters or fewer." }, { status: 400 });
  }
  const page = Number(searchParams.get("page") ?? 1);
  const pageSize = Number(searchParams.get("pageSize") ?? 50);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    return NextResponse.json({ error: "Page must be positive and page size must be between 1 and 50." }, { status: 400 });
  }
  try {
    const result = getCatalogPage({
      section,
      status: status as typeof contentStatuses[number] | "all",
      query,
      category,
      page,
      pageSize,
    }, true);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Could not load catalog content.", error);
    return NextResponse.json({ error: "We could not load catalog content." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authorization = await requireAdminPermission("content");
  if ("response" in authorization) return authorization.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const entry = validateCatalogInput(body);
  if (typeof entry === "string") return NextResponse.json({ error: entry }, { status: 400 });
  try {
    createCatalogEntry(entry);
    revalidatePath(`/${entry.section}`);
    revalidatePath(`/${entry.section}/${entry.slug}`);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    if (isConflict(error)) return NextResponse.json({ error: "That slug already exists in this section." }, { status: 409 });
    if (error instanceof CatalogMediaError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("Could not create catalog content.", error);
    return NextResponse.json({ error: "We could not save catalog content." }, { status: 500 });
  }
}
