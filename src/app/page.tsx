import {
  ArrowRight,
  Building2,
  ChevronRight,
  GraduationCap,
  Library,
  Search,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";

const campuses = [
  { name: "Tri-Chandra Multiple Campus", location: "Ghantaghar, Kathmandu", level: "Constituent", tone: "blue" },
  { name: "Pulchowk Campus", location: "Pulchowk, Lalitpur", level: "Constituent", tone: "gold" },
  { name: "Patan Multiple Campus", location: "Patan Dhoka, Lalitpur", level: "Constituent", tone: "green" },
];

const materials = [
  { title: "Introduction to Calculus", slug: "introduction-to-calculus", meta: "BSc CSIT · 1st Semester", type: "Guide", color: "blue" },
  { title: "Digital Logic Design", slug: "digital-logic-design", meta: "BE Computer · 2nd Semester", type: "Guide", color: "purple" },
  { title: "Microeconomics — Complete Notes", slug: "microeconomics-complete-notes", meta: "BBS · 1st Year", type: "Guide", color: "gold" },
];

const notices = [
  { date: "TU", month: "INFO", slug: "bsc-csit-examination-schedule", title: "Verify the current examination schedule with your campus", tag: "Examination" },
  { date: "TU", month: "INFO", slug: "tu-scholarship-applications", title: "Check official sources for current scholarship applications", tag: "Scholarship" },
  { date: "TU", month: "INFO", slug: "semester-examination-form", title: "Confirm examination form deadlines with campus administration", tag: "Student reminder" },
];

export default function Home() {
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
            <Link href="/programmes/bsc">BSc</Link>
            <Link href="/past-questions">Past Questions</Link>
            <Link href="/scholarships">Scholarships</Link>
            <Link href="/campuses">Campuses</Link>
          </div>
        </div>
      </section>

      <section className="stats-strip">
        <div className="container stats">
          <div><strong>4</strong><span>Campus profiles</span></div>
          <div><strong>4</strong><span>Programmes</span></div>
          <div><strong>6</strong><span>Learning resources</span></div>
          <div><strong>8</strong><span>Content categories</span></div>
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
          <div className="campus-grid">
            {campuses.map((campus) => (
              <article className="campus-card" key={campus.name}>
                <div className={`campus-visual ${campus.tone}`}>
                  <Building2 size={42} />
                  <span>{campus.level}</span>
                </div>
                <div className="campus-content">
                  <h3>{campus.name}</h3>
                  <p>{campus.location}</p>
                  <Link href={`/campuses/${campus.name.toLowerCase().replaceAll(" ", "-")}`}>Explore campus <ChevronRight size={16} /></Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-tint" id="resources">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Library</span>
              <h2>Popular study resources</h2>
            </div>
            <Link className="view-all" href="/study-materials">Browse library <ArrowRight size={17} /></Link>
          </div>
          <div className="resource-grid">
            {materials.map((material) => (
              <article className="resource-card" key={material.title}>
                <div className={`file-icon ${material.color}`}><Library size={23} /></div>
                <div className="resource-info">
                  <h3>{material.title}</h3>
                  <p>{material.meta}</p>
                  <div className="resource-meta"><span>{material.type}</span></div>
                </div>
                <Link className="resource-open" href={`/study-materials/${material.slug}`} aria-label={`View ${material.title}`}><ArrowRight size={18} /></Link>
              </article>
            ))}
          </div>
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
            <div className="notice-list">
              {notices.map((notice) => (
                <article className="notice" key={notice.title}>
                  <Link className="date-box notice-date" href={`/notices/${notice.slug}`} aria-label={`View ${notice.tag}`}><strong>{notice.date}</strong><span>{notice.month}</span></Link>
                  <Link className="notice-copy" href={`/notices/${notice.slug}`}>
                    <span className="notice-tag">{notice.tag}</span>
                    <h3>{notice.title}</h3>
                  </Link>
                  <Link className="notice-arrow" href={`/notices/${notice.slug}`} aria-label={`Read ${notice.title}`}><ChevronRight size={18} /></Link>
                </article>
              ))}
            </div>
            <Link className="text-link" href="/notices">View all notices <ArrowRight size={16} /></Link>
          </div>

          <aside className="opportunity-card">
            <div className="opportunity-art">
              <span className="orb orb-one" />
              <span className="orb orb-two" />
              <Trophy size={54} />
            </div>
            <div className="opportunity-content">
              <span className="eyebrow">Opportunities</span>
              <h2>Take the next step</h2>
              <p>Discover scholarships, internships, fellowships, and research openings curated for students.</p>
              <Link href="/opportunities">Explore opportunities <ArrowRight size={17} /></Link>
            </div>
          </aside>
        </div>
      </section>

      <section className="cta">
        <div className="container cta-inner">
          <div className="cta-icon"><GraduationCap size={31} /></div>
          <div>
            <h2>Grow with the community</h2>
            <p>Share knowledge, contribute resources, and help fellow students succeed.</p>
          </div>
          <Link className="cta-button" href="/contribute">Join the community <ArrowRight size={17} /></Link>
        </div>
      </section>

    </main>
  );
}
