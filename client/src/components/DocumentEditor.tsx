import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import { BubbleMenu, EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlertCircle,
  Bold,
  Check,
  ChevronLeft,
  Eye,
  Italic,
  LoaderCircle,
  Menu,
  RotateCcw,
  Share2,
  Trash2,
  Underline as UnderlineIcon,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { DocumentDetail } from "../api/types";
import { useDocumentAutosave } from "../hooks/useDocumentAutosave";
import { EditorToolbar } from "./EditorToolbar";

function SaveIndicator({
  status,
  onRetry,
}: {
  status: "saved" | "unsaved" | "saving" | "error";
  onRetry: () => void;
}) {
  if (status === "saving")
    return (
      <span className="save-status saving">
        <LoaderCircle className="spin" size={15} />
        Saving…
      </span>
    );
  if (status === "unsaved")
    return (
      <span className="save-status unsaved">
        <span className="status-dot" />
        Unsaved
      </span>
    );
  if (status === "error")
    return (
      <button type="button" className="save-status error" onClick={onRetry}>
        <AlertCircle size={15} />
        Error — Retry
        <RotateCcw size={13} />
      </button>
    );
  return (
    <span className="save-status saved" role="status">
      <Check size={15} />
      Saved
    </span>
  );
}

export function DocumentEditor({
  document,
  onHome,
  onMenu,
  onShare,
  onDelete,
  onSaved,
  onRegisterFlush,
}: {
  document: DocumentDetail;
  onHome: () => void;
  onMenu: () => void;
  onShare: () => void;
  onDelete: () => void;
  onSaved: (documentId: string) => void;
  onRegisterFlush: (flush: (() => Promise<void>) | null) => void;
}) {
  const canEdit = document.accessRole !== "viewer";
  const { title, setTitle, setContent, status, flush } = useDocumentAutosave(
    document.id,
    document.title,
    document.contentHtml,
    canEdit,
    onSaved,
  );
  const [, setVersion] = useState(0);
  useEffect(() => {
    onRegisterFlush(flush);
    return () => onRegisterFlush(null);
  }, [flush, onRegisterFlush]);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      Placeholder.configure({ placeholder: "Start writing…" }),
    ],
    content: document.contentHtml,
    editable: canEdit,
    onUpdate: ({ editor: current }) => setContent(current.getHTML()),
    onTransaction: () => setVersion((value) => value + 1),
    editorProps: {
      attributes: {
        class: "editor-content",
        "aria-label": canEdit ? "Document content" : "Read-only document content",
      },
    },
  });
  const text = editor?.getText({ blockSeparator: " " }).trim() ?? "";
  const counts = { words: text ? text.split(/\s+/).length : 0, characters: text.length };

  return (
    <main className="editor-view" id="main-content">
      <header className="editor-topbar">
        <div className="editor-title-group">
          <button
            type="button"
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            onClick={onMenu}
          >
            <Menu size={20} />
          </button>
          <button
            type="button"
            className="icon-button desktop-home"
            aria-label="Back to workspace"
            onClick={onHome}
          >
            <ChevronLeft size={21} />
          </button>
          <div>
            <label className="visually-hidden" htmlFor="document-title">
              Document title
            </label>
            <input
              id="document-title"
              className="title-input"
              value={title}
              readOnly={!canEdit}
              maxLength={200}
              required
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => {
                if (!title.trim()) setTitle(document.title);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
            <div className={`ownership-label ${document.accessRole}`}>
              {document.accessRole === "owner" ? (
                <>
                  <span className="owner-dot" />
                  Owned by you
                </>
              ) : (
                <>
                  <Eye size={12} />
                  Shared by {document.owner.name} ·{" "}
                  {document.accessRole === "editor" ? "Can edit" : "View only"}
                </>
              )}
            </div>
          </div>
        </div>
        <div className="editor-actions">
          {canEdit && <SaveIndicator status={status} onRetry={() => void flush()} />}
          {document.accessRole === "owner" && (
            <>
              <button
                type="button"
                className="button button-secondary share-button"
                onClick={onShare}
              >
                <Share2 size={16} />
                Share
                {document.shares.length > 0 && (
                  <span className="share-count">{document.shares.length}</span>
                )}
              </button>
              <button
                type="button"
                className="icon-button delete-button"
                aria-label="Delete document"
                title="Delete document"
                onClick={onDelete}
              >
                <Trash2 size={18} />
              </button>
            </>
          )}
        </div>
      </header>
      {canEdit && editor ? (
        <EditorToolbar editor={editor} />
      ) : (
        <div className="view-only-banner">
          <Eye size={17} />
          <span>
            <strong>View only</strong> — Ask {document.owner.name} for edit access
          </span>
          <Users size={16} />
        </div>
      )}
      <div className="editor-scroll">
        <article className={`document-paper ${!canEdit ? "read-only" : ""}`}>
          {editor && (
            <>
              {canEdit && (
                <BubbleMenu editor={editor} className="bubble-menu">
                  <button
                    type="button"
                    aria-label="Bold selected text"
                    onMouseDown={(event) => event.preventDefault()}
                    className={editor.isActive("bold") ? "active" : ""}
                    onClick={() => editor.chain().focus().toggleBold().run()}
                  >
                    <Bold size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Italic selected text"
                    onMouseDown={(event) => event.preventDefault()}
                    className={editor.isActive("italic") ? "active" : ""}
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                  >
                    <Italic size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Underline selected text"
                    onMouseDown={(event) => event.preventDefault()}
                    className={editor.isActive("underline") ? "active" : ""}
                    onClick={() => editor.chain().focus().toggleUnderline().run()}
                  >
                    <UnderlineIcon size={16} />
                  </button>
                </BubbleMenu>
              )}
              <EditorContent editor={editor} />
            </>
          )}
        </article>
      </div>
      <footer className="editor-footer">
        <span>
          {counts.words} word{counts.words === 1 ? "" : "s"}
          <span className="footer-separator">·</span>
          {counts.characters} characters
        </span>
        {canEdit ? (
          <span>
            <kbd>⌘</kbd>
            <kbd>S</kbd> to save<span className="footer-separator">·</span>Changes save
            automatically
          </span>
        ) : (
          <span>Read-only document</span>
        )}
      </footer>
    </main>
  );
}
