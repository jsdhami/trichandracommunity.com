import {
  ArrowRight,
  BookOpen,
  Building2,
  ChevronRight,
  GraduationCap,
  Library,
  Search,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { catalog } from "@/lib/catalog";
import { getCatalogPage, type CatalogEntry } from "@/lib/catalog-store";

export const dynamic = "force-dynamic";

const campusTones = ["blue", "gold", "green"] as const;
const resourceColors = ["blue", "purple", "gold"] as const;

function formatNoticeDate(entry: CatalogEntry) {
  const source = entry.publishedAt ?? entry.updated;
  const date = new Date(source);
  if (Number.isNaN(date.getTime())) return { day: "TU", month: "INFO" };
  return {
    day: String(date.getDate()).padStart(2, "0"),
    month: date.toLocaleString("en-US", { month: "short" }).toUpperCase(),
  };
}

function formatDateLabel(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function Home() {
  const [
    campusesPage,
    programmesPage,
    materialsPage,
    pastQuestionsPage,
    noticesPage,
    scholarshipsPage,
    opportunitiesPage,
    articlesPage,
  ] = await Promise.all([
    getCatalogPage({ section: "campuses", page: 1, pageSize: 3 }),
    getCatalogPage({ section: "programmes", page: 1, pageSize: 1 }),
    getCatalogPage({ section: "study-materials", page: 1, pageSize: 3 }),
    getCatalogPage({ section: "past-questions", page: 1, pageSize: 1 }),
    getCatalogPage({ section: "notices", page: 1, pageSize: 3 }),
    getCatalogPage({ section: "scholarships", page: 1, pageSize: 1 }),
    getCatalogPage({ section: "opportunities", page: 1, pageSize: 3 }),
    getCatalogPage({ section: "articles", page: 1, pageSize: 3 }),
  ]);

  const campuses = campusesPage.entries;
  const materials = materialsPage.entries;
  const notices = noticesPage.entries;
  const opportunities = opportunitiesPage.entries;
  const articles = articlesPage.entries;
  const learningResourcesTotal = materialsPage.total + pastQuestionsPage.total;
  const totalCategories = Object.keys(catalog).length;
  const activeOpportunitiesTotal = opportunitiesPage.total + scholarshipsPage.total;

  return (
    <main>
      <section className="hero">
        <div className="hero-glow hero-glow-one" />
        <div className="hero-glow hero-glow-two" />
        <div className="container hero-content">
          <div className="hero-kicker"><Sparkles size={15} /> The academic network for TU students</div>
          <h1>Learn. Explore. <span>Advance.</span></h1>
          <p>Everything you need for university life—campuses, programmes, resources, and opportunities—all in one place.</p>
          <form className="search-box" action="/search">
            <Search size={21} />
            <input name="q" aria-label="Search" placeholder="Search resources, campuses, programs..." />
            <button type="submit">Search</button>
          </form>
          <div className="quick-links">
            <span>Popular:</span>
            <Link href="/programmes">Programmes</Link>
            <Link href="/past-questions">Past Questions</Link>
            <Link href="/scholarships">Scholarships</Link>
            <Link href="/campuses">Campuses</Link>
          </div>
        </div>
      </section>

      <section className="stats-strip">
        <div className="container stats">
          <div><strong>{campusesPage.total}</strong><span>Campus profiles</span></div>
          <div><strong>{programmesPage.total}</strong><span>Programmes</span></div>
          <div><strong>{learningResourcesTotal}</strong><span>Learning resources</span></div>
          <div><strong>{totalCategories}</strong><span>Content categories</span></div>
        </div>
      </section>

      <section className="section" id="campuses">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Discover</span>
              <h2>Explore campuses</h2>
            </div>
            <Link className="view-all" href="/campuses">View all campuses <ArrowRight size={17} /></Link>
          </div>
          {campuses.length ? (
            <div className="campus-grid">
              {campuses.map((campus, index) => {
                const tone = campusTones[index % campusTones.length];
                const imageUrl = campus.featuredImage?.thumbnailUrl ?? campus.featuredImage?.url;
                const badge = typeof campus.metadata.campusType === "string" && campus.metadata.campusType
                  ? campus.metadata.campusType
                  : campus.category;
                const subtitle = typeof campus.metadata.location === "string" && campus.metadata.location
                  ? campus.metadata.location
                  : campus.summary;
                return (
                  <article className="campus-card" key={campus.slug}>
                    <div
                      className={`campus-visual ${tone}`}
                      style={imageUrl ? { overflow: "hidden", position: "relative" } : undefined}
                    >
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={campus.featuredImage?.alt || campus.title}
                          loading="lazy"
                          style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", inset: 0 }}
                        />
                      ) : (
                        <Building2 size={42} />
                      )}
                      <span style={{ position: "relative", zIndex: 1 }}>{badge}</span>
                    </div>
                    <div className="campus-content">
                      <h3>{campus.title}</h3>
                      <p>{subtitle}</p>
                      <Link href={`/campuses/${campus.slug}`}>Explore campus <ChevronRight size={16} /></Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="catalog-list-empty">No campus profiles published yet.</p>
          )}
        </div>
      </section>

      <section className="section section-tint" id="resources">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Library</span>
              <h2>Latest study resources</h2>
            </div>
            <Link className="view-all" href="/study-materials">Browse library <ArrowRight size={17} /></Link>
          </div>
          {materials.length ? (
            <div className="resource-grid">
              {materials.map((material, index) => {
                const color = resourceColors[index % resourceColors.length];
                const meta = [material.metadata.programme, material.metadata.semester].filter(Boolean).join(" · ")
                  || material.summary;
                const badge = typeof material.metadata.resourceType === "string" && material.metadata.resourceType
                  ? material.metadata.resourceType
                  : material.category;
                return (
                  <article className="resource-card" key={material.slug}>
                    <div className={`file-icon ${color}`}><Library size={23} /></div>
                    <div className="resource-info">
                      <h3>{material.title}</h3>
                      <p>{meta}</p>
                      <div className="resource-meta"><span>{badge}</span></div>
                    </div>
                    <Link className="resource-open" href={`/study-materials/${material.slug}`} aria-label={`View ${material.title}`}><ArrowRight size={18} /></Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="catalog-list-empty">No study resources published yet.</p>
          )}
        </div>
      </section>

      <section className="section" id="programmes">
        <div className="container two-column">
          <div>
            <div className="section-heading">
              <div>
                <span className="eyebrow">Latest</span>
                <h2>University notices</h2>
              </div>
            </div>
            {notices.length ? (
              <div className="notice-list">
                {notices.map((notice) => {
                  const dateBadge = formatNoticeDate(notice);
                  const tag = notice.metadata.pinned === true
                    ? `Pinned · ${notice.category}`
                    : notice.category;
                  return (
                    <article className="notice" key={notice.slug}>
                      <Link className="date-box notice-date" href={`/notices/${notice.slug}`} aria-label={`View ${notice.title}`}>
                        <strong>{dateBadge.day}</strong>
                        <span>{dateBadge.month}</span>
                      </Link>
                      <Link className="notice-copy" href={`/notices/${notice.slug}`}>
                        <span className="notice-tag">{tag}</span>
                        <h3>{notice.title}</h3>
                      </Link>
                      <Link className="notice-arrow" href={`/notices/${notice.slug}`} aria-label={`Read ${notice.title}`}><ChevronRight size={18} /></Link>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="catalog-list-empty">No notices published yet.</p>
            )}
            <Link className="text-link" href="/notices">View all notices <ArrowRight size={16} /></Link>
          </div>

          <aside className="opportunity-card">
            <div className="opportunity-art">
              <span className="orb orb-one" />
              <span className="orb orb-two" />
              <Trophy size={54} />
            </div>
            <div className="opportunity-content">
              <span className="eyebrow">Opportunities · {activeOpportunitiesTotal} live</span>
              <h2>Take the next step</h2>
              <p>Discover scholarships, internships, fellowships, and research openings curated for students.</p>
              {opportunities.length > 0 && (
                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 1.25rem", display: "grid", gap: "0.6rem" }}>
                  {opportunities.map((opportunity) => (
                    <li key={opportunity.slug}>
                      <Link
                        href={`/opportunities/${opportunity.slug}`}
                        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", fontSize: "0.94rem", fontWeight: 500 }}
                      >
                        <span>{opportunity.title}</span>
                        <ChevronRight size={15} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/opportunities">Explore opportunities <ArrowRight size={17} /></Link>
            </div>
          </aside>
        </div>
      </section>

      {articles.length > 0 && (
        <section className="section section-tint" id="articles">
          <div className="container">
            <div className="section-heading">
              <div>
                <span className="eyebrow">Guides &amp; Stories</span>
                <h2>Latest articles</h2>
              </div>
              <Link className="view-all" href="/articles">View all articles <ArrowRight size={17} /></Link>
            </div>
            <div className="campus-grid">
              {articles.map((article, index) => {
                const tone = campusTones[index % campusTones.length];
                const imageUrl = article.featuredImage?.thumbnailUrl ?? article.featuredImage?.url;
                const publishedLabel = formatDateLabel(article.publishedAt ?? article.updated);
                return (
                  <article className="campus-card" key={article.slug}>
                    <div
                      className={`campus-visual ${tone}`}
                      style={imageUrl ? { overflow: "hidden", position: "relative" } : undefined}
                    >
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={article.featuredImage?.alt || article.title}
                          loading="lazy"
                          style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", inset: 0 }}
                        />
                      ) : (
                        <BookOpen size={42} />
                      )}
                      <span style={{ position: "relative", zIndex: 1 }}>{article.category}</span>
                    </div>
                    <div className="campus-content">
                      <h3>{article.title}</h3>
                      <p>{publishedLabel ? `${publishedLabel} · ` : ""}{article.summary}</p>
                      <Link href={`/articles/${article.slug}`}>Read article <ChevronRight size={16} /></Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="cta">
        <div className="container cta-inner">
          <div className="cta-icon"><GraduationCap size={31} /></div>
          <div>
            <h2>Grow with the community</h2>
            <p>Share knowledge, contribute resources, and help fellow students succeed.</p>
          </div>
          <Link className="cta-button" href="https://www.facebook.com/TriChandraCommunity">Join the community <ArrowRight size={17} /></Link>
        </div>
      </section>
    </main>
  );
}
