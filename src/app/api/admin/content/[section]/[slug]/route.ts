import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { catalog } from "@/lib/catalog";
import { CatalogMediaError, deleteCatalogEntry, getCatalogEntries, updateCatalogEntry } from "@/lib/catalog-store";
import { requireAdminPermission } from "@/lib/admin-api-auth";
import { validateCatalogInput } from "@/lib/cms-validation";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ section: string; slug: string }> }) {
  const authorization = await requireAdminPermission("content");
  if ("response" in authorization) return authorization.response;
  const { section, slug } = await params;
  if (!catalog[section]) return NextResponse.json({ error: "Choose a valid content section." }, { status: 400 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const current = (await getCatalogEntries(section, true)).find((item) => item.slug === slug);
  if (!current) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });
  const merged = body && typeof body === "object" && !Array.isArray(body)
    ? { ...current, ...(body as Record<string, unknown>), section, slug }
    : body;
  const entry = validateCatalogInput(merged, current);
  if (typeof entry === "string") return NextResponse.json({ error: entry }, { status: 400 });
  try {
    if (!(await updateCatalogEntry(section, slug, entry))) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });
    revalidatePath(`/${section}`);
    revalidatePath(`/${section}/${slug}`);
    return NextResponse.json({ entry: { ...entry, updated: new Date().toISOString(), published: entry.status === "published" } });
  } catch (error) {
    if (error instanceof CatalogMediaError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("Could not update catalog content.", error);
    return NextResponse.json({ error: "We could not update catalog content." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ section: string; slug: string }> }) {
  const authorization = await requireAdminPermission("content");
  if ("response" in authorization) return authorization.response;
  const { section, slug } = await params;
  if (!catalog[section]) return NextResponse.json({ error: "Choose a valid content section." }, { status: 400 });
  try {
    if (!(await deleteCatalogEntry(section, slug))) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });
    revalidatePath(`/${section}`);
    revalidatePath(`/${section}/${slug}`);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Could not delete catalog content.", error);
    return NextResponse.json({ error: "We could not delete catalog content." }, { status: 500 });
  }
}
