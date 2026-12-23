import type { JSONContent } from "@tiptap/core";

export const contentStatuses = ["draft", "published", "scheduled", "archived"] as const;
export type ContentStatus = (typeof contentStatuses)[number];

export type MediaAsset = {
  id: string;
  provider?: "google-drive" | "cloudflare-r2";
  name: string;
  title?: string;
  description?: string;
  mimeType: string;
  url: string;
  thumbnailUrl?: string;
  driveAccountId?: string;
  driveFileId?: string;
  driveViewUrl?: string;
  sizeBytes: number;
  category: string;
  accessLevel: "public" | "private";
  uploadedAt: string;
  imageWidth?: number;
  imageHeight?: number;
  pageCount?: number;
  usageCount?: number;
  alt?: string;
  caption?: string;
};

export type AcademicMetadata = {
  faculty?: string;
  programme?: string;
  semester?: string;
  academicYear?: string;
  subject?: string;
  subjectCode?: string;
  resourceType?: string;
  examinationType?: string;
  institution?: string;
  noticeCategory?: string;
  deadline?: string;
  pinned?: boolean;
  organization?: string;
  eligibility?: string;
  requirements?: string;
  applicationUrl?: string;
  location?: string;
  duration?: string;
  campusType?: string;
  affiliation?: string;
  degree?: string;
  level?: string;
  creditHours?: string;
  [key: string]: string | boolean | undefined;
};

export type CitationReference = {
  authors: string;
  title: string;
  year: string;
  publication?: string;
  doi?: string;
  url?: string;
};

export type CatalogContentInput = {
  section: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  detail: string;
  body: JSONContent | null;
  author: string;
  tags: string[];
  status: ContentStatus;
  publishedAt: string | null;
  scheduledAt: string | null;
  featuredImage: MediaAsset | null;
  attachments: MediaAsset[];
  metadata: AcademicMetadata;
  references: CitationReference[];
  seoTitle: string;
  seoDescription: string;
};
