import { ExternalLink, FileText } from "lucide-react";
import type { MediaAsset } from "@/lib/content-model";
import { GoogleDrivePdfPreview } from "@/components/google-drive-pdf-preview";

export function DriveDocument({ asset }: { asset: MediaAsset }) {
  const isPdf = asset.mimeType === "application/pdf";
  const title = asset.title || asset.name;

  return (
    <section className="drive-document" aria-label={`Attachment: ${title}`}>
      <div className="drive-document-heading">
        <div className="drive-document-title">
          <span className="drive-document-icon" aria-hidden="true"><FileText size={18} /></span>
          <div><strong>{title}</strong><span>{isPdf ? "PDF document" : asset.mimeType} · {(asset.sizeBytes / 1024 / 1024).toFixed(1)} MB</span></div>
        </div>
        {!isPdf && <div className="drive-document-actions">
          <a className="secondary-button" href={asset.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Open in new tab</a>
        </div>}
      </div>
      {isPdf
        ? <GoogleDrivePdfPreview asset={asset} title={title} />
        : <p className="drive-document-fallback">This file is stored in Google Drive. Use Open in new tab to view it.</p>}
    </section>
  );
}
