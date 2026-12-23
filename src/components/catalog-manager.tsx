"use client";

import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { CatalogEntry } from "@/lib/catalog-store";
import type { AcademicMetadata, CatalogContentInput, MediaAsset } from "@/lib/content-model";
import { catalog } from "@/lib/catalog";
import { AcademicEditor } from "@/components/academic-editor";
import { MediaLibrary } from "@/components/media-library";

type MetadataField = { key: keyof AcademicMetadata; label: string; type?: "url" | "date" };

const metadataFields: Record<string, MetadataField[]> = {
  campuses: [
    { key: "location", label: "Campus location" },
    { key: "campusType", label: "Campus type" },
    { key: "affiliation", label: "Affiliation" },
    { key: "institution", label: "Institution" },
  ],
  programmes: [
    { key: "faculty", label: "Faculty" },
    { key: "degree", label: "Degree" },
    { key: "level", label: "Programme level" },
    { key: "duration", label: "Duration" },
    { key: "creditHours", label: "Credit hours" },
  ],
  "study-materials": [
    { key: "faculty", label: "Faculty" },
    { key: "programme", label: "Programme" },
    { key: "semester", label: "Semester / year" },
    { key: "subject", label: "Subject" },
    { key: "subjectCode", label: "Subject code" },
    { key: "resourceType", label: "Resource type" },
  ],
  "past-questions": [
    { key: "faculty", label: "Faculty" },
    { key: "programme", label: "Programme" },
    { key: "academicYear", label: "Academic year" },
    { key: "semester", label: "Semester" },
    { key: "subject", label: "Subject" },
    { key: "subjectCode", label: "Subject code" },
    { key: "examinationType", label: "Examination type" },
  ],
  notices: [
    { key: "institution", label: "Publishing institution" },
    { key: "noticeCategory", label: "Notice category" },
    { key: "deadline", label: "Deadline", type: "date" },
  ],
  scholarships: [
    { key: "organization", label: "Organization" },
    { key: "eligibility", label: "Eligibility" },
    { key: "requirements", label: "Application requirements" },
    { key: "applicationUrl", label: "Application URL", type: "url" },
    { key: "deadline", label: "Deadline", type: "date" },
  ],
  opportunities: [
    { key: "organization", label: "Organization" },
    { key: "eligibility", label: "Eligibility" },
    { key: "requirements", label: "Application requirements" },
    { key: "applicationUrl", label: "Application URL", type: "url" },
    { key: "deadline", label: "Deadline", type: "date" },
  ],
};

function mediaCategoryForSection(section: string) {
  if (section === "scholarships") return "opportunities";
  if (section === "programmes") return "general";
  return section;
}

function blankEntry(section: string): CatalogContentInput {
  return {
    section,
    slug: "",
    title: "",
    summary: "",
    category: "",
    detail: "",
    body: null,
    author: "",
    tags: [],
    status: "draft",
    publishedAt: null,
    scheduledAt: null,
    featuredImage: null,
    attachments: [],
    metadata: {},
    references: [],
    seoTitle: "",
    seoDescription: "",
  };
}

function localDateTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function dateTimeToIso(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function CatalogManager({ canManageMedia }: { canManageMedia: boolean }) {
  const [section, setSection] = useState(Object.keys(catalog)[0]);
  const [entries, setEntries] = useState<CatalogEntry[]>([]);
  const [editingSlug, setEditingSlug] = useState("");
  const [draft, setDraft] = useState<CatalogContentInput>(() => blankEntry(Object.keys(catalog)[0]));
  const [editorOpen, setEditorOpen] = useState(false);
  const [baselineDraft, setBaselineDraft] = useState(() => JSON.stringify(blankEntry(Object.keys(catalog)[0])));
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pickerTarget, setPickerTarget] = useState<"featured" | "attachment" | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const parameters = new URLSearchParams({
        section,
        status: statusFilter,
        q: searchText.trim(),
        page: String(page),
        pageSize: "20",
      });
      try {
        const response = await fetch(`/api/admin/content?${parameters}`, { signal: controller.signal });
        const payload = await response.json() as { entries?: CatalogEntry[]; total?: number; page?: number; totalPages?: number; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load catalog content.");
        if (active) {
          setEntries(payload.entries ?? []);
          setTotal(payload.total ?? 0);
          setTotalPages(payload.totalPages ?? 0);
          if (payload.page && payload.page !== page) setPage(payload.page);
          setLoaded(true);
        }
      } catch (caught) {
        if (active && !(caught instanceof Error && caught.name === "AbortError")) {
          setError(caught instanceof Error ? caught.message : "Could not load catalog content.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }, searchText ? 180 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [page, refreshKey, searchText, section, statusFilter]);

  function resetEditor() {
    setEditingSlug("");
    const blank = blankEntry(section);
    setDraft(blank);
    setBaselineDraft(JSON.stringify(blank));
    setEditorOpen(false);
    setMessage("");
    setError("");
  }

  function startCreating() {
    const blank = blankEntry(section);
    setEditingSlug("");
    setDraft(blank);
    setBaselineDraft(JSON.stringify(blank));
    setEditorOpen(true);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEditing(entry: CatalogEntry) {
    setEditingSlug(entry.slug);
    const nextDraft: CatalogContentInput = {
      section: entry.section,
      slug: entry.slug,
      title: entry.title,
      summary: entry.summary,
      category: entry.category,
      detail: entry.detail,
      body: entry.body,
      author: entry.author,
      tags: entry.tags,
      status: entry.status,
      publishedAt: entry.publishedAt,
      scheduledAt: entry.scheduledAt,
      featuredImage: entry.featuredImage,
      attachments: entry.attachments,
      metadata: entry.metadata,
      references: entry.references,
      seoTitle: entry.seoTitle,
      seoDescription: entry.seoDescription,
    };
    setDraft(nextDraft);
    setBaselineDraft(JSON.stringify(nextDraft));
    setEditorOpen(true);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeEditor() {
    if (JSON.stringify(draft) !== baselineDraft &&
        !window.confirm("Discard your unsaved changes and return to the content library?")) return;
    resetEditor();
  }

  function changeSection(nextSection: string) {
    if (editorOpen && JSON.stringify(draft) !== baselineDraft &&
        !window.confirm("Discard your unsaved changes and switch content sections?")) return;
    const blank = blankEntry(nextSection);
    setSection(nextSection);
    setPage(1);
    setEntries([]);
    setLoaded(false);
    setEditingSlug("");
    setDraft(blank);
    setBaselineDraft(JSON.stringify(blank));
    setEditorOpen(false);
    setMessage("");
    setError("");
  }

  function updateField<K extends keyof CatalogContentInput>(field: K, value: CatalogContentInput[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function updateMetadata(field: keyof AcademicMetadata, value: string | boolean) {
    setDraft((current) => ({ ...current, metadata: { ...current.metadata, [field]: value } }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(
        editingSlug
          ? `/api/admin/content/${encodeURIComponent(section)}/${encodeURIComponent(editingSlug)}`
          : "/api/admin/content",
        {
          method: editingSlug ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...draft, section }),
        },
      );
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save catalog content.");
      resetEditor();
      setMessage(editingSlug ? "Content updated." : "Content saved.");
      setPage(1);
      setRefreshKey((current) => current + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save catalog content.");
    } finally {
      setBusy(false);
    }
  }

  async function removeEntry(entry: CatalogEntry) {
    if (!window.confirm(`Permanently remove “${entry.title}” from the catalog?`)) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/admin/content/${encodeURIComponent(section)}/${encodeURIComponent(entry.slug)}`, { method: "DELETE" });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not remove catalog content.");
      if (editingSlug === entry.slug) resetEditor();
      setMessage("Content removed from the catalog.");
      setRefreshKey((current) => current + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove catalog content.");
    } finally {
      setBusy(false);
    }
  }

  function selectMediaAsset(asset: MediaAsset) {
    if (pickerTarget === "featured") {
      updateField("featuredImage", { ...asset, alt: asset.alt || asset.name });
    } else {
      updateField("attachments", draft.attachments.some((item) => item.id === asset.id)
        ? draft.attachments
        : [...draft.attachments, asset]);
    }
    setPickerTarget(null);
  }

  function updateReference(index: number, field: keyof CatalogContentInput["references"][number], value: string) {
    updateField("references", draft.references.map((reference, position) => position === index ? { ...reference, [field]: value } : reference));
  }

  const sectionName = catalog[section]?.title ?? "Catalog";
  const fields = metadataFields[section] ?? [];

  return (
    <section className="catalog-manager" aria-labelledby="catalog-manager-title">
      <div className="catalog-manager-heading">
        <div>
          <span className="eyebrow">Academic content</span>
          <h2 id="catalog-manager-title">Content studio</h2>
          <p>Draft, edit, and publish resources across the community catalog.</p>
        </div>
        <div className="catalog-manager-heading-actions">
          <label className="section-picker">Content section
            <select value={section} onChange={(event) => changeSection(event.target.value)}>
              {Object.entries(catalog).map(([key, value]) => <option value={key} key={key}>{value.title}</option>)}
            </select>
          </label>
          {editorOpen ? (
            <button className="secondary-button catalog-back-to-list" type="button" disabled={busy} onClick={closeEditor}>
              <ArrowLeft size={15} /> Back to library
            </button>
          ) : (
            <button className="primary-button catalog-new-entry" type="button" onClick={startCreating}>
              <Plus size={16} /> New content
            </button>
          )}
        </div>
      </div>

      {(message || error) && <p className={error ? "form-error admin-inline-message" : "form-success admin-inline-message"} role={error ? "alert" : "status"}>{error || message}</p>}

      <div className="catalog-manager-grid">
        {!editorOpen ? (
        <section className="catalog-admin-list" aria-label={`${sectionName} records`}>
          <div className="catalog-list-toolbar">
            <div>
              <h3>{sectionName}</h3>
              <span>{loading ? "Updating…" : `${total} ${total === 1 ? "record" : "records"}`}</span>
            </div>
            <label className="catalog-search-label">
              <span className="sr-only">Search catalog entries</span>
              <input value={searchText} onChange={(event) => { setSearchText(event.target.value); setPage(1); }} placeholder="Search title, tags, or content" />
            </label>
            <label className="catalog-status-filter">Status
              <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="scheduled">Scheduled</option>
                <option value="archived">Archived</option>
              </select>
            </label>
          </div>

          {error && !loaded && <p className="catalog-list-error" role="alert">{error}</p>}
          {loaded && !loading && entries.length === 0 && <p className="catalog-list-empty">No matching records. Try another filter or create new content.</p>}
          <div className="catalog-admin-entries">
            {entries.map((entry) => (
              <article className={`catalog-admin-entry${editingSlug === entry.slug ? " is-editing" : ""}`} key={entry.slug}>
                <div className="catalog-entry-copy">
                  <div className="catalog-entry-title-row">
                    <strong>{entry.title}</strong>
                    <span className={`status-pill ${entry.status}`}>{entry.status}</span>
                  </div>
                  <span>{entry.category} · {entry.author || "No author"}</span>
                  <p>{entry.summary}</p>
                </div>
                <div className="catalog-admin-actions">
                  <button className="secondary-button" type="button" disabled={busy} onClick={() => startEditing(entry)}>Edit</button>
                  <button className="danger-button" type="button" disabled={busy} onClick={() => void removeEntry(entry)}>Remove</button>
                </div>
              </article>
            ))}
          </div>
          {totalPages > 1 && (
            <nav className="catalog-pagination" aria-label="Catalog pages">
              <button className="secondary-button" type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button>
              <span>Page {page} of {totalPages}</span>
              <button className="secondary-button" type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next</button>
            </nav>
          )}
        </section>
        ) : (
        <form className="contribution-form catalog-editor" onSubmit={(event) => void save(event)}>
          <div className="catalog-editor-heading">
            <div>
              <span className="eyebrow">{editingSlug ? "Editing record" : "New draft"}</span>
              <h3>{editingSlug ? draft.title || "Edit record" : "Create content"}</h3>
              <p>{editingSlug ? `Editing in ${sectionName}.` : `Creating a new ${sectionName.toLowerCase()} entry.`} Changes remain private until published.</p>
            </div>
            <span className={`status-pill ${draft.status}`}>{draft.status}</span>
          </div>
          <div className="catalog-form-grid">
            <label>Title<input value={draft.title} onChange={(event) => updateField("title", event.target.value)} required minLength={2} maxLength={180} /></label>
            <label>URL slug<input value={draft.slug} onChange={(event) => updateField("slug", event.target.value)} required maxLength={120} readOnly={!!editingSlug} placeholder="example-entry" /></label>
          </div>
          <label>Summary<input value={draft.summary} onChange={(event) => updateField("summary", event.target.value)} required minLength={2} maxLength={500} /></label>
          <div className="catalog-form-grid">
            <label>Category<input value={draft.category} onChange={(event) => updateField("category", event.target.value)} required minLength={2} maxLength={100} /></label>
            <label>Author<input value={draft.author} onChange={(event) => updateField("author", event.target.value)} maxLength={160} placeholder="Author or organization" /></label>
          </div>
          <label>Tags <span className="field-hint">Separate tags with commas</span>
            <input value={draft.tags.join(", ")} onChange={(event) => updateField("tags", [...new Set(event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean))].slice(0, 20))} maxLength={800} placeholder="calculus, first-year, study guide" />
          </label>

          {!!fields.length && (
            <fieldset className="catalog-metadata-fields">
              <legend>Academic details</legend>
              <div className="catalog-form-grid">
                {fields.map((field) => (
                  <label key={field.key}>{field.label}
                    <input
                      type={field.type ?? "text"}
                      value={typeof draft.metadata[field.key] === "string" ? draft.metadata[field.key] as string : ""}
                      onChange={(event) => updateMetadata(field.key, event.target.value)}
                    />
                  </label>
                ))}
                {section === "notices" && (
                  <label className="catalog-checkbox-field">
                    <input type="checkbox" checked={draft.metadata.pinned === true} onChange={(event) => updateMetadata("pinned", event.target.checked)} />
                    Pin this notice
                  </label>
                )}
              </div>
            </fieldset>
          )}

          <label>Publishing status
            <select value={draft.status} onChange={(event) => updateField("status", event.target.value as CatalogContentInput["status"])}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          {draft.status === "scheduled" && (
            <label>Publish on<input type="datetime-local" value={localDateTime(draft.scheduledAt)} onChange={(event) => updateField("scheduledAt", dateTimeToIso(event.target.value))} required /></label>
          )}
          {draft.status === "published" && (
            <label>Publication date<input type="datetime-local" value={localDateTime(draft.publishedAt)} onChange={(event) => updateField("publishedAt", dateTimeToIso(event.target.value))} /></label>
          )}

          <section className="catalog-media-fields" aria-label="Images and attachments">
            <div className="catalog-media-field">
              <div><strong>Featured image</strong><span>Choose an image from the Google Drive file library.</span></div>
              {draft.featuredImage ? (
                <div className="catalog-featured-image">
                  {draft.featuredImage.thumbnailUrl && <img src={draft.featuredImage.thumbnailUrl} alt="" loading="lazy" />}
                  <span>{draft.featuredImage.name}</span>
                  <label>Alternative text
                    <input
                      value={draft.featuredImage.alt ?? ""}
                      onChange={(event) => updateField("featuredImage", { ...draft.featuredImage!, alt: event.target.value })}
                      maxLength={500}
                    />
                  </label>
                  <label>Caption
                    <input
                      value={draft.featuredImage.caption ?? ""}
                      onChange={(event) => updateField("featuredImage", { ...draft.featuredImage!, caption: event.target.value })}
                      maxLength={500}
                    />
                  </label>
                  <button className="danger-button" type="button" onClick={() => updateField("featuredImage", null)}>Remove image</button>
                </div>
              ) : <button className="secondary-button" type="button" onClick={() => setPickerTarget("featured")}>Choose featured image</button>}
            </div>
            <div className="catalog-media-field">
              <div><strong>Attachments</strong><span>PDFs and academic files stored in Google Drive.</span></div>
              {draft.attachments.map((asset) => (
                <div className="catalog-attachment-row" key={asset.id}>
                  <span>{asset.name}</span>
                  <button className="danger-button" type="button" onClick={() => updateField("attachments", draft.attachments.filter((item) => item.id !== asset.id))}>Remove</button>
                </div>
              ))}
              <button className="secondary-button" type="button" onClick={() => setPickerTarget("attachment")}>Add attachment</button>
            </div>
          </section>

          <div className="catalog-rich-content">
            <div className="catalog-rich-heading"><span className="eyebrow">Academic content</span><strong>Article and resource body</strong></div>
            <AcademicEditor
              value={draft.body}
              onChange={(body) => updateField("body", body)}
              attachments={draft.attachments}
              onAttachmentsChange={(attachments) => updateField("attachments", attachments)}
              references={draft.references}
              fileCategory={mediaCategoryForSection(section)}
              canManageMedia={canManageMedia}
            />
          </div>

          {section === "articles" && (
            <fieldset className="catalog-references">
              <legend>References and citations</legend>
              {draft.references.map((reference, index) => (
                <div className="catalog-reference" key={`${index}-${reference.title}`}>
                  <div className="catalog-form-grid">
                    <label>Authors<input value={reference.authors} onChange={(event) => updateReference(index, "authors", event.target.value)} maxLength={500} placeholder="Author, A." /></label>
                    <label>Year<input value={reference.year} onChange={(event) => updateReference(index, "year", event.target.value)} maxLength={30} placeholder="2025" /></label>
                  </div>
                  <label>Title<input value={reference.title} onChange={(event) => updateReference(index, "title", event.target.value)} maxLength={500} /></label>
                  <div className="catalog-form-grid">
                    <label>Journal / publication<input value={reference.publication ?? ""} onChange={(event) => updateReference(index, "publication", event.target.value)} maxLength={300} /></label>
                    <label>DOI<input value={reference.doi ?? ""} onChange={(event) => updateReference(index, "doi", event.target.value)} maxLength={200} placeholder="10.xxxx/xxxxx" /></label>
                  </div>
                  <label>Reference URL<input type="url" value={reference.url ?? ""} onChange={(event) => updateReference(index, "url", event.target.value)} /></label>
                  <button className="danger-button" type="button" onClick={() => updateField("references", draft.references.filter((_, position) => position !== index))}>Remove reference</button>
                </div>
              ))}
              <button className="secondary-button" type="button" onClick={() => updateField("references", [...draft.references, { authors: "", title: "", year: "" }])}>Add a reference</button>
            </fieldset>
          )}

          <fieldset className="catalog-seo-fields">
            <legend>Search appearance</legend>
            <label>SEO title<input value={draft.seoTitle} onChange={(event) => updateField("seoTitle", event.target.value)} maxLength={180} placeholder={draft.title || "Optional title for search engines"} /></label>
            <label>SEO description<textarea value={draft.seoDescription} onChange={(event) => updateField("seoDescription", event.target.value)} maxLength={320} rows={3} placeholder={draft.summary || "Optional search snippet"} /></label>
          </fieldset>

          <div className="catalog-editor-actions">
            <button className="primary-button" disabled={busy}>{busy ? "Saving..." : editingSlug ? "Save changes" : draft.status === "published" ? "Publish record" : draft.status === "scheduled" ? "Schedule record" : "Save draft"}</button>
            <button className="secondary-button" type="button" disabled={busy} onClick={closeEditor}>Cancel</button>
          </div>
        </form>
        )}
      </div>

      <MediaLibrary
        mode="select"
        open={pickerTarget !== null}
        mediaType={pickerTarget === "featured" ? "image" : "any"}
        defaultCategory={mediaCategoryForSection(section)}
        onClose={() => setPickerTarget(null)}
        onSelect={selectMediaAsset}
      />
    </section>
  );
}
