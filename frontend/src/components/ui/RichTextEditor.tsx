"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import Placeholder from "@tiptap/extension-placeholder";
import FormatBold from "@mui/icons-material/FormatBold";
import FormatItalic from "@mui/icons-material/FormatItalic";
import FormatListBulleted from "@mui/icons-material/FormatListBulleted";
import FormatListNumbered from "@mui/icons-material/FormatListNumbered";
import FormatQuote from "@mui/icons-material/FormatQuote";
import Code from "@mui/icons-material/Code";
import ImageOutlined from "@mui/icons-material/ImageOutlined";
import LinkIcon from "@mui/icons-material/Link";
import TableChartOutlined from "@mui/icons-material/TableChartOutlined";
import Visibility from "@mui/icons-material/Visibility";
import Edit from "@mui/icons-material/Edit";
import { cn } from "@/lib/cn";
import { buttonClass } from "@/components/ui/Button";

export interface RichTextEditorProps {
  initialJson?: Record<string, unknown> | null;
  fallbackText?: string | null;
  onChange: (docJson: Record<string, unknown>) => void;
  onAutosave?: (docJson: Record<string, unknown>) => Promise<void>;
  lastAutosavedAt?: string | null;
  placeholder?: string;
}

function toInitialDoc(
  initialJson?: Record<string, unknown> | null,
  fallbackText?: string | null,
): Record<string, unknown> {
  if (initialJson && initialJson.type === "doc") return initialJson;
  if (fallbackText && fallbackText.trim()) {
    const paragraphs = fallbackText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((text) => ({ type: "paragraph", content: [{ type: "text", text }] }));
    return { type: "doc", content: paragraphs.length ? paragraphs : [{ type: "paragraph" }] };
  }
  return { type: "doc", content: [{ type: "paragraph" }] };
}

export default function RichTextEditor({
  initialJson,
  fallbackText,
  onChange,
  onAutosave,
  lastAutosavedAt,
  placeholder = "Write structured educational reading material with headings, tables, code blocks, callouts, and equations…",
}: RichTextEditorProps) {
  const [previewMode, setPreviewMode] = useState(false);
  const [linkPrompt, setLinkPrompt] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [imgPrompt, setImgPrompt] = useState(false);
  const [imgUrl, setImgUrl] = useState("");
  const [imgAlt, setImgAlt] = useState("");
  const [autosaveStatus, setAutosaveStatus] = useState<string>(lastAutosavedAt ? "Saved" : "");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      Link.configure({ openOnClick: false, autolink: true }),
      Image,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder }),
    ],
    content: toInitialDoc(initialJson, fallbackText),
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON() as Record<string, unknown>;
      onChange(json);
      if (onAutosave) {
        if (timerRef.current) clearTimeout(timerRef.current);
        setAutosaveStatus("Saving draft…");
        timerRef.current = setTimeout(async () => {
          try {
            await onAutosave(json);
            setAutosaveStatus(`Autosaved ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
          } catch {
            setAutosaveStatus("Autosave pending");
          }
        }, 1600);
      }
    },
  });

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!editor) return null;

  const toolCls = (active = false) =>
    cn(
      "inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2 text-xs font-semibold transition",
      active ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "text-ink-600 hover:bg-slate-100",
    );

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/20">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-2.5 py-2">
        <button type="button" className={toolCls(editor.isActive("heading", { level: 2 }))} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          H2
        </button>
        <button type="button" className={toolCls(editor.isActive("heading", { level: 3 }))} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          H3
        </button>
        <button type="button" aria-label="Bold" className={toolCls(editor.isActive("bold"))} onClick={() => editor.chain().focus().toggleBold().run()}>
          <FormatBold fontSize="small" />
        </button>
        <button type="button" aria-label="Italic" className={toolCls(editor.isActive("italic"))} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <FormatItalic fontSize="small" />
        </button>
        <button type="button" aria-label="Bullet list" className={toolCls(editor.isActive("bulletList"))} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <FormatListBulleted fontSize="small" />
        </button>
        <button type="button" aria-label="Ordered list" className={toolCls(editor.isActive("orderedList"))} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <FormatListNumbered fontSize="small" />
        </button>
        <button type="button" aria-label="Callout / Quote" className={toolCls(editor.isActive("blockquote"))} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          <FormatQuote fontSize="small" />
        </button>
        <button type="button" aria-label="Code block" className={toolCls(editor.isActive("codeBlock"))} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
          <Code fontSize="small" />
        </button>
        <button
          type="button"
          aria-label="Insert table"
          className={toolCls(editor.isActive("table"))}
          onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          <TableChartOutlined fontSize="small" />
        </button>
        <button
          type="button"
          aria-label="Insert link"
          className={toolCls(linkPrompt || editor.isActive("link"))}
          onClick={() => {
            setImgPrompt(false);
            setLinkPrompt((v) => !v);
          }}
        >
          <LinkIcon fontSize="small" />
        </button>
        <button
          type="button"
          aria-label="Insert image"
          className={toolCls(imgPrompt)}
          onClick={() => {
            setLinkPrompt(false);
            setImgPrompt((v) => !v);
          }}
        >
          <ImageOutlined fontSize="small" />
        </button>

        <div className="ml-auto flex items-center gap-2">
          {autosaveStatus && <span className="hidden text-[11px] text-slate-500 sm:inline">{autosaveStatus}</span>}
          <button
            type="button"
            className={buttonClass(previewMode ? "primary" : "ghost", "sm", "gap-1 text-xs")}
            onClick={() => setPreviewMode((p) => !p)}
          >
            {previewMode ? <Edit fontSize="inherit" /> : <Visibility fontSize="inherit" />}
            {previewMode ? "Edit" : "Preview"}
          </button>
        </div>
      </div>

      {linkPrompt && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-3 py-2">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://…"
            className="min-w-[14rem] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            className={buttonClass("primary", "sm")}
            onClick={() => {
              if (linkUrl.trim()) editor.chain().focus().setLink({ href: linkUrl.trim() }).run();
              setLinkUrl("");
              setLinkPrompt(false);
            }}
          >
            Apply link
          </button>
          <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setLinkPrompt(false)}>
            Cancel
          </button>
        </div>
      )}

      {imgPrompt && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-3 py-2">
          <input
            type="url"
            value={imgUrl}
            onChange={(e) => setImgUrl(e.target.value)}
            placeholder="Image https:// URL…"
            className="min-w-[12rem] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
          <input
            type="text"
            value={imgAlt}
            onChange={(e) => setImgAlt(e.target.value)}
            placeholder="Caption / alt text"
            className="min-w-[10rem] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            className={buttonClass("primary", "sm")}
            onClick={() => {
              if (imgUrl.trim()) editor.chain().focus().setImage({ src: imgUrl.trim(), alt: imgAlt.trim() }).run();
              setImgUrl("");
              setImgAlt("");
              setImgPrompt(false);
            }}
          >
            Insert image
          </button>
          <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setImgPrompt(false)}>
            Cancel
          </button>
        </div>
      )}

      {previewMode ? (
        <div className="richtext-body min-h-[18rem] max-w-[74ch] px-5 py-4 text-sm leading-relaxed text-ink-800">
          <div dangerouslySetInnerHTML={{ __html: editor.getHTML() }} />
        </div>
      ) : (
        <EditorContent
          editor={editor}
          className="richtext-body min-h-[18rem] px-4 py-3 text-sm leading-relaxed text-ink-900 [&_.ProseMirror]:min-h-[16rem] [&_.ProseMirror]:outline-none [&_.ProseMirror_table]:w-full [&_.ProseMirror_table]:border-collapse [&_.ProseMirror_td]:border [&_.ProseMirror_td]:border-slate-300 [&_.ProseMirror_td]:p-2 [&_.ProseMirror_th]:border [&_.ProseMirror_th]:border-slate-300 [&_.ProseMirror_th]:bg-slate-100 [&_.ProseMirror_th]:p-2"
        />
      )}
    </div>
  );
}
