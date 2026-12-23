import { codeToHtml } from "shiki";
import katex from "katex";
import "katex/contrib/mhchem";
import type { ReactNode } from "react";
import type { JSONContent } from "@tiptap/core";
import { CopyCodeButton, MermaidDiagram } from "@/components/academic-media";
import { isAcademicFontFamily, isAcademicFontSize } from "@/lib/academic-formatting";

export type ArticleHeading = { id: string; level: number; text: string };

function nodeText(node: JSONContent): string {
  const text = node.text ?? "";
  const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
  return [text, latex, ...(node.content ?? []).map(nodeText)].filter(Boolean).join(" ");
}

function headingId(text: string) {
  return text.toLocaleLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "") || "section";
}

function getHeadingMap(document: JSONContent) {
  const ids = new Map<JSONContent, string>();
  const figureNumbers = new Map<JSONContent, number>();
  const headings: ArticleHeading[] = [];
  const counts = new Map<string, number>();
  let figureCount = 0;

  function visit(node: JSONContent) {
    if (node.type === "heading") {
      const text = nodeText(node).trim();
      const base = headingId(text);
      const count = counts.get(base) ?? 0;
      counts.set(base, count + 1);
      const id = count ? `${base}-${count + 1}` : base;
      ids.set(node, id);
      headings.push({ id, level: Number(node.attrs?.level) || 2, text });
    }
    if (node.type === "image") figureNumbers.set(node, ++figureCount);
    node.content?.forEach(visit);
  }

  visit(document);
  return { ids, headings, figureNumbers };
}

export function getArticleHeadings(document: JSONContent) {
  return getHeadingMap(document).headings;
}

export function getArticlePlainText(document: JSONContent) {
  return nodeText(document).replace(/\s+/g, " ").trim();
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

function renderMath(latex: string, displayMode: boolean) {
  try {
    return katex.renderToString(latex, { displayMode, throwOnError: false, trust: false });
  } catch {
    return "";
  }
}

const languageAliases: Record<string, string> = {
  c: "c",
  cpp: "cpp",
  "c++": "cpp",
  csharp: "csharp",
  cs: "csharp",
  java: "java",
  javascript: "javascript",
  js: "javascript",
  typescript: "typescript",
  ts: "typescript",
  python: "python",
  py: "python",
  matlab: "matlab",
  r: "r",
  julia: "julia",
  go: "go",
  rust: "rust",
  sql: "sql",
  json: "json",
  html: "html",
  css: "css",
  bash: "bash",
  sh: "bash",
  markdown: "markdown",
  md: "markdown",
  php: "php",
  ruby: "ruby",
  latex: "latex",
  text: "text",
  plaintext: "text",
};

function textContent(node: JSONContent): string {
  return [node.text ?? "", ...(node.content ?? []).map(textContent)].join("");
}

function safeImageSource(value: unknown) {
  if (typeof value !== "string") return "";
  return /^\/api\/(?:admin\/)?files\/[0-9a-f-]{36}\/download\?inline=1(?:&thumbnail=1)?$/i.test(value)
    ? value
    : "";
}

async function renderNode(
  node: JSONContent,
  key: string,
  headingIds: Map<JSONContent, string>,
  figureNumbers: Map<JSONContent, number>,
): Promise<ReactNode> {
  if (node.type === "text") {
    let content: ReactNode = node.text ?? "";
    for (const [index, mark] of (node.marks ?? []).entries()) {
      if (mark.type === "bold") content = <strong key={`${key}-b${index}`}>{content}</strong>;
      else if (mark.type === "italic") content = <em key={`${key}-i${index}`}>{content}</em>;
      else if (mark.type === "strike") content = <s key={`${key}-s${index}`}>{content}</s>;
      else if (mark.type === "underline") content = <u key={`${key}-u${index}`}>{content}</u>;
      else if (mark.type === "code") content = <code key={`${key}-c${index}`}>{content}</code>;
      else if (mark.type === "textStyle") {
        const fontFamily = isAcademicFontFamily(mark.attrs?.fontFamily) ? mark.attrs.fontFamily : undefined;
        const fontSize = isAcademicFontSize(mark.attrs?.fontSize) ? mark.attrs.fontSize : undefined;
        if (fontFamily || fontSize) {
          content = <span key={`${key}-style${index}`} style={{ fontFamily, fontSize }}>{content}</span>;
        }
      } else if (mark.type === "link") {
        const href = safeHref(mark.attrs?.href);
        if (href) content = <a key={`${key}-a${index}`} href={href} target={href.startsWith("#") ? undefined : "_blank"} rel={href.startsWith("#") ? undefined : "noopener noreferrer"}>{content}</a>;
      }
    }
    return <span key={key}>{content}</span>;
  }

  const children = await Promise.all((node.content ?? []).map((child, index) =>
    renderNode(child, `${key}-${index}`, headingIds, figureNumbers),
  ));
  const align = node.attrs?.textAlign;
  const style = align === "left" || align === "center" || align === "right" || align === "justify"
    ? { textAlign: align }
    : undefined;

  switch (node.type) {
    case "doc": return <>{children}</>;
    case "paragraph": return <p key={key} style={style}>{children}</p>;
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 2));
      const Tag = `h${level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
      return <Tag key={key} id={headingIds.get(node)} style={style}>{children}</Tag>;
    }
    case "blockquote": return <blockquote key={key}>{children}</blockquote>;
    case "bulletList": return <ul key={key}>{children}</ul>;
    case "orderedList": return <ol key={key}>{children}</ol>;
    case "listItem": return <li key={key}>{children}</li>;
    case "horizontalRule": return <hr key={key} />;
    case "hardBreak": return <br key={key} />;
    case "inlineMath": {
      const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
      return <span className="academic-math-inline" key={key} dangerouslySetInnerHTML={{ __html: renderMath(latex, false) }} />;
    }
    case "blockMath": {
      const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
      return <div className="academic-math-block" key={key} dangerouslySetInnerHTML={{ __html: renderMath(latex, true) }} />;
    }
    case "image": {
      const src = safeImageSource(node.attrs?.src);
      if (!src) return null;
      const figureNumber = figureNumbers.get(node) ?? 0;
      const title = typeof node.attrs?.title === "string" ? node.attrs.title : "";
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
      const alignment = node.attrs?.alignment === "left" || node.attrs?.alignment === "right" ? node.attrs.alignment : "center";
      const width = Number(node.attrs?.width);
      const height = Number(node.attrs?.height);
      return (
        <figure className={`academic-figure align-${alignment}`} key={key}>
          <img
            src={src}
            alt={alt}
            title={title || undefined}
            loading="lazy"
            style={{
              ...(Number.isInteger(width) && width > 0 ? { width } : {}),
              ...(Number.isInteger(height) && height > 0 ? { height } : {}),
            }}
          />
          {title && <figcaption>Figure {figureNumber}. {title}</figcaption>}
        </figure>
      );
    }
    case "codeBlock": {
      const code = textContent(node);
      const sourceLanguage = typeof node.attrs?.language === "string" ? node.attrs.language.toLowerCase() : "";
      if (sourceLanguage === "mermaid") {
        return <figure className="academic-code academic-diagram" key={key}><figcaption>Diagram <CopyCodeButton code={code} /></figcaption><MermaidDiagram source={code} /></figure>;
      }
      const language = languageAliases[sourceLanguage] ?? "";
      if (!language) return <figure className="academic-code" key={key}><figcaption>{sourceLanguage || "Code"} <CopyCodeButton code={code} /></figcaption><pre><code>{code}</code></pre></figure>;
      try {
        const html = await codeToHtml(code, { lang: language, theme: "github-light" });
        return <figure className="academic-code" key={key}><figcaption>{sourceLanguage} <CopyCodeButton code={code} /></figcaption><div dangerouslySetInnerHTML={{ __html: html }} /></figure>;
      } catch (error) {
        console.error("Could not highlight an academic code block.", error instanceof Error ? error.message : "Unexpected error");
        return <figure className="academic-code" key={key}><figcaption>{sourceLanguage} <CopyCodeButton code={code} /></figcaption><pre><code>{code}</code></pre></figure>;
      }
    }
    case "imageGallery": return <div className="academic-image-gallery" key={key}>{children}</div>;
    case "table": return <div className="academic-table-scroll" key={key}><table><tbody>{children}</tbody></table></div>;
    case "tableRow": return <tr key={key}>{children}</tr>;
    case "tableHeader":
    case "tableCell": {
      const Cell = node.type === "tableHeader" ? "th" : "td";
      const colSpan = Number(node.attrs?.colspan);
      const rowSpan = Number(node.attrs?.rowspan);
      return <Cell key={key} colSpan={Number.isInteger(colSpan) && colSpan > 1 ? colSpan : undefined} rowSpan={Number.isInteger(rowSpan) && rowSpan > 1 ? rowSpan : undefined}>{children}</Cell>;
    }
    default: return <>{children}</>;
  }
}

export async function AcademicContent({ document }: { document: JSONContent }) {
  const { ids, figureNumbers } = getHeadingMap(document);
  return <div className="academic-content">{await renderNode(document, "article", ids, figureNumbers)}</div>;
}
