import { FilePlus2, FileText, Upload, Users } from "lucide-react";
import type { DocumentListItem, DocumentLists, User } from "../api/types";
import { Avatar } from "./Avatar";

export function relativeTime(value: string): string {
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(seconds) < 60) return formatter.format(seconds, "second");
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  return formatter.format(Math.round(hours / 24), "day");
}

function DocumentCard({
  document,
  onOpen,
}: {
  document: DocumentListItem;
  onOpen: (id: string) => void;
}) {
  return (
    <li>
      <button type="button" className="document-card" onClick={() => onOpen(document.id)}>
        <span className="document-card-top">
          <span className="document-icon">
            <FileText size={21} />
          </span>
          <span className={`role-badge ${document.accessRole}`}>
            {document.accessRole === "owner"
              ? "Owner"
              : document.accessRole === "editor"
                ? "Can edit"
                : "View only"}
          </span>
        </span>
        <strong>{document.title}</strong>
        <p>{document.contentPreview || "A blank page, ready for your ideas."}</p>
        <span className="document-card-meta">
          <span>
            {document.accessRole === "owner"
              ? document.shareCount + " collaborator" + (document.shareCount === 1 ? "" : "s")
              : "Shared by " + document.owner.name.split(" ")[0]}
          </span>
          <span>{relativeTime(document.updatedAt)}</span>
        </span>
      </button>
    </li>
  );
}

export function HomeView({
  user,
  documents,
  onOpen,
  onCreate,
  onImport,
  onImportFile,
}: {
  user: User;
  documents: DocumentLists;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onImport: () => void;
  onImportFile: (file: File) => void;
}) {
  const firstName = user.name.split(" ")[0];
  return (
    <main className="home-view" id="main-content">
      <header className="home-header">
        <div>
          <p className="eyebrow">Your workspace</p>
          <h1>Good to see you, {firstName}.</h1>
          <p>Pick up a thought, or start something new.</p>
        </div>
        <button type="button" className="button button-primary" onClick={onCreate}>
          <FilePlus2 size={18} />
          New document
        </button>
      </header>
      <section className="quick-actions" aria-label="Quick actions">
        <button type="button" onClick={onCreate}>
          <span className="quick-icon purple">
            <FilePlus2 size={22} />
          </span>
          <span>
            <strong>Start with a blank page</strong>
            <small>Create a rich-text document</small>
          </span>
        </button>
        <button type="button" onClick={onImport}>
          <span className="quick-icon green">
            <Upload size={22} />
          </span>
          <span>
            <strong>Bring in your work</strong>
            <small>Import .txt, .md, or .docx</small>
          </span>
        </button>
      </section>
      <section
        className="drop-zone"
        aria-label="File import drop zone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files[0];
          if (file) onImportFile(file);
        }}
      >
        <Upload size={22} />
        <div>
          <strong>Drop a file to make it editable</strong>
          <p>.txt, .md, or .docx · up to 2 MB</p>
        </div>
        <button type="button" className="button button-secondary" onClick={onImport}>
          Browse files
        </button>
      </section>
      {documents.owned.length === 0 && documents.sharedWithMe.length === 0 ? (
        <section className="empty-state">
          <span>
            <FileText size={29} />
          </span>
          <h2>Your next idea belongs here</h2>
          <p>Create a document or import existing work to get started.</p>
          <button type="button" className="button button-primary" onClick={onCreate}>
            Create your first document
          </button>
        </section>
      ) : (
        <div className="home-sections">
          <section className="document-section">
            <div className="section-heading">
              <h2>Owned by me</h2>
              <span>{documents.owned.length}</span>
            </div>
            <ul className="document-grid">
              {documents.owned.map((document) => (
                <DocumentCard key={document.id} document={document} onOpen={onOpen} />
              ))}
            </ul>
          </section>
          <section className="document-section">
            <div className="section-heading">
              <h2>
                <Users size={19} />
                Shared with me
              </h2>
              <span>{documents.sharedWithMe.length}</span>
            </div>
            {documents.sharedWithMe.length ? (
              <ul className="document-grid">
                {documents.sharedWithMe.map((document) => (
                  <DocumentCard key={document.id} document={document} onOpen={onOpen} />
                ))}
              </ul>
            ) : (
              <div className="shared-empty">
                <Avatar user={user} />
                <p>Documents teammates share with you will appear here.</p>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
