import { executeSql, getDatabase, queryAll, queryOne, withTransaction, type SqlExecutor } from "@/lib/database";
import { catalog, type CatalogItem } from "@/lib/catalog";
import type {
  AcademicMetadata,
  CatalogContentInput,
  CitationReference,
  ContentStatus,
  MediaAsset,
} from "@/lib/content-model";
import type { JSONContent } from "@tiptap/core";
import { getMediaFile, toMediaAsset, type MediaFileRecord } from "@/lib/media-store";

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

async function getReadyMediaFile(
  executor: SqlExecutor,
  fileId: string,
  isImage: boolean,
  status: ContentStatus,
) {
  const file = await queryOne<MediaFileRecord>(
    executor,
    "SELECT * FROM media_files WHERE id = ? AND status = 'ready'",
    [fileId],
  );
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

async function normalizeCatalogMedia(entry: CatalogContentInput, executor: SqlExecutor) {
  const references: CatalogFileReference[] = [];
  let inlinePosition = 0;
  const featuredImage = entry.featuredImage
    ? toMediaAsset(await getReadyMediaFile(executor, entry.featuredImage.id, true, entry.status), {
      alt: entry.featuredImage.alt,
      caption: entry.featuredImage.caption,
      title: entry.featuredImage.title,
      description: entry.featuredImage.description,
    })
    : null;
  if (featuredImage) references.push({ fileId: featuredImage.id, type: "featured", position: 0 });

  const attachments: MediaAsset[] = [];
  for (let index = 0; index < entry.attachments.length; index += 1) {
    const asset = entry.attachments[index];
    const file = await getReadyMediaFile(executor, asset.id, false, entry.status);
    references.push({ fileId: file.id, type: "attachment", position: index });
    attachments.push(toMediaAsset(file, {
      alt: asset.alt,
      caption: asset.caption,
      title: asset.title,
      description: asset.description,
    }));
  }

  async function normalizeNode(node: JSONContent): Promise<JSONContent> {
    const children = node.content
      ? await Promise.all(node.content.map(normalizeNode))
      : undefined;
    if (node.type !== "image") return { ...node, ...(children ? { content: children } : {}) };
    const fileId = typeof node.attrs?.fileId === "string" ? node.attrs.fileId : "";
    if (!fileId) throw new CatalogMediaError("Article images must be selected from the Google Drive library.");
    const file = await getReadyMediaFile(executor, fileId, true, entry.status);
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
      body: entry.body ? await normalizeNode(entry.body) : null,
    },
    references,
  };
}

async function syncCatalogFileReferences(
  executor: SqlExecutor,
  section: string,
  slug: string,
  references: CatalogFileReference[],
) {
  await executeSql(
    executor,
    "DELETE FROM catalog_file_references WHERE section = ? AND slug = ?",
    [section, slug],
  );
  for (const reference of references) {
    await executeSql(
      executor,
      `INSERT INTO catalog_file_references (file_id, section, slug, reference_type, position)
       VALUES (@fileId, @section, @slug, @type, @position)`,
      {
        fileId: reference.fileId,
        section,
        slug,
        type: reference.type,
        position: reference.position,
      },
    );
  }
}

async function mapEntry(
  entry: StoredCatalogEntry,
  executor: SqlExecutor,
  mediaCache: Map<string, MediaFileRecord | undefined>,
): Promise<CatalogEntry> {
  const loadMedia = async (id: string) => {
    if (mediaCache.has(id)) return mediaCache.get(id);
    const file = await getMediaFile(id, executor);
    mediaCache.set(id, file);
    return file;
  };
  const refreshAsset = async (asset: MediaAsset | null) => {
    if (!asset) return null;
    const file = await loadMedia(asset.id);
    return file ? toMediaAsset(file, {
      alt: asset.alt,
      caption: asset.caption,
      title: asset.title,
      description: asset.description,
    }) : asset;
  };
  async function refreshBodyMedia(node: JSONContent): Promise<JSONContent> {
    const children = node.content
      ? await Promise.all(node.content.map(refreshBodyMedia))
      : undefined;
    if (node.type !== "image" || typeof node.attrs?.fileId !== "string") {
      return { ...node, ...(children ? { content: children } : {}) };
    }
    const file = await loadMedia(node.attrs.fileId);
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
  const featuredImage = await refreshAsset(parseJson<MediaAsset | null>(entry.featured_image_json, null));
  const rawAttachments = parseJson<MediaAsset[]>(entry.attachments_json, []);
  const attachments = (await Promise.all(rawAttachments.map((asset) => refreshAsset(asset))))
    .filter((asset): asset is MediaAsset => !!asset);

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
    body: body ? await refreshBodyMedia(body) : null,
    author: entry.author,
    tags: parseJson(entry.tags_json, []),
    publishedAt: entry.published_at,
    scheduledAt: entry.scheduled_at,
    createdAt: entry.created_at,
    featuredImage,
    attachments,
    metadata: parseJson(entry.metadata_json, {}),
    references: parseJson(entry.references_json, []),
    seoTitle: entry.seo_title,
    seoDescription: entry.seo_description,
  };
}

async function seedCatalog() {
  const database = await getDatabase();
  const seeded = await queryOne<{ value: string }>(
    database,
    "SELECT value FROM app_metadata WHERE key = 'catalog_seeded'",
  );
  if (seeded?.value === "1") return;

  await withTransaction(database, async (transaction) => {
    const now = new Date().toISOString();
    for (const [section, content] of Object.entries(catalog)) {
      for (const entry of content.items) {
        await executeSql(
          transaction,
          `INSERT OR IGNORE INTO catalog_items
             (section, slug, title, summary, category, detail, updated_at, published, status, published_at, created_at, author)
           VALUES (@section, @slug, @title, @summary, @category, @detail, @updated, 1, 'published', @updated, @updated, 'Tri-Chandra Community')`,
          {
            section,
            slug: entry.slug,
            title: entry.title,
            summary: entry.summary,
            category: entry.category,
            detail: entry.detail,
            updated: now,
          },
        );
      }
    }
    await executeSql(
      transaction,
      "INSERT OR REPLACE INTO app_metadata (key, value) VALUES ('catalog_seeded', '1')",
    );
  });
}

async function publishScheduledEntries() {
  const database = await getDatabase();
  const now = new Date().toISOString();
  await executeSql(
    database,
    `UPDATE catalog_items
     SET status = 'published', published = 1, published_at = scheduled_at, scheduled_at = NULL, updated_at = @now
     WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= @now`,
    { now },
  );
}

const catalogSelect = `
  SELECT section, slug, title, summary, category, detail, updated_at, published, status,
    body_json, author, tags_json, published_at, scheduled_at, created_at,
    featured_image_json, attachments_json, metadata_json, references_json, seo_title, seo_description
  FROM catalog_items
`;

export async function getCatalogEntries(section?: string, includeDrafts = false): Promise<CatalogEntry[]> {
  await seedCatalog();
  await publishScheduledEntries();
  const where: string[] = [];
  const parameters: Record<string, string> = {};
  if (section) {
    where.push("section = @section");
    parameters.section = section;
  }
  if (!includeDrafts) where.push("status = 'published' AND (published_at IS NULL OR published_at <= @now)");
  if (!includeDrafts) parameters.now = new Date().toISOString();
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const database = await getDatabase();
  const rows = await queryAll<StoredCatalogEntry>(
    database,
    `${catalogSelect} ${clause} ORDER BY title COLLATE NOCASE`,
    parameters,
  );
  const mediaCache = new Map<string, MediaFileRecord | undefined>();
  return Promise.all(rows.map((row) => mapEntry(row, database, mediaCache)));
}

export async function getCatalogPage(filters: CatalogPageFilters = {}, includeDrafts = false): Promise<CatalogPage> {
  await seedCatalog();
  await publishScheduledEntries();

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
  const database = await getDatabase();
  const totalRow = await queryOne<{ total: number }>(
    database,
    `SELECT COUNT(*) AS total FROM catalog_items ${clause}`,
    parameters,
  );
  const total = Number(totalRow?.total ?? 0);
  const totalPages = Math.ceil(total / pageSize);
  const page = totalPages ? Math.min(requestedPage, totalPages) : 1;
  const ordering = filters.section === "notices"
    ? "CASE WHEN json_extract(metadata_json, '$.pinned') = 1 THEN 0 ELSE 1 END, COALESCE(published_at, updated_at) DESC, title COLLATE NOCASE"
    : "COALESCE(published_at, updated_at) DESC, title COLLATE NOCASE";
  const rows = await queryAll<StoredCatalogEntry>(
    database,
    `${catalogSelect} ${clause} ORDER BY ${ordering} LIMIT @limit OFFSET @offset`,
    { ...parameters, limit: pageSize, offset: (page - 1) * pageSize },
  );
  const mediaCache = new Map<string, MediaFileRecord | undefined>();
  const entries = await Promise.all(rows.map((row) => mapEntry(row, database, mediaCache)));

  return { entries, total, page, pageSize, totalPages };
}

export async function getCatalogEntry(section: string, slug: string): Promise<CatalogEntry | undefined> {
  await seedCatalog();
  await publishScheduledEntries();
  const database = await getDatabase();
  const row = await queryOne<StoredCatalogEntry>(
    database,
    `${catalogSelect}
     WHERE section = ? AND slug = ? AND status = 'published'
       AND (published_at IS NULL OR published_at <= ?)`,
    [section, slug, new Date().toISOString()],
  );
  if (!row) return undefined;
  return mapEntry(row, database, new Map<string, MediaFileRecord | undefined>());
}

export async function searchCatalog(query: string, section?: string) {
  return (await getCatalogPage({ query, section, page: 1, pageSize: 50 })).entries;
}

export async function createCatalogEntry(entry: CatalogContentInput) {
  await seedCatalog();
  const database = await getDatabase();
  await withTransaction(database, async (transaction) => {
    const { entry: resolved, references } = await normalizeCatalogMedia(entry, transaction);
    const now = new Date().toISOString();
    await executeSql(
      transaction,
      `INSERT INTO catalog_items (
         section, slug, title, summary, category, detail, updated_at, published, status,
         body_json, body_text, author, tags_json, published_at, scheduled_at, featured_image_json,
         attachments_json, metadata_json, references_json, seo_title, seo_description, created_at
       ) VALUES (
         @section, @slug, @title, @summary, @category, @detail, @updated, @published, @status,
         @bodyJson, @bodyText, @author, @tagsJson, @publishedAt, @scheduledAt, @featuredImageJson,
         @attachmentsJson, @metadataJson, @referencesJson, @seoTitle, @seoDescription, @createdAt
       )`,
      {
        section: resolved.section,
        slug: resolved.slug,
        title: resolved.title,
        summary: resolved.summary,
        category: resolved.category,
        detail: resolved.detail,
        updated: now,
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
        createdAt: now,
      },
    );
    await syncCatalogFileReferences(transaction, resolved.section, resolved.slug, references);
  });
}

export async function updateCatalogEntry(
  section: string,
  slug: string,
  entry: Omit<CatalogContentInput, "section" | "slug">,
) {
  await seedCatalog();
  const database = await getDatabase();
  return withTransaction(database, async (transaction) => {
    const { entry: resolved, references } = await normalizeCatalogMedia({ ...entry, section, slug }, transaction);
    const result = await executeSql(
      transaction,
      `UPDATE catalog_items SET
         title = @title, summary = @summary, category = @category, detail = @detail, updated_at = @updated,
         published = @published, status = @status, body_json = @bodyJson, body_text = @bodyText,
         author = @author, tags_json = @tagsJson, published_at = @publishedAt, scheduled_at = @scheduledAt,
         featured_image_json = @featuredImageJson, attachments_json = @attachmentsJson,
         metadata_json = @metadataJson, references_json = @referencesJson,
         seo_title = @seoTitle, seo_description = @seoDescription
       WHERE section = @section AND slug = @slug`,
      {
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
      },
    );
    if (result.rowsAffected) await syncCatalogFileReferences(transaction, section, slug, references);
    return result.rowsAffected;
  });
}

export async function refreshCatalogMediaReferences(file: MediaFileRecord, executor?: SqlExecutor) {
  const database = executor ?? await getDatabase();
  const rows = await queryAll<{
    section: string;
    slug: string;
    body_json: string;
    featured_image_json: string;
    attachments_json: string;
  }>(
    database,
    `SELECT item.section, item.slug, item.body_json, item.featured_image_json, item.attachments_json
     FROM catalog_items AS item
     INNER JOIN catalog_file_references AS reference
       ON reference.section = item.section AND reference.slug = item.slug
     WHERE reference.file_id = ?
     GROUP BY item.section, item.slug`,
    [file.id],
  );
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

  for (const row of rows) {
    const body = parseJson<JSONContent | null>(row.body_json, null);
    const featuredImage = updatedAsset(parseJson<MediaAsset | null>(row.featured_image_json, null));
    const attachments = parseJson<MediaAsset[]>(row.attachments_json, []).map((asset) => updatedAsset(asset));
    await executeSql(
      database,
      `UPDATE catalog_items
       SET body_json = @bodyJson, featured_image_json = @featuredImageJson, attachments_json = @attachmentsJson
       WHERE section = @section AND slug = @slug`,
      {
        section: row.section,
        slug: row.slug,
        bodyJson: body ? JSON.stringify(updateBody(body)) : "",
        featuredImageJson: featuredImage ? JSON.stringify(featuredImage) : "",
        attachmentsJson: JSON.stringify(attachments),
      },
    );
  }
}

export async function deleteCatalogEntry(section: string, slug: string) {
  await seedCatalog();
  const database = await getDatabase();
  const result = await executeSql(
    database,
    "DELETE FROM catalog_items WHERE section = ? AND slug = ?",
    [section, slug],
  );
  return result.rowsAffected;
}

function extractDocumentText(node: CatalogContentInput["body"]): string {
  if (!node) return "";
  const text = typeof node.text === "string" ? node.text : "";
  const latex = node.attrs && typeof node.attrs.latex === "string" ? node.attrs.latex : "";
  const children = node.content?.map(extractDocumentText).filter(Boolean).join(" ") ?? "";
  return [text, latex, children].filter(Boolean).join(" ").slice(0, 100_000);
}
