import type { MetadataRoute } from "next";
import { catalog } from "@/lib/catalog";
import { getCatalogEntries } from "@/lib/catalog-store";

export const dynamic = "force-dynamic";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || "https://trichandracommunity.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/contact`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteUrl}/terms`, changeFrequency: "yearly", priority: 0.3 },
    ...Object.keys(catalog).map((section) => ({
      url: `${siteUrl}/${section}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];

  try {
    const entries = await getCatalogEntries();
    const dynamicRoutes: MetadataRoute.Sitemap = entries.map((entry) => {
      const updated = new Date(entry.updated);
      return {
        url: `${siteUrl}/${entry.section}/${entry.slug}`,
        ...(Number.isNaN(updated.getTime()) ? {} : { lastModified: updated }),
        changeFrequency: "weekly",
        priority: entry.section === "articles" || entry.section === "study-materials" ? 0.9 : 0.7,
      };
    });
    return [...staticRoutes, ...dynamicRoutes];
  } catch {
    return staticRoutes;
  }
}
