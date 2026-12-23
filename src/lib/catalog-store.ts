import { getDatabase } from "@/lib/database";
import { catalog, type CatalogItem } from "@/lib/catalog";
import type {
  AcademicMetadata,
  CatalogContentInput,
  CitationReference,
  ContentStatus,
  MediaAsset,
} from "@/lib/content-model";
import type { JSONContent } from "@tiptap/core";
import { getMediaFile, type MediaFileRecord } from "@/lib/media-store";
import { toMediaAsset } from "@/lib/media-store";

export type CatalogEntry = CatalogItem & {
  section: string;
  published: boolean;
  status: ContentStatus;
  body: CatalogContentInput["body"];
  author: string;
  tags: string[];
  publishedAt: string | null;
  scheduledAt: string | null;
  createdAt: string;
  featuredImage: MediaAsset | null;
  attachments: MediaAsset[];
  metadata: AcademicMetadata;
  references: CitationReference[];
  seoTitle: string;
  seoDescription: string;
};

export type CatalogPageFilters = {
  section?: string;
  query?: string;
  category?: string;
  status?: ContentStatus | "all";
  page?: number;
  pageSize?: number;
  faculty?: string;
  programme?: string;
  semester?: string;
  academicYear?: string;
  subject?: string;
  subjectCode?: string;
  examinationType?: string;
  resourceType?: string;
};

export type CatalogPage = {
  entries: CatalogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type StoredCatalogEntry = {
  section: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  detail: string;
  updated_at: string;
  published: number;
  status: ContentStatus;
  body_json: string;
  author: string;
  tags_json: string;
  published_at: string | null;
  scheduled_at: string | null;
  created_at: string;
  featured_image_json: string;
  attachments_json: string;
  metadata_json: string;
  references_json: string;
  seo_title: string;
  seo_description: string;
};

function parseJson<T>(value: string, fallback: T): T {
  return value ? JSON.parse(value) as T : fallback;
}

export class CatalogMediaError extends Error {}

type CatalogFileReference = {
  fileId: string;
  type: "featured" | "attachment" | "inline";
  position: number;
};

function getReadyMediaFile(database: ReturnType<typeof getDatabase>, fileId: string, isImage: boolean, status: ContentStatus) {
  const file = database.prepare("SELECT * FROM media_files WHERE id = ? AND status = 'ready'").get(fileId) as MediaFileRecord | undefined;
  if (!file) throw new CatalogMediaError("A selected media file no longer exists in the Google Drive library.");
  if (file.provider !== "google-drive" || !file.drive_account_id || !file.drive_file_id) {
    throw new CatalogMediaError("This legacy file must be replaced with a Google Drive copy before it can be published.");
  }
  if (isImage && !file.mime_type.startsWith("image/")) {
    throw new CatalogMediaError("Only image files can be used as article images.");
  }
  if (status === "published" && file.access_level !== "public") {
    throw new CatalogMediaError("Published content can only use files with public access.");
  }
  return file;
}

function normalizeCatalogMedia(entry: CatalogContentInput, database: ReturnType<typeof getDatabase>) {
  const references: CatalogFileReference[] = [];
  let inlinePosition = 0;
  const featuredImage = entry.featuredImage
    ? toMediaAsset(getReadyMediaFile(database, entry.featuredImage.id, true, entry.status), {
      alt: entry.featuredImage.alt,
      caption: entry.featuredImage.caption,
      title: entry.featuredImage.title,
      description: entry.featuredImage.description,
    })
    : null;
  if (featuredImage) references.push({ fileId: featuredImage.id, type: "featured", position: 0 });

  const attachments = entry.attachments.map((asset, index) => {
    const file = getReadyMediaFile(database, asset.id, false, entry.status);
    references.push({ fileId: file.id, type: "attachment", position: index });
    return toMediaAsset(file, {
      alt: asset.alt,
      caption: asset.caption,
      title: asset.title,
      description: asset.description,
    });
  });

  function normalizeNode(node: JSONContent): JSONContent {
    const children = node.content?.map(normalizeNode);
    if (node.type !== "image") return { ...node, ...(children ? { content: children } : {}) };
    const fileId = typeof node.attrs?.fileId === "string" ? node.attrs.fileId : "";
    if (!fileId) throw new CatalogMediaError("Article images must be selected from the Google Drive library.");
    const file = getReadyMediaFile(database, fileId, true, entry.status);
    references.push({ fileId, type: "inline", position: inlinePosition++ });
    const media = toMediaAsset(file);
    const src = media.thumbnailUrl ?? media.url;
    return {
      ...node,
      attrs: {
        ...node.attrs,
        fileId,
        src,
        alt: typeof node.attrs?.alt === "string" ? node.attrs.alt : file.alt_text,
        title: typeof node.attrs?.title === "string" ? node.attrs.title : file.caption,
      },
      ...(children ? { content: children } : {}),
    };
  }

  return {
    entry: {
      ...entry,
      featuredImage,
      attachments,
      body: entry.body ? normalizeNode(entry.body) : null,
    },
    references,
  };
}

function syncCatalogFileReferences(
  database: ReturnType<typeof getDatabase>,
  section: string,
  slug: string,
  references: CatalogFileReference[],
) {
  database.prepare("DELETE FROM catalog_file_references WHERE section = ? AND slug = ?").run(section, slug);
  const insert = database.prepare(`
    INSERT INTO catalog_file_references (file_id, section, slug, reference_type, position)
    VALUES (@fileId, @section, @slug, @type, @position)
  `);
  for (const reference of references) insert.run({ ...reference, section, slug });
}

function mapEntry(entry: StoredCatalogEntry): CatalogEntry {
  const refreshAsset = (asset: MediaAsset | null) => {
    if (!asset) return null;
    const file = getMediaFile(asset.id);
    return file ? toMediaAsset(file, {
      alt: asset.alt,
      caption: asset.caption,
      title: asset.title,
      description: asset.description,
    }) : asset;
  };
  function refreshBodyMedia(node: JSONContent): JSONContent {
    const children = node.content?.map(refreshBodyMedia);
    if (node.type !== "image" || typeof node.attrs?.fileId !== "string") {
      return { ...node, ...(children ? { content: children } : {}) };
    }
    const file = getMediaFile(node.attrs.fileId);
    if (!file) return { ...node, ...(children ? { content: children } : {}) };
    const asset = toMediaAsset(file);
    return {
      ...node,
      attrs: {
        ...node.attrs,
        src: asset.thumbnailUrl ?? asset.url,
        alt: typeof node.attrs.alt === "string" ? node.attrs.alt : asset.alt ?? "",
        title: typeof node.attrs.title === "string" ? node.attrs.title : asset.caption ?? "",
      },
      ...(children ? { content: children } : {}),
    };
  }
  const body = parseJson<JSONContent | null>(entry.body_json, null);
  return {
    section: entry.section,
    slug: entry.slug,
    title: entry.title,
    summary: entry.summary,
    category: entry.category,
    detail: entry.detail,
    updated: entry.updated_at,
    published: entry.status === "published",
    status: entry.status,
    body: body ? refreshBodyMedia(body) : null,
    author: entry.author,
    tags: parseJson(entry.tags_json, []),
    publishedAt: entry.published_at,
    scheduledAt: entry.scheduled_at,
    createdAt: entry.created_at,
    featuredImage: refreshAsset(parseJson(entry.featured_image_json, null)),
    attachments: parseJson<MediaAsset[]>(entry.attachments_json, []).map((asset) => refreshAsset(asset)).filter((asset): asset is MediaAsset => !!asset),
    metadata: parseJson(entry.metadata_json, {}),
    references: parseJson(entry.references_json, []),
    seoTitle: entry.seo_title,
    seoDescription: entry.seo_description,
  };
}

function seedCatalog() {
  const database = getDatabase();
  const seeded = database.prepare("SELECT value FROM app_metadata WHERE key = 'catalog_seeded'").get() as { value: string } | undefined;
  if (seeded?.value === "1") return;

  const insert = database.prepare(`
    INSERT OR IGNORE INTO catalog_items
      (section, slug, title, summary, category, detail, updated_at, published, status, published_at, created_at, author)
    VALUES (@section, @slug, @title, @summary, @category, @detail, @updated, 1, 'published', @updated, @updated, 'Tri-Chandra Community')
  `);
  const seed = database.transaction(() => {
    const now = new Date().toISOString();
    for (const [section, content] of Object.entries(catalog)) {
      for (const entry of content.items) insert.run({ section, ...entry, updated: now });
    }
    database.prepare("INSERT OR REPLACE INTO app_metadata (key, value) VALUES ('catalog_seeded', '1')").run();
  });
  seed();
}

function publishScheduledEntries() {
  const now = new Date().toISOString();
  getDatabase().prepare(`
    UPDATE catalog_items
    SET status = 'published', published = 1, published_at = scheduled_at, scheduled_at = NULL, updated_at = @now
    WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= @now
  `).run({ now });
}

const catalogSelect = `
  SELECT section, slug, title, summary, category, detail, updated_at, published, status,
    body_json, author, tags_json, published_at, scheduled_at, created_at,
    featured_image_json, attachments_json, metadata_json, references_json, seo_title, seo_description
  FROM catalog_items
`;

export function getCatalogEntries(section?: string, includeDrafts = false): CatalogEntry[] {
  seedCatalog();
  publishScheduledEntries();
  const where: string[] = [];
  const parameters: Record<string, string> = {};
  if (section) {
    where.push("section = @section");
    parameters.section = section;
  }
  if (!includeDrafts) where.push("status = 'published' AND (published_at IS NULL OR published_at <= @now)");
  if (!includeDrafts) parameters.now = new Date().toISOString();
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const statement = getDatabase().prepare(`${catalogSelect} ${clause} ORDER BY title COLLATE NOCASE`);
  const rows = Object.keys(parameters).length ? statement.all(parameters) : statement.all();
  return (rows as StoredCatalogEntry[]).map(mapEntry);
}

export function getCatalogPage(filters: CatalogPageFilters = {}, includeDrafts = false): CatalogPage {
  seedCatalog();
  publishScheduledEntries();

  const pageSize = Math.min(50, Math.max(1, Math.floor(filters.pageSize ?? 12)));
  const requestedPage = Math.max(1, Math.floor(filters.page ?? 1));
  const where: string[] = [];
  const parameters: Record<string, string | number> = {};

  if (filters.section) {
    where.push("section = @section");
    parameters.section = filters.section;
  }
  if (filters.category) {
    where.push("category = @category");
    parameters.category = filters.category;
  }
  if (!includeDrafts) {
    where.push("status = 'published' AND (published_at IS NULL OR published_at <= @now)");
    parameters.now = new Date().toISOString();
  } else if (filters.status && filters.status !== "all") {
    where.push("status = @status");
    parameters.status = filters.status;
  }

  const query = filters.query?.trim();
  if (query) {
    const terms = query.match(/[\p{L}\p{N}]+/gu) ?? [];
    if (terms.length) {
      const ftsQuery = terms.map((term) => `"${term.replaceAll('"', '""')}"*`).join(" AND ");
      where.push("rowid IN (SELECT rowid FROM catalog_items_fts WHERE catalog_items_fts MATCH @ftsQuery)");
      parameters.ftsQuery = ftsQuery;
    } else {
      where.push("1 = 0");
    }
  }

  const metadataFilters = [
    ["faculty", filters.faculty],
    ["programme", filters.programme],
    ["semester", filters.semester],
    ["academicYear", filters.academicYear],
    ["subject", filters.subject],
    ["subjectCode", filters.subjectCode],
    ["examinationType", filters.examinationType],
    ["resourceType", filters.resourceType],
  ] as const;
  for (const [key, value] of metadataFilters) {
    if (value?.trim()) {
      const parameter = `metadata_${key}`;
      where.push(`json_extract(metadata_json, '$.${key}') = @${parameter}`);
      parameters[parameter] = value.trim();
    }
  }

  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const database = getDatabase();
  const totalRow = database.prepare(`SELECT COUNT(*) AS total FROM catalog_items ${clause}`).get(parameters) as { total: number };
  const total = totalRow.total;
  const totalPages = Math.ceil(total / pageSize);
  const page = totalPages ? Math.min(requestedPage, totalPages) : 1;
  const ordering = filters.section === "notices"
    ? "CASE WHEN json_extract(metadata_json, '$.pinned') = 1 THEN 0 ELSE 1 END, COALESCE(published_at, updated_at) DESC, title COLLATE NOCASE"
    : "COALESCE(published_at, updated_at) DESC, title COLLATE NOCASE";
  const entries = database.prepare(`${catalogSelect} ${clause} ORDER BY ${ordering} LIMIT @limit OFFSET @offset`)
    .all({ ...parameters, limit: pageSize, offset: (page - 1) * pageSize }) as StoredCatalogEntry[];

  return { entries: entries.map(mapEntry), total, page, pageSize, totalPages };
}

export function getCatalogEntry(section: string, slug: string): CatalogEntry | undefined {
  seedCatalog();
  publishScheduledEntries();
  const row = getDatabase().prepare(`
    ${catalogSelect}
    WHERE section = ? AND slug = ? AND status = 'published'
      AND (published_at IS NULL OR published_at <= ?)
  `).get(section, slug, new Date().toISOString()) as StoredCatalogEntry | undefined;
  return row ? mapEntry(row) : undefined;
}

export function searchCatalog(query: string, section?: string) {
  return getCatalogPage({ query, section, page: 1, pageSize: 50 }).entries;
}

export function createCatalogEntry(entry: CatalogContentInput) {
  seedCatalog();
  const database = getDatabase();
  database.transaction(() => {
    const { entry: resolved, references } = normalizeCatalogMedia(entry, database);
    database.prepare(`
      INSERT INTO catalog_items (
        section, slug, title, summary, category, detail, updated_at, published, status,
        body_json, body_text, author, tags_json, published_at, scheduled_at, featured_image_json,
        attachments_json, metadata_json, references_json, seo_title, seo_description, created_at
      ) VALUES (
        @section, @slug, @title, @summary, @category, @detail, @updated, @published, @status,
        @bodyJson, @bodyText, @author, @tagsJson, @publishedAt, @scheduledAt, @featuredImageJson,
        @attachmentsJson, @metadataJson, @referencesJson, @seoTitle, @seoDescription, @createdAt
      )
    `).run({
      section: resolved.section,
      slug: resolved.slug,
      title: resolved.title,
      summary: resolved.summary,
      category: resolved.category,
      detail: resolved.detail,
      updated: new Date().toISOString(),
      published: resolved.status === "published" ? 1 : 0,
      status: resolved.status,
      bodyJson: resolved.body ? JSON.stringify(resolved.body) : "",
      bodyText: extractDocumentText(resolved.body),
      author: resolved.author,
      tagsJson: JSON.stringify(resolved.tags),
      publishedAt: resolved.publishedAt,
      scheduledAt: resolved.scheduledAt,
      featuredImageJson: resolved.featuredImage ? JSON.stringify(resolved.featuredImage) : "",
      attachmentsJson: JSON.stringify(resolved.attachments),
      metadataJson: JSON.stringify(resolved.metadata),
      referencesJson: JSON.stringify(resolved.references),
      seoTitle: resolved.seoTitle,
      seoDescription: resolved.seoDescription,
      createdAt: new Date().toISOString(),
    });
    syncCatalogFileReferences(database, resolved.section, resolved.slug, references);
  })();
}

export function updateCatalogEntry(section: string, slug: string, entry: Omit<CatalogContentInput, "section" | "slug">) {
  seedCatalog();
  const database = getDatabase();
  return database.transaction(() => {
    const { entry: resolved, references } = normalizeCatalogMedia({ ...entry, section, slug }, database);
    const changes = database.prepare(`
      UPDATE catalog_items SET
        title = @title, summary = @summary, category = @category, detail = @detail, updated_at = @updated,
        published = @published, status = @status, body_json = @bodyJson, body_text = @bodyText,
        author = @author, tags_json = @tagsJson, published_at = @publishedAt, scheduled_at = @scheduledAt,
        featured_image_json = @featuredImageJson, attachments_json = @attachmentsJson,
        metadata_json = @metadataJson, references_json = @referencesJson,
        seo_title = @seoTitle, seo_description = @seoDescription
      WHERE section = @section AND slug = @slug
    `).run({
      section,
      slug,
      title: resolved.title,
      summary: resolved.summary,
      category: resolved.category,
      detail: resolved.detail,
      updated: new Date().toISOString(),
      published: resolved.status === "published" ? 1 : 0,
      status: resolved.status,
      bodyJson: resolved.body ? JSON.stringify(resolved.body) : "",
      bodyText: extractDocumentText(resolved.body),
      author: resolved.author,
      tagsJson: JSON.stringify(resolved.tags),
      publishedAt: resolved.publishedAt,
      scheduledAt: resolved.scheduledAt,
      featuredImageJson: resolved.featuredImage ? JSON.stringify(resolved.featuredImage) : "",
      attachmentsJson: JSON.stringify(resolved.attachments),
      metadataJson: JSON.stringify(resolved.metadata),
      referencesJson: JSON.stringify(resolved.references),
      seoTitle: resolved.seoTitle,
      seoDescription: resolved.seoDescription,
    }).changes;
    if (changes) syncCatalogFileReferences(database, section, slug, references);
    return changes;
  })();
}

export function refreshCatalogMediaReferences(file: MediaFileRecord) {
  const database = getDatabase();
  const rows = database.prepare(`
    SELECT item.section, item.slug, item.body_json, item.featured_image_json, item.attachments_json
    FROM catalog_items AS item
    INNER JOIN catalog_file_references AS reference
      ON reference.section = item.section AND reference.slug = item.slug
    WHERE reference.file_id = ?
    GROUP BY item.section, item.slug
  `).all(file.id) as Array<{
    section: string;
    slug: string;
    body_json: string;
    featured_image_json: string;
    attachments_json: string;
  }>;
  const mediaUrl = toMediaAsset(file).thumbnailUrl ?? toMediaAsset(file).url;
  const updatedAsset = (value: MediaAsset | null) => value?.id === file.id
    ? toMediaAsset(file, { alt: value.alt, caption: value.caption })
    : value;

  function updateBody(node: JSONContent): JSONContent {
    const children = node.content?.map(updateBody);
    if (node.type !== "image" || node.attrs?.fileId !== file.id) {
      return { ...node, ...(children ? { content: children } : {}) };
    }
    return {
      ...node,
      attrs: {
        ...node.attrs,
        src: mediaUrl,
      },
      ...(children ? { content: children } : {}),
    };
  }

  const update = database.prepare(`
    UPDATE catalog_items
    SET body_json = @bodyJson, featured_image_json = @featuredImageJson, attachments_json = @attachmentsJson
    WHERE section = @section AND slug = @slug
  `);
  for (const row of rows) {
    const body = parseJson<JSONContent | null>(row.body_json, null);
    const featuredImage = updatedAsset(parseJson<MediaAsset | null>(row.featured_image_json, null));
    const attachments = parseJson<MediaAsset[]>(row.attachments_json, []).map((asset) => updatedAsset(asset));
    update.run({
      section: row.section,
      slug: row.slug,
      bodyJson: body ? JSON.stringify(updateBody(body)) : "",
      featuredImageJson: featuredImage ? JSON.stringify(featuredImage) : "",
      attachmentsJson: JSON.stringify(attachments),
    });
  }
}

export function deleteCatalogEntry(section: string, slug: string) {
  seedCatalog();
  return getDatabase().prepare("DELETE FROM catalog_items WHERE section = ? AND slug = ?").run(section, slug).changes;
}

function extractDocumentText(node: CatalogContentInput["body"]): string {
  if (!node) return "";
  const text = typeof node.text === "string" ? node.text : "";
  const latex = node.attrs && typeof node.attrs.latex === "string" ? node.attrs.latex : "";
  const children = node.content?.map(extractDocumentText).filter(Boolean).join(" ") ?? "";
  return [text, latex, children].filter(Boolean).join(" ").slice(0, 100_000);
}
