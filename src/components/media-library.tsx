"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  HardDrive,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MediaAsset } from "@/lib/content-model";
import { GoogleDrivePdfPreview } from "@/components/google-drive-pdf-preview";

type Props = {
  mode: "manage" | "select";
  open?: boolean;
  onClose?: () => void;
  mediaType?: "any" | "image" | "document";
  multiSelect?: boolean;
  defaultCategory?: string;
  onSelect?: (file: MediaAsset) => void;
  onSelectMultiple?: (files: MediaAsset[]) => void;
};

type MediaStats = {
  fileCount: number;
  totalBytes: number;
  imageCount: number;
  imageBytes: number;
  pdfCount: number;
  pdfBytes: number;
  uploads: number;
  downloads: number;
};

type MediaFileItem = MediaAsset & { usageCount?: number; accountEmail?: string | null };

type MediaResponse = {
  files?: MediaFileItem[];
  total?: number;
  page?: number;
  totalPages?: number;
  stats?: MediaStats;
  configured?: boolean;
  providerConfigured?: boolean;
  accounts?: Array<{ id: string; email: string; status: string; enabled: boolean }>;
  error?: string;
};

const categoryLabels: Record<string, string> = {
  campuses: "Campuses",
  articles: "Articles",
  notices: "Notices",
  opportunities: "Opportunities",
  "study-materials": "Study materials",
  "past-questions": "Past questions",
  "research-papers": "Research papers",
  general: "General",
};

const categories = Object.keys(categoryLabels);
const acceptedFiles = "image/jpeg,image/png,image/webp,image/gif,application/pdf,.jpg,.jpeg,.png,.webp,.gif,.pdf";
const acceptedImages = "image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif";
const acceptedPdfs = "application/pdf,.pdf";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleDateString();
}

function fileTypeFilter(mediaType: Props["mediaType"]) {
  return mediaType === "image" ? "images" : mediaType === "document" ? "pdfs" : "all";
}

function acceptedForSelection(mode: Props["mode"], mediaType: Props["mediaType"]) {
  if (mode !== "select") return acceptedFiles;
  return mediaType === "image" ? acceptedImages : mediaType === "document" ? acceptedPdfs : acceptedFiles;
}

function copyText(value: string) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const input = document.createElement("textarea");
  input.value = value;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.append(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  return copied ? Promise.resolve() : Promise.reject(new Error("Clipboard access is unavailable."));
}

export function MediaLibrary({
  mode,
  open = true,
  onClose,
  mediaType = "any",
  multiSelect = false,
  defaultCategory = "general",
  onSelect,
  onSelectMultiple,
}: Props) {
  const active = mode === "manage" || open;
  const [files, setFiles] = useState<MediaFileItem[]>([]);
  const [stats, setStats] = useState<MediaStats | null>(null);
  const [configured, setConfigured] = useState(false);
  const [providerConfigured, setProviderConfigured] = useState(false);
  const [accounts, setAccounts] = useState<Array<{ id: string; email: string; status: string; enabled: boolean }>>([]);
  const [query, setQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterAccount, setFilterAccount] = useState("");
  const [filterType, setFilterType] = useState(fileTypeFilter(mediaType));
  const [uploadCategory, setUploadCategory] = useState(defaultCategory);
  const [accessLevel, setAccessLevel] = useState<"public" | "private">("public");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ file: string; percent: number } | null>(null);
  const [selectedAssets, setSelectedAssets] = useState<MediaAsset[]>([]);
  const [previewId, setPreviewId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const uploadRef = useRef<HTMLInputElement>(null);

  const closePicker = useCallback(() => {
    setSelectedAssets([]);
    onClose?.();
  }, [onClose]);

  const loadFiles = useCallback(async (signal?: AbortSignal) => {
    const parameters = new URLSearchParams({
      q: query.trim(),
      category: filterCategory,
      accountId: filterAccount,
      type: filterType,
      page: String(page),
      pageSize: "30",
    });
    const response = await fetch(`/api/admin/files?${parameters}`, { signal });
    const payload = await response.json() as MediaResponse;
    if (!response.ok) throw new Error(payload.error ?? "Could not load the Google Drive file library.");
    setFiles(payload.files ?? []);
    setStats(payload.stats ?? null);
    setConfigured(payload.configured === true);
    setProviderConfigured(payload.providerConfigured === true);
    setAccounts(payload.accounts ?? []);
    setTotal(payload.total ?? 0);
    setTotalPages(payload.totalPages ?? 0);
  }, [filterAccount, filterCategory, filterType, page, query]);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      void loadFiles(controller.signal)
        .catch((caught) => {
          if (!(caught instanceof Error && caught.name === "AbortError")) {
            setError(caught instanceof Error ? caught.message : "Could not load the Google Drive file library.");
          }
        })
        .finally(() => setLoading(false));
    }, query ? 160 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [active, loadFiles, query]);

  useEffect(() => {
    if (!active || mode !== "select") return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closePicker();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [active, closePicker, mode]);

  function uploadFile(file: File, replaceId?: string) {
    return new Promise<{ asset: MediaAsset; reused: boolean; warning?: string }>((resolve, reject) => {
      const form = new FormData();
      form.append("file", file);
      if (!replaceId) {
        form.append("category", uploadCategory);
        form.append("accessLevel", accessLevel);
      }
      const xhr = new XMLHttpRequest();
      xhr.open(replaceId ? "PUT" : "POST", replaceId ? `/api/admin/files/${encodeURIComponent(replaceId)}` : "/api/admin/files/upload");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) setProgress({ file: file.name, percent: Math.round((event.loaded / event.total) * 100) });
      };
      xhr.onerror = () => reject(new Error("The upload connection failed. Check your connection and try again."));
      xhr.onload = () => {
        let payload: { asset?: MediaAsset; reused?: boolean; warning?: string; error?: string };
        try {
          payload = JSON.parse(xhr.responseText) as typeof payload;
        } catch {
          reject(new Error("The server returned an invalid upload response."));
          return;
        }
        if (xhr.status < 200 || xhr.status >= 300 || !payload.asset) {
          reject(new Error(payload.error ?? "The file could not be uploaded."));
          return;
        }
        resolve({ asset: payload.asset, reused: payload.reused === true, warning: payload.warning });
      };
      xhr.send(form);
    });
  }

  async function uploadFiles(fileList: FileList | null) {
    const selected = Array.from(fileList ?? []);
    if (!selected.length) return;
    setBusy(true);
    setError("");
    setMessage("");
    const uploaded: MediaAsset[] = [];
    try {
      for (const file of selected) {
        setProgress({ file: file.name, percent: 0 });
        const result = await uploadFile(file);
        uploaded.push(result.asset);
        if (result.reused) setMessage(`${file.name} already exists in the library and was reused.`);
        else if (result.warning) setMessage(result.warning);
      }
      await loadFiles();
      if (mode === "select") {
        const compatible = uploaded.filter((file) =>
          mediaType === "image" ? file.mimeType.startsWith("image/")
            : mediaType === "document" ? file.mimeType === "application/pdf"
              : true,
        );
        setSelectedAssets((current) => [
          ...current,
          ...compatible.filter((file) => !current.some((selected) => selected.id === file.id)),
        ]);
        if (compatible.length !== uploaded.length) {
          setMessage("Some uploaded files do not match this picker. They are saved in the library but were not selected.");
        }
      } else {
        setMessage(`${uploaded.length} ${uploaded.length === 1 ? "file" : "files"} uploaded or reused.`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The file upload failed.");
    } finally {
      setProgress(null);
      setBusy(false);
      if (uploadRef.current) uploadRef.current.value = "";
    }
  }

  async function replaceFile(file: MediaAsset, replacement: File | undefined) {
    if (!replacement) return;
    setBusy(true);
    setError("");
    setMessage("");
    setProgress({ file: replacement.name, percent: 0 });
    try {
      const result = await uploadFile(replacement, file.id);
      await loadFiles();
      setMessage(result.warning ?? `Replaced ${file.name}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The file could not be replaced.");
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  async function removeFile(file: MediaAsset) {
    if (file.usageCount) {
      setError(`This file is referenced by ${file.usageCount} content record${file.usageCount === 1 ? "" : "s"} and cannot be deleted.`);
      return;
    }
    if (file.provider !== "google-drive") {
      setError("This legacy file must be replaced with a Google Drive copy before its old storage record can be removed.");
      return;
    }
    if (!window.confirm(`Permanently delete “${file.name}” from Google Drive?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/files/${encodeURIComponent(file.id)}`, { method: "DELETE" });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "The file could not be deleted.");
      setMessage(`${file.name} was deleted.`);
      setPreviewId("");
      await loadFiles();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The file could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  async function saveMetadata(
    file: MediaAsset,
    alt: string,
    caption: string,
    title: string,
    description: string,
  ) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/files/${encodeURIComponent(file.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alt, caption, title, description }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "File details could not be saved.");
      setMessage("File details saved.");
      await loadFiles();
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "File details could not be saved.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl(file: MediaAsset) {
    try {
      await copyText(new URL(file.url, window.location.origin).href);
      setMessage("File URL copied.");
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not copy the file URL.");
    }
  }

  function chooseFile(file: MediaAsset) {
    if (file.provider !== "google-drive") {
      setError("Replace this legacy file with a Google Drive copy before using it in content.");
      return;
    }
    if (!multiSelect) {
      setSelectedAssets([file]);
      return;
    }
    setSelectedAssets((current) => current.some((selected) => selected.id === file.id)
      ? current.filter((selected) => selected.id !== file.id)
      : [...current, file]);
  }

  async function syncWithDrive() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/files/sync", { method: "POST" });
      const payload = await response.json() as {
        checked?: number;
        removed?: number;
        skippedReferenced?: number;
        errors?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "Could not sync with Google Drive.");
      await loadFiles();
      const parts = [
        `Checked ${payload.checked ?? 0} file${payload.checked === 1 ? "" : "s"}`,
        `${payload.removed ?? 0} removed`,
      ];
      if (payload.skippedReferenced) parts.push(`${payload.skippedReferenced} missing but still used by content`);
      if (payload.errors) parts.push(`${payload.errors} could not be checked`);
      setMessage(`Sync complete: ${parts.join(", ")}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sync with Google Drive.");
    } finally {
      setBusy(false);
    }
  }

  function confirmSelection() {
    if (!selectedAssets.length) return;
    if (multiSelect) onSelectMultiple?.(selectedAssets);
    else onSelect?.(selectedAssets[0]);
    setSelectedAssets([]);
    closePicker();
  }

  if (!active) return null;

  const selectedFiles = selectedAssets;
  const titleId = mode === "manage" ? "drive-media-library-title" : "drive-media-picker-title";
  const content = (
    <>
      {mode === "manage" && (
        <div className="media-library-header">
          <div className="media-library-heading">
            <span className="eyebrow">Storage management</span>
            <h2 id={titleId}>Google Drive file library</h2>
            <p>Upload, preview, organize, and reuse images and PDFs across the community site.</p>
          </div>
          <div className="media-library-header-actions" style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
            <button
              className="secondary-button"
              type="button"
              disabled={!providerConfigured || busy}
              onClick={() => void syncWithDrive()}
            >
              <RefreshCw size={15} /> Sync with Drive
            </button>
            <label className="media-upload-button primary-button">
              <Upload size={15} /> Upload files
              <input ref={uploadRef} type="file" accept={acceptedForSelection(mode, mediaType)} multiple disabled={!configured || busy} onChange={(event) => void uploadFiles(event.target.files)} />
            </label>
          </div>
        </div>
      )}

      {!providerConfigured && (
        <div className="media-config-notice" role="status">
          <Shield size={17} />
          <div><strong>Google Drive is not configured.</strong><span>Set the Google OAuth client values and token-encryption key on the server, then restart the app.</span></div>
        </div>
      )}
      {providerConfigured && !configured && (
        <div className="media-config-notice" role="status">
          <Shield size={17} />
          <div><strong>No enabled Google Drive account is ready.</strong><span>Connect or re-enable an account in the Google Drive accounts panel before uploading.</span></div>
        </div>
      )}

      {mode === "manage" && stats && (
        <div className="media-storage-overview" aria-label="Google Drive file library statistics">
          <article><span>Website files</span><strong>{stats.fileCount}</strong><small>{formatBytes(stats.totalBytes)} including generated thumbnails</small></article>
          <article><span>Images</span><strong>{stats.imageCount}</strong><small>{formatBytes(stats.imageBytes)} stored</small></article>
          <article><span>PDF documents</span><strong>{stats.pdfCount}</strong><small>{formatBytes(stats.pdfBytes)} stored</small></article>
          <article><span>Recorded activity</span><strong>{stats.uploads} / {stats.downloads}</strong><small>Uploads / app-mediated downloads</small></article>
        </div>
      )}

      {mode === "select" && (
        <div className="media-upload-options">
          <label>Upload category
            <select value={uploadCategory} onChange={(event) => setUploadCategory(event.target.value)} disabled={busy}>
              {categories.map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}
            </select>
          </label>
          <label>File access
            <select value={accessLevel} onChange={(event) => setAccessLevel(event.target.value as "public" | "private")} disabled={busy}>
              <option value="public">Public — use on published pages</option>
              <option value="private">Private — admin access only</option>
            </select>
          </label>
          <label className="media-upload-button secondary-button">
            <Upload size={15} /> Upload new
            <input ref={uploadRef} type="file" accept={acceptedForSelection(mode, mediaType)} multiple disabled={!configured || busy} onChange={(event) => void uploadFiles(event.target.files)} />
          </label>
        </div>
      )}
      {mode === "manage" && (
        <div className="media-upload-options">
          <label>New upload category
            <select value={uploadCategory} onChange={(event) => setUploadCategory(event.target.value)} disabled={busy}>
              {categories.map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}
            </select>
          </label>
          <label>New file access
            <select value={accessLevel} onChange={(event) => setAccessLevel(event.target.value as "public" | "private")} disabled={busy}>
              <option value="public">Public — use on published pages</option>
              <option value="private">Private — admin access only</option>
            </select>
          </label>
        </div>
      )}

      {progress && <div className="media-upload-progress" role="status"><span>Uploading {progress.file} · {progress.percent}%</span><progress max={100} value={progress.percent} /></div>}
      {message && <p className="form-success media-message" role="status">{message}</p>}
      {error && <p className="form-error media-message" role="alert">{error}</p>}

      <div className="media-library-filters">
        <label className="media-search"><Search size={16} /><span className="sr-only">Search files</span>
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search by file name" />
        </label>
        <label>Category
          <select value={filterCategory} onChange={(event) => { setFilterCategory(event.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {categories.map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}
          </select>
        </label>
        {mode === "manage" && accounts.length > 0 && (
          <label>Google account
            <select value={filterAccount} onChange={(event) => { setFilterAccount(event.target.value); setPage(1); }}>
              <option value="">All accounts</option>
              {accounts.map((account) => <option value={account.id} key={account.id}>{account.email}</option>)}
            </select>
          </label>
        )}
        {mode === "manage" && (
          <label>Type
            <select value={filterType} onChange={(event) => { setFilterType(event.target.value); setPage(1); }}>
              <option value="all">Images and PDFs</option>
              <option value="images">Images</option>
              <option value="pdfs">PDFs</option>
            </select>
          </label>
        )}
        {mode === "manage" && <span className="media-result-count">{loading ? "Updating…" : `${total} ${total === 1 ? "file" : "files"}`}</span>}
      </div>

      {!loading && files.length === 0 && (
        <div className="media-empty-state">
          <HardDrive size={25} />
          <strong>{configured ? "No files match these filters" : "Google Drive file library is empty"}</strong>
          <span>{configured ? "Upload an image or PDF, or adjust the search and category filters." : "Connect an authorized Google Drive account to securely store images and PDFs."}</span>
        </div>
      )}

      {!!files.length && (
        <div className="media-file-grid">
          {files.map((file) => {
            const isImage = file.mimeType.startsWith("image/");
            const isLegacy = file.provider !== "google-drive";
            const selected = selectedAssets.some((asset) => asset.id === file.id);
            return (
              <article className={`media-file-card${selected ? " is-selected" : ""}`} key={file.id}>
                <div className="media-file-preview">
                  {isImage && file.thumbnailUrl && !isLegacy
                    ? <Image src={file.thumbnailUrl} alt={file.alt || file.name} width={480} height={320} sizes="(max-width: 640px) 100vw, 33vw" unoptimized />
                    : <span className="media-file-icon">{isImage ? <ImageIcon size={28} /> : <FileText size={28} />}</span>}
                  <span className={`media-access-badge ${file.accessLevel}`}>{file.accessLevel === "public" ? "Public" : "Private"}</span>
                  {isLegacy && <span className="media-legacy-badge">Re-upload required</span>}
                </div>
                <div className="media-file-info">
                  <strong title={file.title || file.name}>{file.title || file.name}</strong>
                  {file.title && file.title !== file.name && <span>Filename: {file.name}</span>}
                  <span>{file.mimeType === "application/pdf" ? "PDF" : file.mimeType.replace("image/", "").toUpperCase()} · {formatBytes(file.sizeBytes)}</span>
                  <span>{categoryLabels[file.category] ?? file.category} · {formatDate(file.uploadedAt)}{file.pageCount ? ` · ${file.pageCount} pages` : ""}</span>
                  {mode === "manage" && file.accountEmail && <span>Drive account: {file.accountEmail}</span>}
                  {mode === "manage" && !!file.usageCount && <span className="media-usage">{file.usageCount} content reference{file.usageCount === 1 ? "" : "s"}</span>}
                </div>
                <div className="media-file-actions">
                  {mode === "select" ? (
                    <button className={`secondary-button media-select-action${selected ? " is-selected" : ""}`} type="button" aria-pressed={selected} disabled={isLegacy} title={isLegacy ? "Replace this legacy file with a Google Drive copy first." : undefined} onClick={() => chooseFile(file)}>
                      {selected ? <><Check size={14} /> Selected</> : "Select"}
                    </button>
                  ) : (
                    <>
                      <button className="secondary-button" type="button" onClick={() => setPreviewId(previewId === file.id ? "" : file.id)} aria-expanded={previewId === file.id}>Preview</button>
                      <button className="secondary-button" type="button" title="Copy file URL" aria-label={`Copy URL for ${file.name}`} onClick={() => void copyUrl(file)}><Copy size={14} /></button>
                      <label className="secondary-button media-replace-action" title="Replace file">
                        Replace<input type="file" accept={acceptedFiles} disabled={busy} onChange={(event) => void replaceFile(file, event.target.files?.[0])} />
                      </label>
                      <button className="danger-button" type="button" disabled={busy || !!file.usageCount || isLegacy} title={isLegacy ? "Replace this legacy file with a Google Drive copy first." : file.usageCount ? "Remove all content references before deleting." : "Delete file"} onClick={() => void removeFile(file)}><Trash2 size={14} /></button>
                    </>
                  )}
                </div>
                {mode === "manage" && previewId === file.id && (
                  <MediaFilePreview
                    key={`${file.id}-${file.title ?? ""}-${file.description ?? ""}-${file.alt ?? ""}-${file.caption ?? ""}`}
                    file={file}
                    isImage={isImage}
                    busy={busy}
                    onSave={saveMetadata}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="media-pagination" aria-label="File library pages">
          <button className="secondary-button" type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15} /> Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button className="secondary-button" type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next <ChevronRight size={15} /></button>
        </nav>
      )}

      {mode === "select" && (
        <div className="media-picker-footer">
          <span>{selectedFiles.length ? `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"} selected` : "Choose from the library or upload a file."}</span>
          <div>
            <button className="secondary-button" type="button" onClick={closePicker}>Cancel</button>
            <button className="primary-button" type="button" disabled={!selectedFiles.length} onClick={confirmSelection}>
              {multiSelect ? `Add ${selectedFiles.length} ${selectedFiles.length === 1 ? "file" : "files"}` : "Use selected file"}
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (mode === "manage") return <section className="media-library" aria-labelledby={titleId}>{content}</section>;
  return (
    <div className="media-picker-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closePicker(); }}>
      <section className="media-library media-picker" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="media-picker-title">
          <div><span className="eyebrow">Google Drive library</span><h2 id={titleId}>{mediaType === "image" ? "Choose images" : mediaType === "document" ? "Choose a PDF" : "Choose files"}</h2></div>
          <button className="secondary-button media-close-button" type="button" aria-label="Close file library" onClick={closePicker}><X size={17} /></button>
        </div>
        {content}
      </section>
    </div>
  );
}

function MediaFilePreview({
  file,
  isImage,
  busy,
  onSave,
}: {
  file: MediaAsset;
  isImage: boolean;
  busy: boolean;
  onSave: (
    file: MediaAsset,
    alt: string,
    caption: string,
    title: string,
    description: string,
  ) => Promise<boolean>;
}) {
  const [alt, setAlt] = useState(file.alt ?? "");
  const [caption, setCaption] = useState(file.caption ?? "");
  const [title, setTitle] = useState(file.title ?? file.name);
  const [description, setDescription] = useState(file.description ?? "");
  const [saved, setSaved] = useState(`${file.alt ?? ""}\n${file.caption ?? ""}\n${file.title ?? file.name}\n${file.description ?? ""}`);
  const current = `${alt}\n${caption}\n${title}\n${description}`;
  const isDirty = saved !== current;

  return (
    <div className="media-file-expanded">
      {file.provider !== "google-drive"
        ? <p className="media-preview-fallback">This legacy file must be replaced with a Google Drive copy before it can be previewed.</p>
        : isImage
        ? <Image className="media-expanded-image" src={file.url} alt={alt || file.name} width={file.imageWidth || 1200} height={file.imageHeight || 900} sizes="(max-width: 640px) 100vw, 60vw" unoptimized />
        : file.mimeType === "application/pdf"
          ? <GoogleDrivePdfPreview asset={file} title={title || file.name} />
          : <p className="media-preview-fallback">Preview is available for images and PDFs.</p>}
      {(isImage || file.mimeType === "application/pdf") && (
        <div className="media-file-metadata">
          <label>{isImage ? "Image title" : "Document title"}<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={240} /></label>
          {isImage && <label>Alternative text<input value={alt} onChange={(event) => setAlt(event.target.value)} maxLength={500} /></label>}
          <label>{isImage ? "Caption" : "Document description"}<textarea
            value={isImage ? caption : description}
            onChange={(event) => isImage ? setCaption(event.target.value) : setDescription(event.target.value)}
            maxLength={isImage ? 500 : 2000}
            rows={2}
          /></label>
          <button className="secondary-button" type="button" disabled={busy || !isDirty} onClick={() => {
            void onSave(file, alt, caption, title, description).then((success) => {
              if (success) setSaved(current);
            });
          }}>Save {isImage ? "image" : "document"} details</button>
        </div>
      )}
    </div>
  );
}
