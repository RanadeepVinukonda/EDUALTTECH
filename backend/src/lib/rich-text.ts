/**
 * Pure, dependency-free ProseMirror/Tiptap JSON validator, TOC extractor, and
 * XSS-safe HTML renderer. Safe inside Cloudflare Workers and standard Node.
 */

export interface TocHeading {
  id: string;
  text: string;
  level: number;
}

export interface RichTextNode {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: Array<{ type?: string; attrs?: Record<string, unknown> }>;
  text?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:" || parsed.protocol === "mailto:"
      ? trimmed
      : null;
  } catch {
    return null;
  }
}

function extractPlainText(node: RichTextNode | undefined): string {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractPlainText).join(" ");
}

function slugifyHeading(text: string, idx: number): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return slug ? `${slug}-${idx}` : `section-${idx}`;
}

export function processRichTextDoc(rawDoc: unknown): {
  richJson: RichTextNode;
  sanitizedHtml: string;
  toc: TocHeading[];
  wordCount: number;
  readingMinutes: number;
} {
  const doc: RichTextNode =
    rawDoc && typeof rawDoc === "object" && (rawDoc as RichTextNode).type === "doc"
      ? (rawDoc as RichTextNode)
      : { type: "doc", content: [] };

  const toc: TocHeading[] = [];
  let headingIdx = 0;

  function renderTextNode(node: RichTextNode): string {
    let out = escapeHtml(node.text ?? "");
    const marks = Array.isArray(node.marks) ? node.marks : [];
    for (const mark of marks) {
      if (mark.type === "bold" || mark.type === "strong") {
        out = `<strong>${out}</strong>`;
      } else if (mark.type === "italic" || mark.type === "em") {
        out = `<em>${out}</em>`;
      } else if (mark.type === "code") {
        out = `<code>${out}</code>`;
      } else if (mark.type === "strike") {
        out = `<s>${out}</s>`;
      } else if (mark.type === "underline") {
        out = `<u>${out}</u>`;
      } else if (mark.type === "link") {
        const href = sanitizeUrl(mark.attrs?.href);
        if (href) {
          out = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${out}</a>`;
        }
      }
    }
    return out;
  }

  function renderNode(node: RichTextNode): string {
    const children = Array.isArray(node.content) ? node.content.map(renderNode).join("") : "";
    switch (node.type) {
      case "doc":
        return children;
      case "paragraph":
        return `<p>${children || "<br />"}</p>`;
      case "text":
        return renderTextNode(node);
      case "hardBreak":
        return "<br />";
      case "heading": {
        const rawLevel = Number(node.attrs?.level ?? 2);
        const level = Number.isFinite(rawLevel) ? Math.min(4, Math.max(1, Math.round(rawLevel))) : 2;
        const plain = extractPlainText(node).trim();
        headingIdx += 1;
        const id = slugifyHeading(plain, headingIdx);
        if (plain) toc.push({ id, text: plain, level });
        return `<h${level} id="${escapeHtml(id)}">${children}</h${level}>`;
      }
      case "bulletList":
        return `<ul>${children}</ul>`;
      case "orderedList":
        return `<ol>${children}</ol>`;
      case "listItem":
        return `<li>${children}</li>`;
      case "blockquote": {
        const calloutTone = typeof node.attrs?.tone === "string" ? node.attrs.tone : "";
        const safeTone = ["info", "tip", "warning"].includes(calloutTone) ? ` data-callout="${calloutTone}"` : "";
        return `<blockquote${safeTone}>${children}</blockquote>`;
      }
      case "codeBlock": {
        const lang = typeof node.attrs?.language === "string"
          ? node.attrs.language.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24)
          : "";
        const plain = extractPlainText(node);
        return `<pre data-lang="${escapeHtml(lang || "code")}"><code>${escapeHtml(plain)}</code></pre>`;
      }
      case "horizontalRule":
        return "<hr />";
      case "image": {
        const src = sanitizeUrl(node.attrs?.src);
        if (!src) return "";
        const alt = typeof node.attrs?.alt === "string" ? escapeHtml(node.attrs.alt.slice(0, 200)) : "";
        return `<figure><img src="${escapeHtml(src)}" alt="${alt}" loading="lazy" />${alt ? `<figcaption>${alt}</figcaption>` : ""}</figure>`;
      }
      case "table":
        return `<div class="rich-table-wrap"><table>${children}</table></div>`;
      case "tableRow":
        return `<tr>${children}</tr>`;
      case "tableHeader":
        return `<th>${children}</th>`;
      case "tableCell":
        return `<td>${children}</td>`;
      default:
        return children;
    }
  }

  const sanitizedHtml = renderNode(doc);
  const plainText = extractPlainText(doc).trim();
  const words = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));

  return {
    richJson: doc,
    sanitizedHtml,
    toc,
    wordCount: words,
    readingMinutes,
  };
}
