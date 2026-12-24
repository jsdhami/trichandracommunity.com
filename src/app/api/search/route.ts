import { NextResponse } from "next/server";
import { searchCatalog } from "@/lib/catalog-store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  const section = searchParams.get("section")?.trim();

  if (query.length > 100) {
    return NextResponse.json({ error: "Search query must be 100 characters or fewer." }, { status: 400 });
  }

  try {
    const results = (await searchCatalog(query, section || undefined))
      .map(({ slug, title, summary, category, section: sectionName }) => ({ slug, title, summary, category, section: sectionName }));
    return NextResponse.json({ results });
  } catch (error) {
    console.error("Could not search catalog content.", error);
    return NextResponse.json({ error: "Search is temporarily unavailable." }, { status: 500 });
  }
}
