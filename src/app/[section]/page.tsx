import { notFound } from "next/navigation";
import Link from "next/link";
import { catalog } from "@/lib/catalog";
import { getCatalogPage } from "@/lib/catalog-store";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

const sectionFilters: Record<string, { name: string; label: string }[]> = {
  "study-materials": [
    { name: "faculty", label: "Faculty" },
    { name: "programme", label: "Programme" },
    { name: "semester", label: "Semester / year" },
    { name: "subject", label: "Subject" },
    { name: "subjectCode", label: "Subject code" },
    { name: "resourceType", label: "Resource type" },
  ],
  "past-questions": [
    { name: "faculty", label: "Faculty" },
    { name: "programme", label: "Programme" },
    { name: "academicYear", label: "Academic year" },
    { name: "semester", label: "Semester" },
    { name: "subject", label: "Subject" },
    { name: "subjectCode", label: "Subject code" },
    { name: "examinationType", label: "Examination type" },
  ],
  notices: [{ name: "category", label: "Notice category" }],
  opportunities: [{ name: "category", label: "Opportunity category" }],
};

function getValue(parameters: SearchParams, key: string) {
  const value = parameters[key];
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) ?? "";
}

function deadlineState(deadline?: string) {
  if (!deadline) return null;
  const expired = new Date(`${deadline}T23:59:59+05:45`).getTime() < Date.now();
  return { deadline, expired };
}

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ section }, parameters] = await Promise.all([params, searchParams]);
  const sectionInfo = catalog[section];
  if (!sectionInfo) notFound();

  const query = getValue(parameters, "q");
  const category = getValue(parameters, "category");
  const pageInput = Number(getValue(parameters, "page"));
  const page = Number.isInteger(pageInput) && pageInput > 0 ? Math.min(pageInput, 100_000) : 1;
  const metadataFilters = Object.fromEntries(
    (sectionFilters[section] ?? [])
      .filter((filter) => filter.name !== "category")
      .map((filter) => [filter.name, getValue(parameters, filter.name)])
      .filter(([, value]) => value),
  );
  const result = await getCatalogPage({
    section,
    query,
    category,
    page,
    pageSize: 12,
    ...metadataFilters,
  });
  const activeFilters = { q: query, category, ...metadataFilters };

  function pageHref(nextPage: number) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(activeFilters)) {
      if (value) search.set(key, String(value));
    }
    search.set("page", String(nextPage));
    return `/${section}?${search.toString()}`;
  }

  return (
    <main className="page-main">
      <section className="page-banner"><div className="container"><Link className="breadcrumb" href="/">Home</Link><span className="breadcrumb-separator">/</span><span>{sectionInfo.title}</span><h1>{sectionInfo.title}</h1><p>{sectionInfo.description}</p></div></section>
      <section className="container page-content catalog-listing">
        <form className="catalog-filter-form" method="get" action={`/${section}`}>
          <label>Search
            <input type="search" name="q" maxLength={100} defaultValue={query} placeholder="Search title, tags, or content" />
          </label>
          <label>Category
            <input name="category" maxLength={100} defaultValue={category} placeholder="All categories" />
          </label>
          {(sectionFilters[section] ?? []).filter((filter) => filter.name !== "category").map((filter) => (
            <label key={filter.name}>{filter.label}
              <input name={filter.name} maxLength={100} defaultValue={getValue(parameters, filter.name)} />
            </label>
          ))}
          <button className="primary-button" type="submit">Search content</button>
        </form>

        <p className="catalog-result-count" role="status">{result.total} {result.total === 1 ? "result" : "results"}{query ? ` for “${query}”` : ""}</p>
        {result.entries.length ? (
          <div className="catalog-grid">
            {result.entries.map((entry) => {
              const deadline = deadlineState(entry.metadata.deadline);
              return (
                <Link className="catalog-card" href={`/${section}/${entry.slug}`} key={entry.slug}>
                  {entry.featuredImage?.thumbnailUrl && <img className="catalog-card-image" src={entry.featuredImage.thumbnailUrl} alt={entry.featuredImage.alt || ""} loading="lazy" decoding="async" />}
                  {section === "notices" && entry.metadata.pinned && <span className="notice-pinned">Pinned notice</span>}
                  <span className="catalog-category">{entry.category}</span>
                  <h2>{entry.title}</h2>
                  <p>{entry.summary}</p>
                  {(section === "study-materials" || section === "past-questions") && (
                    <span className="catalog-academic-meta">{[entry.metadata.programme, entry.metadata.semester, entry.metadata.subjectCode].filter(Boolean).join(" · ")}</span>
                  )}
                  {deadline && <span className={`catalog-deadline${deadline.expired ? " is-expired" : ""}`}>{deadline.expired ? "Deadline passed" : "Deadline"}: <time dateTime={deadline.deadline}>{deadline.deadline}</time></span>}
                  {entry.publishedAt && <time className="catalog-published-date" dateTime={entry.publishedAt}>{new Date(entry.publishedAt).toLocaleDateString()}</time>}
                  <span className="catalog-link">View details <span>→</span></span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="catalog-empty-state"><h2>No content matches these filters</h2><p>Try a different search term or clear some filters.</p><Link className="secondary-button" href={`/${section}`}>Clear filters</Link></div>
        )}

        {result.totalPages > 1 && (
          <nav className="catalog-pagination public-catalog-pagination" aria-label="Catalog pages">
            {result.page > 1 ? <Link className="secondary-button" href={pageHref(result.page - 1)}>Previous</Link> : <span />}
            <span>Page {result.page} of {result.totalPages}</span>
            {result.page < result.totalPages ? <Link className="secondary-button" href={pageHref(result.page + 1)}>Next</Link> : <span />}
          </nav>
        )}
        <p className="content-disclaimer">Information is provided for discovery. Confirm current details with the relevant campus or official university source.</p>
      </section>
    </main>
  );
}
