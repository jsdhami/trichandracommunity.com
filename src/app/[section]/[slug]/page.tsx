import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { AcademicContent, getArticleHeadings, getArticlePlainText } from "@/components/academic-content";
import { DriveDocument } from "@/components/drive-document";
import { catalog } from "@/lib/catalog";
import { getCatalogEntry, getCatalogPage, type CatalogEntry } from "@/lib/catalog-store";

export const dynamic = "force-dynamic";

type RouteParams = { section: string; slug: string };

async function getEntry({ section, slug }: RouteParams): Promise<CatalogEntry | undefined> {
  if (!catalog[section]) return undefined;
  return getCatalogEntry(section, slug);
}

export async function generateMetadata({ params }: { params: Promise<RouteParams> }): Promise<Metadata> {
  const entry = await getEntry(await params);
  if (!entry) return {};
  const description = entry.seoDescription || entry.summary;
  return {
    title: entry.seoTitle || `${entry.title} | Tri-Chandra Community`,
    description,
    openGraph: {
      title: entry.seoTitle || entry.title,
      description,
      type: entry.section === "articles" ? "article" : "website",
      ...(entry.publishedAt ? { publishedTime: entry.publishedAt } : {}),
      ...(entry.author ? { authors: [entry.author] } : {}),
      ...(entry.featuredImage?.thumbnailUrl ? { images: [entry.featuredImage.thumbnailUrl] } : {}),
    },
  };
}

function readingMinutes(entry: CatalogEntry) {
  const describedReadingTime = entry.summary.match(/\b(\d+)\s*(?:minute|min)s?\s+read\b/i);
  if (!entry.body && describedReadingTime) return Number(describedReadingTime[1]);
  const text = entry.body ? getArticlePlainText(entry.body) : entry.detail;
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

function doiHref(doi?: string) {
  if (!doi || !/^10\.\d{4,9}\/[A-Z0-9._;()/:+-]+$/i.test(doi)) return "";
  return `https://doi.org/${doi}`;
}

function deadlineHasPassed(deadline?: string) {
  return deadline
    ? new Date(`${deadline}T23:59:59+05:45`).getTime() < Date.now()
    : false;
}

const metadataLabels: Record<string, string> = {
  faculty: "Faculty",
  programme: "Programme",
  semester: "Semester / year",
  academicYear: "Academic year",
  subject: "Subject",
  subjectCode: "Subject code",
  resourceType: "Resource type",
  examinationType: "Examination type",
  institution: "Institution",
  noticeCategory: "Notice category",
  organization: "Organization",
  eligibility: "Eligibility",
  requirements: "Application requirements",
  location: "Location",
  duration: "Duration",
  campusType: "Campus type",
  affiliation: "Affiliation",
  degree: "Degree",
  level: "Programme level",
  creditHours: "Credit hours",
  deadline: "Deadline",
};

function formatCitationAuthors(authors: string, title: string) {
  return authors || title;
}

export default async function CatalogDetailPage({ params }: { params: Promise<RouteParams> }) {
  const { section, slug } = await params;
  const content = catalog[section];
  const entry = await getEntry({ section, slug });
  if (!content || !entry) notFound();

  const headings = section === "articles" && entry.body ? getArticleHeadings(entry.body) : [];
  const metadataRows = Object.entries(entry.metadata)
    .filter(([key, value]) => key !== "pinned" && typeof value === "string" && value)
    .map(([key, value]) => [metadataLabels[key] ?? key, value as string]);
  const related = (await getCatalogPage({ section, page: 1, pageSize: 4 })).entries
    .filter((item) => item.slug !== entry.slug)
    .slice(0, 3);
  const deadlineExpired = deadlineHasPassed(entry.metadata.deadline);

  return (
    <main className="page-main">
      <section className="page-banner"><div className="container"><Link className="breadcrumb" href="/">Home</Link><span className="breadcrumb-separator">/</span><Link className="breadcrumb" href={`/${section}`}>{content.title}</Link><span className="breadcrumb-separator">/</span><span>{entry.title}</span></div></section>
      <article className={`container detail-content academic-article${section === "articles" ? " is-article" : ""}`}>
        <Link className="back-link" href={`/${section}`}>← Back to {content.title}</Link>
        <span className="catalog-category">{entry.category}</span>
        <h1>{entry.title}</h1>
        <p className="detail-summary">{entry.summary}</p>
        <div className="article-byline">
          {entry.author && <span>By <strong>{entry.author}</strong></span>}
          {entry.publishedAt && <time dateTime={entry.publishedAt}>{new Date(entry.publishedAt).toLocaleDateString()}</time>}
          {section === "articles" && <span>{readingMinutes(entry)} min read</span>}
        </div>

        {entry.featuredImage?.thumbnailUrl && (
          <figure className="article-featured-figure">
            <img src={entry.featuredImage.thumbnailUrl} alt={entry.featuredImage.alt || entry.title} loading="eager" decoding="async" />
            {entry.featuredImage.caption && <figcaption>{entry.featuredImage.caption}</figcaption>}
          </figure>
        )}

        {!!metadataRows.length && (
          <dl className="detail-metadata">
            {metadataRows.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{label === "Deadline" ? <span className={deadlineExpired ? "catalog-deadline is-expired" : "catalog-deadline"}>{deadlineExpired ? "Expired · " : ""}<time dateTime={entry.metadata.deadline}>{value}</time></span> : value}</dd></div>
            ))}
          </dl>
        )}

        {section === "articles" && headings.length > 0 && (
          <nav className="article-toc" aria-label="Table of contents">
            <h2>In this article</h2>
            <ol>
              {headings.map((heading) => <li className={`toc-level-${Math.min(3, heading.level)}`} key={heading.id}><a href={`#${heading.id}`}>{heading.text}</a></li>)}
            </ol>
          </nav>
        )}

        <div className="detail-divider" />
        {entry.body ? <AcademicContent document={entry.body} /> : <div className="academic-content"><p>{entry.detail}</p></div>}

        {!!entry.attachments.length && (
          <section className="article-attachments">
            <h2>Documents and attachments</h2>
            {entry.attachments.map((asset) => <DriveDocument key={asset.id} asset={asset} />)}
          </section>
        )}

        {!!entry.references.length && (
          <section className="article-references" aria-labelledby="references-title">
            <h2 id="references-title">References</h2>
            <ol>
              {entry.references.map((reference, index) => {
                const doi = doiHref(reference.doi);
                return (
                  <li id={`reference-${index + 1}`} key={`${index}-${reference.title}`}>
                    <span>{formatCitationAuthors(reference.authors, reference.title)}{reference.year ? ` (${reference.year})` : ""}. <em>{reference.title}</em>{reference.publication ? `. ${reference.publication}` : ""}.</span>
                    {doi && <> <a href={doi} target="_blank" rel="noopener noreferrer">DOI</a></>}
                    {reference.url && <> <a href={reference.url} target="_blank" rel="noopener noreferrer">Source</a></>}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

      </article>

      {!!related.length && (
        <section className="container related-articles">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Explore more</span>
              <h2>Related {content.title.toLowerCase()}</h2>
            </div>
            <Link className="view-all" href={`/${section}`}>All {content.title.toLowerCase()} →</Link>
          </div>
          <div className="catalog-grid">
            {related.map((item) => {
              const imageUrl = item.featuredImage?.thumbnailUrl ?? item.featuredImage?.url;
              return (
                <Link className="catalog-card" href={`/${section}/${item.slug}`} key={item.slug}>
                  {imageUrl && (
                    <img
                      className="catalog-card-image"
                      src={imageUrl}
                      alt={item.featuredImage?.alt || ""}
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                  <span className="catalog-category">{item.category}</span>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  <span className="catalog-link">View details <span>→</span></span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
