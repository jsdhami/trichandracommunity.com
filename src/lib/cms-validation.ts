import type { JSONContent } from "@tiptap/core";
import { isAcademicFontFamily, isAcademicFontSize } from "@/lib/academic-formatting";
import { catalog } from "@/lib/catalog";
import type {
  AcademicMetadata,
  CatalogContentInput,
  CitationReference,
  ContentStatus,
  MediaAsset,
} from "@/lib/content-model";
import type { CatalogEntry } from "@/lib/catalog-store";
import { contentStatuses } from "@/lib/content-model";

const allowedNodes = new Set([
  "doc", "paragraph", "heading", "blockquote", "bulletList", "orderedList", "listItem",
  "horizontalRule", "hardBreak", "codeBlock", "table", "tableRow", "tableHeader",
  "tableCell", "image", "imageGallery", "inlineMath", "blockMath", "text",
]);
const allowedMarks = new Set(["bold", "italic", "strike", "underline", "code", "link", "textStyle"]);
const allowedMetadataKeys = new Set([
  "faculty", "programme", "semester", "academicYear", "subject", "subjectCode",
  "resourceType", "examinationType", "institution", "noticeCategory", "deadline",
  "pinned", "organization", "eligibility", "requirements", "applicationUrl",
  "location", "duration", "campusType", "affiliation", "degree", "level", "creditHours",
]);

function text(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function safeHref(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return "";
  if (/^#[a-zA-Z0-9_-]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function isMediaUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return "";
  if (/^\/api\/(?:admin\/)?files\/[0-9a-f-]{36}\/download(?:\?[^#]*)?$/i.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function validateNode(value: unknown, depth: number, nodeCount: { value: number }): JSONContent | string {
  if (!value || typeof value !== "object" || Array.isArray(value) || depth > 30) return "Article content has an invalid structure.";
  nodeCount.value += 1;
  if (nodeCount.value > 10_000) return "Article content is too large.";

  const source = value as Record<string, unknown>;
  if (typeof source.type !== "string" || !allowedNodes.has(source.type)) return "Article content contains an unsupported block.";
  const node: JSONContent = { type: source.type };
  if (typeof source.text === "string") {
    if (source.text.length > 100_000) return "Article text is too long.";
    node.text = source.text;
  }

  const rawAttrs = source.attrs && typeof source.attrs === "object" && !Array.isArray(source.attrs)
    ? source.attrs as Record<string, unknown>
    : {};
  if (source.type === "heading") {
    const level = Number(rawAttrs.level);
    if (!Number.isInteger(level) || level < 1 || level > 6) return "Headings must use levels 1 through 6.";
    node.attrs = { level };
  } else if (source.type === "codeBlock") {
    const language = text(rawAttrs.language, 30).toLowerCase();
    node.attrs = { language: /^[a-z0-9+#.-]*$/.test(language) ? language : "" };
  } else if (source.type === "inlineMath" || source.type === "blockMath") {
    const latex = text(rawAttrs.latex, 4000);
    if (!latex) return "Equation content cannot be empty.";
    node.attrs = { latex };
  } else if (source.type === "image") {
    const fileId = text(rawAttrs.fileId, 36);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fileId)) {
      return "Images must be selected from the Google Drive file library.";
    }
    node.attrs = {
      fileId,
      src: isMediaUrl(rawAttrs.src),
      alt: text(rawAttrs.alt, 500),
      title: text(rawAttrs.title, 500),
      alignment: rawAttrs.alignment === "left" || rawAttrs.alignment === "right" ? rawAttrs.alignment : "center",
      ...(Number.isInteger(rawAttrs.width) && Number(rawAttrs.width) >= 50 && Number(rawAttrs.width) <= 2000 ? { width: Number(rawAttrs.width) } : {}),
      ...(Number.isInteger(rawAttrs.height) && Number(rawAttrs.height) >= 50 && Number(rawAttrs.height) <= 2000 ? { height: Number(rawAttrs.height) } : {}),
    };
  } else if (source.type === "paragraph" || source.type === "heading") {
    const alignment = rawAttrs.textAlign;
    if (alignment === "left" || alignment === "center" || alignment === "right" || alignment === "justify") {
      node.attrs = { ...node.attrs, textAlign: alignment };
    }
  } else if (source.type === "tableCell" || source.type === "tableHeader") {
    const colspan = Number(rawAttrs.colspan);
    const rowspan = Number(rawAttrs.rowspan);
    node.attrs = {
      colspan: Number.isInteger(colspan) && colspan > 0 && colspan <= 20 ? colspan : 1,
      rowspan: Number.isInteger(rowspan) && rowspan > 0 && rowspan <= 20 ? rowspan : 1,
      colwidth: Array.isArray(rawAttrs.colwidth)
        ? rawAttrs.colwidth.filter((width): width is number => Number.isInteger(width) && width > 0 && width <= 2000).slice(0, 20)
        : null,
    };
  }

  if (Array.isArray(source.marks)) {
    const marks: NonNullable<JSONContent["marks"]> = [];
    for (const rawMark of source.marks) {
      if (!rawMark || typeof rawMark !== "object" || Array.isArray(rawMark)) return "Article formatting is invalid.";
      const mark = rawMark as Record<string, unknown>;
      if (typeof mark.type !== "string" || !allowedMarks.has(mark.type)) return "Article formatting contains an unsupported mark.";
      if (mark.type === "link") {
        const attrs = mark.attrs && typeof mark.attrs === "object" ? mark.attrs as Record<string, unknown> : {};
        const href = safeHref(attrs.href);
        if (!href) return "Article links must use http, https, or mailto.";
        marks.push({
          type: "link",
          attrs: href.startsWith("#")
            ? { href, target: "_self" }
            : { href, target: "_blank", rel: "noopener noreferrer" },
        });
      } else if (mark.type === "textStyle") {
        const attrs = mark.attrs && typeof mark.attrs === "object" && !Array.isArray(mark.attrs)
          ? mark.attrs as Record<string, unknown>
          : {};
        const styleAttributes: Record<string, string> = {};
        if (attrs.fontFamily !== undefined && attrs.fontFamily !== null) {
          if (!isAcademicFontFamily(attrs.fontFamily)) return "Article font family is unsupported.";
          styleAttributes.fontFamily = attrs.fontFamily;
        }
        if (attrs.fontSize !== undefined && attrs.fontSize !== null) {
          if (!isAcademicFontSize(attrs.fontSize)) return "Article font size is unsupported.";
          styleAttributes.fontSize = attrs.fontSize;
        }
        if (Object.keys(styleAttributes).length) marks.push({ type: "textStyle", attrs: styleAttributes });
      } else {
        marks.push({ type: mark.type });
      }
    }
    node.marks = marks;
  }

  if (Array.isArray(source.content)) {
    const children: JSONContent[] = [];
    for (const child of source.content) {
      const result = validateNode(child, depth + 1, nodeCount);
      if (typeof result === "string") return result;
      children.push(result);
    }
    if (source.type === "imageGallery" && (children.length < 2 || children.length > 20 || children.some((child) => child.type !== "image"))) {
      return "An image gallery must contain 2 to 20 images.";
    }
    node.content = children;
  } else if (source.type === "doc") {
    return "An article must contain a document body.";
  } else if (source.type === "imageGallery") {
    return "An image gallery must contain 2 to 20 images.";
  }

  return node;
}

function validateAsset(value: unknown): MediaAsset | null | string {
  if (value === null || value === undefined || value === "") return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "Media file metadata is invalid.";
  const asset = value as Record<string, unknown>;
  const id = text(asset.id, 36);
  const name = text(asset.name, 240);
  const mimeType = text(asset.mimeType, 120);
  const url = isMediaUrl(asset.url);
  const sizeBytes = Number(asset.sizeBytes);
  const category = text(asset.category, 40);
  const uploadedAt = text(asset.uploadedAt, 40);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
      !name || !mimeType || !url || !Number.isSafeInteger(sizeBytes) || sizeBytes < 1 ||
      !category || !uploadedAt ||
      (asset.accessLevel !== "public" && asset.accessLevel !== "private")) {
    return "Select a valid file from the Google Drive library.";
  }
  return {
    id,
    name,
    ...(typeof asset.title === "string" ? { title: text(asset.title, 240) } : {}),
    ...(typeof asset.description === "string" ? { description: text(asset.description, 2000) } : {}),
    mimeType,
    url,
    ...(isMediaUrl(asset.thumbnailUrl) ? { thumbnailUrl: isMediaUrl(asset.thumbnailUrl) } : {}),
    sizeBytes,
    category,
    accessLevel: asset.accessLevel,
    uploadedAt,
    ...(Number.isInteger(asset.imageWidth) && Number(asset.imageWidth) > 0 ? { imageWidth: Number(asset.imageWidth) } : {}),
    ...(Number.isInteger(asset.imageHeight) && Number(asset.imageHeight) > 0 ? { imageHeight: Number(asset.imageHeight) } : {}),
    ...(Number.isInteger(asset.pageCount) && Number(asset.pageCount) > 0 ? { pageCount: Number(asset.pageCount) } : {}),
    ...(typeof asset.alt === "string" ? { alt: text(asset.alt, 500) } : {}),
    ...(typeof asset.caption === "string" ? { caption: text(asset.caption, 500) } : {}),
  };
}

function validateMetadata(value: unknown): AcademicMetadata | string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const metadata: AcademicMetadata = {};
  for (const [key, raw] of Object.entries(source)) {
    if (!allowedMetadataKeys.has(key)) continue;
    if (key === "pinned") {
      metadata[key] = raw === true;
      continue;
    }
    const field = text(raw, key === "requirements" || key === "eligibility" ? 3000 : 500);
    if (key === "applicationUrl" && field && !/^https?:\/\//i.test(field)) return "Application links must start with http:// or https://.";
    if (key === "deadline" && field) {
      const deadline = new Date(`${field}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(field) || Number.isNaN(deadline.getTime()) || deadline.toISOString().slice(0, 10) !== field) {
        return "Enter a valid deadline date.";
      }
    }
    if (field) metadata[key] = field;
  }
  return metadata;
}

function validateReferences(value: unknown): CitationReference[] | string {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 100) return "A maximum of 100 references is allowed.";
  const references: CitationReference[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return "Reference details are invalid.";
    const source = item as Record<string, unknown>;
    const url = source.url ? safeHref(source.url) : "";
    if (source.url && !url) return "Reference URLs must use http, https, or mailto.";
    const title = text(source.title, 500);
    if (title.length < 2) return "Every reference must include a title.";
    references.push({
      authors: text(source.authors, 500),
      title,
      year: text(source.year, 30),
      publication: text(source.publication, 300),
      doi: text(source.doi, 200),
      url: url || undefined,
    });
  }
  return references;
}

function documentText(node: JSONContent | null): string {
  if (!node) return "";
  const text = node.text ?? "";
  const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
  return [text, latex, ...(node.content ?? []).map((child) => documentText(child))].filter(Boolean).join(" ");
}

function parseDate(value: unknown): string | null | { error: string } {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.length > 40 || Number.isNaN(Date.parse(value))) return { error: "Enter a valid publication date." };
  return new Date(value).toISOString();
}

export function validateCatalogInput(
  value: unknown,
  current?: CatalogEntry,
): CatalogContentInput | string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "A content item is required.";
  const source = value as Record<string, unknown>;
  const base = current;
  const section = text(source.section ?? base?.section, 80);
  if (!catalog[section]) return "Choose a valid content section.";

  const slug = text(source.slug ?? base?.slug, 120).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return "Slug must use lowercase letters, numbers, and single hyphens.";
  const title = text(source.title ?? base?.title, 180);
  const summary = text(source.summary ?? base?.summary, 500);
  const category = text(source.category ?? base?.category, 100);
  if (title.length < 2) return "Title must be at least 2 characters.";
  if (summary.length < 2) return "Summary must be at least 2 characters.";
  if (category.length < 2) return "Category must be at least 2 characters.";

  const rawStatus = source.status ?? base?.status ?? "published";
  if (typeof rawStatus !== "string" || !contentStatuses.includes(rawStatus as ContentStatus)) return "Choose a valid publishing status.";
  const status = rawStatus as ContentStatus;
  const rawBody = source.body !== undefined ? source.body : base?.body ?? null;
  let body: JSONContent | null = null;
  if (rawBody !== null && rawBody !== undefined && rawBody !== "") {
    const normalized = validateNode(rawBody, 0, { value: 0 });
    if (typeof normalized === "string") return normalized;
    if (normalized.type !== "doc") return "Article content must start with a document.";
    body = normalized;
    if (JSON.stringify(body).length > 250_000) return "Article content must be smaller than 250 KB.";
  }
  const bodyText = documentText(body).trim();
  const submittedDetail = text(source.detail ?? base?.detail, 10_000);
  const detail = submittedDetail || text(bodyText || summary, 10_000);
  if (detail.length < 2 || (detail.length < 10 && bodyText.length < 10)) {
    return "Add a body with at least 10 characters or provide longer details.";
  }

  const tagsInput = source.tags ?? base?.tags ?? [];
  if (!Array.isArray(tagsInput)) return "Tags must be a list.";
  const tags = [...new Set(tagsInput.map((tag) => text(tag, 40)).filter(Boolean))].slice(0, 20);
  const rawMetadata = validateMetadata(source.metadata ?? base?.metadata ?? {});
  if (typeof rawMetadata === "string") return rawMetadata;
  const rawFeaturedImage = validateAsset(source.featuredImage !== undefined ? source.featuredImage : base?.featuredImage);
  if (typeof rawFeaturedImage === "string") return rawFeaturedImage;
  if (rawFeaturedImage && !rawFeaturedImage.mimeType.startsWith("image/")) {
    return "Featured files must be images.";
  }
  const attachmentsInput = source.attachments ?? base?.attachments ?? [];
  if (!Array.isArray(attachmentsInput) || attachmentsInput.length > 30) return "A maximum of 30 attachments is allowed.";
  const attachments: MediaAsset[] = [];
  for (const item of attachmentsInput) {
    const asset = validateAsset(item);
    if (typeof asset === "string") return asset;
    if (asset) attachments.push(asset);
  }
  const references = validateReferences(source.references ?? base?.references ?? []);
  if (typeof references === "string") return references;

  const parsedPublishedAt = parseDate(source.publishedAt !== undefined ? source.publishedAt : base?.publishedAt);
  if (parsedPublishedAt && typeof parsedPublishedAt === "object") return parsedPublishedAt.error;
  const parsedScheduledAt = parseDate(source.scheduledAt !== undefined ? source.scheduledAt : base?.scheduledAt);
  if (parsedScheduledAt && typeof parsedScheduledAt === "object") return parsedScheduledAt.error;
  let publishedAt = parsedPublishedAt;
  let scheduledAt = parsedScheduledAt;
  if (status === "scheduled") {
    if (!scheduledAt) return "Choose a scheduled publication date.";
    if (Date.parse(scheduledAt) <= Date.now()) return "Scheduled publication must be in the future.";
    publishedAt = null;
  } else if (status === "published") {
    publishedAt = publishedAt ?? new Date().toISOString();
    scheduledAt = null;
  } else {
    publishedAt = null;
    scheduledAt = null;
  }

  return {
    section,
    slug,
    title,
    summary,
    category,
    detail,
    body,
    author: text(source.author ?? base?.author, 160),
    tags,
    status,
    publishedAt,
    scheduledAt,
    featuredImage: rawFeaturedImage,
    attachments,
    metadata: rawMetadata,
    references,
    seoTitle: text(source.seoTitle ?? base?.seoTitle, 180),
    seoDescription: text(source.seoDescription ?? base?.seoDescription, 320),
  };
}
