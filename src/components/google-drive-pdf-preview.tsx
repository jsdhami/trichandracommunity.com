import type { MediaAsset } from "@/lib/content-model";

export function GoogleDrivePdfPreview({ asset, title }: { asset: MediaAsset; title: string }) {
  if (!asset.driveFileId) {
    return <p className="drive-document-fallback">This PDF is not linked to an accessible Google Drive file.</p>;
  }
  const isPublic = asset.accessLevel === "public";
  const previewUrl = isPublic
    ? `/api/files/${encodeURIComponent(asset.id)}/preview`
    : `/api/admin/files/${encodeURIComponent(asset.id)}/preview`;
  return (
    <section className="google-drive-pdf-preview" aria-label={`Google Drive PDF preview: ${title}`}>
      <iframe
        src={previewUrl}
        title={`Google Drive preview of ${title}`}
        loading="lazy"
        allow="fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </section>
  );
}
