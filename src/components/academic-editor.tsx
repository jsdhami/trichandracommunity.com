"use client";

import { Mathematics } from "@tiptap/extension-mathematics";
import ImageExtension from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import katex from "katex";
import "katex/contrib/mhchem";
import {
  ALargeSmall,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  BookOpenText,
  Bold,
  Captions,
  Code2,
  Columns2,
  Columns3,
  Heading,
  ImagePlus,
  Images,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  PanelTop,
  Quote,
  Rows2,
  Rows3,
  Sigma,
  SquareSigma,
  Strikethrough,
  TableCellsMerge,
  TableCellsSplit,
  Table2,
  Trash2,
  Type,
  Underline,
  Workflow,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Mark, mergeAttributes, Node, type JSONContent } from "@tiptap/core";
import type { CitationReference, MediaAsset } from "@/lib/content-model";
import { MediaLibrary } from "@/components/media-library";
import {
  academicFontFamilies,
  academicFontSizes,
  isAcademicFontFamily,
  isAcademicFontSize,
} from "@/lib/academic-formatting";

const emptyDocument: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

const AcademicImage = ImageExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fileId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-file-id"),
        renderHTML: (attributes) => attributes.fileId ? { "data-file-id": attributes.fileId } : {},
      },
      alignment: {
        default: "center",
        parseHTML: (element) => element.getAttribute("data-alignment") ?? "center",
        renderHTML: (attributes) => ({ "data-alignment": attributes.alignment }),
      },
    };
  },
});

const AcademicTextStyle = Mark.create({
  name: "textStyle",
  addAttributes() {
    return {
      fontFamily: {
        default: null,
        parseHTML: (element) => isAcademicFontFamily(element.style.fontFamily) ? element.style.fontFamily : null,
        renderHTML: (attributes) => isAcademicFontFamily(attributes.fontFamily)
          ? { style: `font-family: ${attributes.fontFamily}` }
          : {},
      },
      fontSize: {
        default: null,
        parseHTML: (element) => isAcademicFontSize(element.style.fontSize) ? element.style.fontSize : null,
        renderHTML: (attributes) => isAcademicFontSize(attributes.fontSize)
          ? { style: `font-size: ${attributes.fontSize}` }
          : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[style]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
});

const ImageGallery = Node.create({
  name: "imageGallery",
  group: "block",
  content: "image{2,20}",
  parseHTML() {
    return [{ tag: 'div[data-type="image-gallery"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "image-gallery", class: "academic-image-gallery" }), 0];
  },
});

const codeLanguages = [
  ["text", "Plain text"], ["python", "Python"], ["c", "C"], ["cpp", "C++"],
  ["java", "Java"], ["javascript", "JavaScript"], ["typescript", "TypeScript"],
  ["matlab", "MATLAB"], ["r", "R"], ["julia", "Julia"], ["sql", "SQL"],
  ["markdown", "Markdown"], ["bash", "Bash"], ["html", "HTML"], ["css", "CSS"],
  ["json", "JSON"], ["go", "Go"], ["rust", "Rust"], ["latex", "LaTeX"],
] as const;

const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4, 5, 6] },
    link: { openOnClick: false },
  }),
  AcademicTextStyle,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  TableKit.configure({
    table: { resizable: true, HTMLAttributes: { class: "academic-table" } },
  }),
  AcademicImage.configure({
    allowBase64: false,
    HTMLAttributes: { loading: "lazy" },
    resize: {
      enabled: true,
      directions: ["top-left", "top-right", "bottom-left", "bottom-right"],
      minWidth: 120,
      minHeight: 80,
      alwaysPreserveAspectRatio: true,
    },
  }),
  ImageGallery,
  Mathematics.configure({
    katexOptions: {
      throwOnError: false,
      trust: false,
      macros: { "\\R": "\\mathbb{R}", "\\N": "\\mathbb{N}" },
    },
  }),
];

type Props = {
  value: JSONContent | null;
  onChange: (content: JSONContent) => void;
  attachments: MediaAsset[];
  onAttachmentsChange: (attachments: MediaAsset[]) => void;
  references: CitationReference[];
  fileCategory: string;
  canManageMedia: boolean;
};

export function AcademicEditor({ value, onChange, attachments, onAttachmentsChange, references, fileCategory, canManageMedia }: Props) {
  const [dialog, setDialog] = useState<"inline-math" | "block-math" | "link" | "citation" | "image" | null>(null);
  const [equation, setEquation] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageCaption, setImageCaption] = useState("");
  const [citationIndex, setCitationIndex] = useState("0");
  const [citationStyle, setCitationStyle] = useState<"numbered" | "author-year">("numbered");
  const [dialogError, setDialogError] = useState("");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);
  const [selection, setSelection] = useState<{ from: number; to: number } | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: editorExtensions,
    content: value ?? emptyDocument,
    immediatelyRender: false,
    onUpdate: ({ editor: currentEditor }) => onChangeRef.current(currentEditor.getJSON()),
  });

  useEffect(() => {
    if (!editor) return;
    const next = value ?? emptyDocument;
    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(next)) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [editor, value]);

  const equationPreview = useMemo(() => {
    if (!equation.trim()) return "";
    try {
      return katex.renderToString(equation, {
        displayMode: dialog === "block-math",
        throwOnError: false,
        trust: false,
        macros: { "\\R": "\\mathbb{R}", "\\N": "\\mathbb{N}" },
      });
    } catch {
      return "";
    }
  }, [dialog, equation]);

  function toggleDialog(next: "inline-math" | "block-math" | "link" | "citation" | "image") {
    if (!editor) return;
    setSelection({ from: editor.state.selection.from, to: editor.state.selection.to });
    setDialogError("");
    setEquation("");
    setLinkUrl(editor.getAttributes("link").href ?? "");
    setImageAlt(editor.getAttributes("image").alt ?? "");
    setImageCaption(editor.getAttributes("image").title ?? "");
    setDialog(next);
  }

  function applyImageDetails() {
    if (!editor || !selection) return;
    editor.chain().focus().setNodeSelection(selection.from).updateAttributes("image", {
      alt: imageAlt.trim(),
      title: imageCaption.trim(),
    }).run();
    setDialog(null);
  }

  function insertCitation() {
    if (!editor || !references.length) return;
    const index = Number(citationIndex);
    const reference = references[index];
    if (!reference) return;
    const label = citationStyle === "numbered"
      ? `[${index + 1}]`
      : `(${reference.authors || reference.title}, ${reference.year})`;
    if (selection) editor.chain().focus().setTextSelection(selection).run();
    editor.chain().focus().insertContent({
      type: "text",
      text: label,
      marks: [{ type: "link", attrs: { href: `#reference-${index + 1}`, target: "_self" } }],
    }).run();
    setDialog(null);
  }

  function insertEquation() {
    if (!editor || !equation.trim()) return;
    if (selection) editor.chain().focus().setTextSelection(selection).run();
    if (dialog === "inline-math") editor.commands.insertInlineMath({ latex: equation.trim() });
    if (dialog === "block-math") editor.commands.insertBlockMath({ latex: equation.trim() });
    setDialog(null);
  }

  function applyLink() {
    if (!editor) return;
    let href = "";
    try {
      const parsed = new URL(linkUrl.trim());
      if (["https:", "http:", "mailto:"].includes(parsed.protocol)) href = parsed.href;
    } catch {
      setDialogError("Enter a valid http, https, or mailto link.");
      return;
    }
    if (!href) {
      setDialogError("Enter a valid http, https, or mailto link.");
      return;
    }
    if (selection) editor.chain().focus().setTextSelection(selection).run();
    editor.chain().focus().extendMarkRange("link").setLink({ href, target: "_blank", rel: "noopener noreferrer" }).run();
    setDialog(null);
  }

  function pickMediaAsset(asset: MediaAsset) {
    if (!editor) return;
    onAttachmentsChange(attachments.some((item) => item.id === asset.id) ? attachments : [...attachments, asset]);
    if (asset.mimeType.startsWith("image/")) {
      editor.chain().focus().insertContent({
        type: "image",
        attrs: {
          src: asset.thumbnailUrl ?? asset.url,
          alt: asset.alt || asset.name,
          title: asset.caption || asset.name,
          fileId: asset.id,
        },
      }).run();
    } else if (asset.accessLevel === "public") {
      editor.chain().focus().insertContent({
        type: "text",
        text: asset.name,
        marks: [{ type: "link", attrs: { href: asset.url } }],
      }).run();
    } else {
      editor.chain().focus().insertContent(asset.name).run();
    }
  }

  function pickGalleryAssets(assets: MediaAsset[]) {
    if (!editor || assets.length < 2) return;
    const images = assets.filter((asset) => asset.mimeType.startsWith("image/"));
    if (images.length < 2) return;
    onAttachmentsChange([
      ...attachments,
      ...images.filter((asset) => !attachments.some((current) => current.id === asset.id)),
    ]);
    editor.chain().focus().insertContent({
      type: "imageGallery",
      content: images.map((asset) => ({
        type: "image",
        attrs: {
          src: asset.thumbnailUrl ?? asset.url,
          fileId: asset.id,
          alt: asset.alt || asset.name,
          title: asset.caption || asset.name,
          alignment: "center",
        },
      })),
    }).run();
    setGalleryPickerOpen(false);
  }

  function toolbarAction(icon: ReactNode, title: string, action: () => void, active?: boolean, disabled = false) {
    return (
      <button
        className={`editor-tool${active ? " is-active" : ""}`}
        type="button"
        title={title}
        aria-label={title}
        aria-pressed={active}
        disabled={!editor || disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={action}
      >
        {icon}
      </button>
    );
  }

  const codeText = editor?.getText().trim().length ?? 0;
  const textStyle = editor?.getAttributes("textStyle") ?? {};
  const selectedFontFamily = isAcademicFontFamily(textStyle.fontFamily) ? textStyle.fontFamily : "";
  const selectedFontSize = isAcademicFontSize(textStyle.fontSize) ? textStyle.fontSize : "";

  return (
    <div className="academic-editor">
      <div className="editor-toolbar" role="toolbar" aria-label="Article formatting">
        <div className="editor-tool-group" role="group" aria-label="Text style">
          <label className="editor-heading-picker editor-select-control">
            <Heading size={14} aria-hidden="true" />
            <select
              aria-label="Block style"
              value={editor?.isActive("heading") ? String(editor.getAttributes("heading").level) : "paragraph"}
              disabled={!editor}
              onChange={(event) => {
                if (!editor) return;
                const level = Number(event.target.value);
                if (level) editor.chain().focus().toggleHeading({ level: level as 1 | 2 | 3 | 4 | 5 | 6 }).run();
                else editor.chain().focus().setParagraph().run();
              }}
            >
              <option value="paragraph">Paragraph</option>
              {[1, 2, 3, 4, 5, 6].map((level) => <option value={level} key={level}>Heading {level}</option>)}
            </select>
          </label>
          <label className="editor-heading-picker editor-select-control">
            <Type size={14} aria-hidden="true" />
            <select
              aria-label="Font family"
              title="Font family"
              value={selectedFontFamily}
              disabled={!editor}
              onChange={(event) => editor?.chain().focus().setMark("textStyle", { fontFamily: event.target.value || null }).run()}
            >
              <option value="">Typeface</option>
              {academicFontFamilies.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label className="editor-heading-picker editor-select-control editor-size-control">
            <ALargeSmall size={14} aria-hidden="true" />
            <select
              aria-label="Font size"
              title="Font size"
              value={selectedFontSize}
              disabled={!editor}
              onChange={(event) => editor?.chain().focus().setMark("textStyle", { fontSize: event.target.value || null }).run()}
            >
              <option value="">Size</option>
              {academicFontSizes.map((size) => <option value={size} key={size}>{size}</option>)}
            </select>
          </label>
        </div>
        <div className="editor-tool-group" role="group" aria-label="Text formatting">
          {toolbarAction(<Bold size={15} />, "Bold", () => editor?.chain().focus().toggleBold().run(), !!editor?.isActive("bold"))}
          {toolbarAction(<Italic size={15} />, "Italic", () => editor?.chain().focus().toggleItalic().run(), !!editor?.isActive("italic"))}
          {toolbarAction(<Underline size={15} />, "Underline", () => editor?.chain().focus().toggleUnderline().run(), !!editor?.isActive("underline"))}
          {toolbarAction(<Strikethrough size={15} />, "Strikethrough", () => editor?.chain().focus().toggleStrike().run(), !!editor?.isActive("strike"))}
        </div>
        <div className="editor-tool-group" role="group" aria-label="Paragraph">
          {toolbarAction(<List size={15} />, "Bulleted list", () => editor?.chain().focus().toggleBulletList().run(), !!editor?.isActive("bulletList"))}
          {toolbarAction(<ListOrdered size={15} />, "Numbered list", () => editor?.chain().focus().toggleOrderedList().run(), !!editor?.isActive("orderedList"))}
          {toolbarAction(<Quote size={15} />, "Blockquote", () => editor?.chain().focus().toggleBlockquote().run(), !!editor?.isActive("blockquote"))}
          {toolbarAction(<Minus size={15} />, "Horizontal separator", () => editor?.chain().focus().setHorizontalRule().run())}
          {toolbarAction(<AlignLeft size={15} />, "Align left", () => editor?.chain().focus().setTextAlign("left").run(), !!editor?.isActive({ textAlign: "left" }))}
          {toolbarAction(<AlignCenter size={15} />, "Align center", () => editor?.chain().focus().setTextAlign("center").run(), !!editor?.isActive({ textAlign: "center" }))}
          {toolbarAction(<AlignRight size={15} />, "Align right", () => editor?.chain().focus().setTextAlign("right").run(), !!editor?.isActive({ textAlign: "right" }))}
          {toolbarAction(<AlignJustify size={15} />, "Justify text", () => editor?.chain().focus().setTextAlign("justify").run(), !!editor?.isActive({ textAlign: "justify" }))}
        </div>
        <div className="editor-tool-group" role="group" aria-label="Links and references">
          {toolbarAction(<Link2 size={15} />, "Insert or edit link", () => toggleDialog("link"), !!editor?.isActive("link"))}
          {toolbarAction(<BookOpenText size={15} />, "Insert an academic citation", () => toggleDialog("citation"), undefined, !references.length)}
        </div>
        <div className="editor-tool-group" role="group" aria-label="Media & equations">
          {toolbarAction(<Captions size={15} />, "Edit selected image alternative text and caption", () => toggleDialog("image"), undefined, !editor?.isActive("image"))}
          <label className="editor-heading-picker editor-select-control">
            <AlignCenter size={14} aria-hidden="true" />
            <select
              aria-label="Image alignment"
              title="Image alignment"
              value={editor?.getAttributes("image").alignment ?? "center"}
              disabled={!editor?.isActive("image")}
              onChange={(event) => editor?.chain().focus().updateAttributes("image", { alignment: event.target.value }).run()}
            >
              <option value="left">Image left</option>
              <option value="center">Image center</option>
              <option value="right">Image right</option>
            </select>
          </label>
          {toolbarAction(<Sigma size={15} />, "Insert inline LaTeX equation", () => toggleDialog("inline-math"))}
          {toolbarAction(<SquareSigma size={15} />, "Insert display LaTeX equation", () => toggleDialog("block-math"))}
          {toolbarAction(
            <ImagePlus size={15} />,
            canManageMedia ? "Insert an image or PDF from the Google Drive library" : "Media permission is required to add an image or PDF",
            () => setMediaPickerOpen(true),
            undefined,
            !canManageMedia,
          )}
          {toolbarAction(
            <Images size={15} />,
            canManageMedia ? "Create an image gallery from the Google Drive library" : "Media permission is required to create a gallery",
            () => setGalleryPickerOpen(true),
            undefined,
            !canManageMedia,
          )}
        </div>
        <div className="editor-tool-group" role="group" aria-label="Code and diagrams">
          {toolbarAction(<Code2 size={15} />, "Insert or toggle code block", () => editor?.chain().focus().toggleCodeBlock().run(), !!editor?.isActive("codeBlock"))}
          <label className="editor-heading-picker editor-select-control">
            <Code2 size={14} aria-hidden="true" />
            <select
              aria-label="Code language"
              title="Code language"
              value={editor?.getAttributes("codeBlock").language ?? "text"}
              disabled={!editor}
              onChange={(event) => {
                if (!editor) return;
                if (!editor.isActive("codeBlock")) editor.chain().focus().toggleCodeBlock().run();
                editor.chain().focus().updateAttributes("codeBlock", { language: event.target.value }).run();
              }}
            >
              {codeLanguages.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              <option value="mermaid">Mermaid diagram</option>
            </select>
          </label>
          {toolbarAction(<Workflow size={15} />, "Insert a Mermaid diagram", () => editor?.chain().focus().setCodeBlock({ language: "mermaid" }).insertContent("flowchart TD\n  A[Start] --> B[End]").run())}
        </div>
        <div className="editor-tool-group" role="group" aria-label="Table editing">
          {toolbarAction(<Table2 size={15} />, "Insert table", () => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
          {toolbarAction(<Rows3 size={15} />, "Add table row", () => editor?.chain().focus().addRowAfter().run(), undefined, !editor?.isActive("table"))}
          {toolbarAction(<Columns3 size={15} />, "Add table column", () => editor?.chain().focus().addColumnAfter().run(), undefined, !editor?.isActive("table"))}
          {toolbarAction(<Rows2 size={15} />, "Delete table row", () => editor?.chain().focus().deleteRow().run(), undefined, !editor?.isActive("table"))}
          {toolbarAction(<Columns2 size={15} />, "Delete table column", () => editor?.chain().focus().deleteColumn().run(), undefined, !editor?.isActive("table"))}
          {toolbarAction(<PanelTop size={15} />, "Toggle table header row", () => editor?.chain().focus().toggleHeaderRow().run(), undefined, !editor?.isActive("table"))}
          {toolbarAction(<TableCellsMerge size={15} />, "Merge selected cells", () => editor?.chain().focus().mergeCells().run(), undefined, !editor?.isActive("table") || !editor.can().mergeCells())}
          {toolbarAction(<TableCellsSplit size={15} />, "Split selected table cell", () => editor?.chain().focus().splitCell().run(), undefined, !editor?.isActive("table") || !editor.can().splitCell())}
          {toolbarAction(<Trash2 size={15} />, "Delete table", () => editor?.chain().focus().deleteTable().run(), undefined, !editor?.isActive("table"))}
        </div>
      </div>
      <div className="editor-canvas">
        <EditorContent editor={editor} />
      </div>
      <div className="editor-footer">
        <span>Rich academic content · {codeText} characters</span>
        <span>Images and documents are stored in the server-managed Google Drive library.</span>
      </div>
      {dialog && (
        <div className="editor-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
          <section className="editor-dialog" role="dialog" aria-modal="true" aria-labelledby="editor-dialog-title">
            <div className="editor-dialog-heading">
              <div>
                <span className="eyebrow">{dialog === "link" ? "External reference" : dialog === "citation" ? "Academic reference" : dialog === "image" ? "Image accessibility" : "LaTeX"}</span>
                <h3 id="editor-dialog-title">{dialog === "link" ? "Add a hyperlink" : dialog === "citation" ? "Insert a citation" : dialog === "image" ? "Image details" : dialog === "inline-math" ? "Inline equation" : "Display equation"}</h3>
              </div>
              <button type="button" className="secondary-button" onClick={() => setDialog(null)}>Close</button>
            </div>
            {dialog === "link" ? (
              <label className="editor-dialog-field">Link URL<input type="url" value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://example.edu/resource" autoFocus /></label>
            ) : dialog === "citation" ? (
              <>
                <label className="editor-dialog-field">Reference
                  <select value={citationIndex} onChange={(event) => setCitationIndex(event.target.value)}>
                    {references.map((reference, index) => <option value={index} key={`${index}-${reference.title}`}>{reference.authors || "Unknown author"} · {reference.year || "n.d."} · {reference.title || "Untitled reference"}</option>)}
                  </select>
                </label>
                <label className="editor-dialog-field">Citation style
                  <select value={citationStyle} onChange={(event) => setCitationStyle(event.target.value as "numbered" | "author-year")}>
                    <option value="numbered">Numbered [1]</option>
                    <option value="author-year">Author–year (Author, Year)</option>
                  </select>
                </label>
              </>
            ) : dialog === "image" ? (
              <>
                <label className="editor-dialog-field">Alternative text<input value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} maxLength={500} autoFocus /></label>
                <label className="editor-dialog-field">Caption<textarea value={imageCaption} onChange={(event) => setImageCaption(event.target.value)} maxLength={500} rows={3} /></label>
              </>
            ) : (
              <>
                <label className="editor-dialog-field">LaTeX expression<textarea value={equation} onChange={(event) => setEquation(event.target.value)} rows={4} placeholder="\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}" autoFocus /></label>
                <div className="equation-preview" aria-live="polite">
                  {equationPreview
                    ? <div dangerouslySetInnerHTML={{ __html: equationPreview }} />
                    : <span>Enter a LaTeX expression to preview it.</span>}
                </div>
              </>
            )}
            {dialogError && <p className="form-error" role="alert">{dialogError}</p>}
            <div className="editor-dialog-actions">
              <button className="secondary-button" type="button" onClick={() => setDialog(null)}>Cancel</button>
              <button className="primary-button" type="button" onClick={dialog === "link" ? applyLink : dialog === "citation" ? insertCitation : dialog === "image" ? applyImageDetails : insertEquation}>
                {dialog === "link" ? "Apply link" : dialog === "citation" ? "Insert citation" : dialog === "image" ? "Save image details" : "Insert equation"}
              </button>
            </div>
          </section>
        </div>
      )}
      <MediaLibrary
        mode="select"
        open={mediaPickerOpen}
        defaultCategory={fileCategory}
        onClose={() => setMediaPickerOpen(false)}
        onSelect={pickMediaAsset}
      />
      <MediaLibrary
        mode="select"
        open={galleryPickerOpen}
        mediaType="image"
        multiSelect
        defaultCategory={fileCategory}
        onClose={() => setGalleryPickerOpen(false)}
        onSelect={() => undefined}
        onSelectMultiple={pickGalleryAssets}
      />
    </div>
  );
}
