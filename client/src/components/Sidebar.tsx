import {
  ChevronDown,
  FileText,
  LogOut,
  Moon,
  Plus,
  Search,
  Sun,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { DocumentListItem, DocumentLists, User } from "../api/types";
import { Avatar } from "./Avatar";

function DocumentLink({
  document,
  active,
  onOpen,
}: {
  document: DocumentListItem;
  active: boolean;
  onOpen: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        className={`sidebar-document ${active ? "active" : ""}`}
        onClick={() => onOpen(document.id)}
      >
        <FileText size={16} />
        <span>{document.title}</span>
        {document.accessRole === "owner" && document.shareCount > 0 && (
          <span className="count-pill">
            <Users size={12} />
            {document.shareCount}
          </span>
        )}
        {document.accessRole !== "owner" && (
          <span className={`mini-role ${document.accessRole}`}>
            {document.accessRole === "editor" ? "Edit" : "View"}
          </span>
        )}
      </button>
    </li>
  );
}

export function Sidebar({
  user,
  users,
  documents,
  activeId,
  query,
  onQuery,
  onOpen,
  onCreate,
  onImport,
  onSwitch,
  onLogout,
  theme,
  onToggleTheme,
  mobileOpen,
  onMobileClose,
}: {
  user: User;
  users: User[];
  documents: DocumentLists;
  activeId: string | null;
  query: string;
  onQuery: (query: string) => void;
  onOpen: (id: string | null) => void;
  onCreate: () => void;
  onImport: () => void;
  onSwitch: (id: string) => void;
  onLogout: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const [accountsOpen, setAccountsOpen] = useState(false);
  const filtered = useMemo(() => {
    const needle = query.toLowerCase().trim();
    const matches = (document: DocumentListItem) =>
      !needle || (document.title + " " + document.contentPreview).toLowerCase().includes(needle);
    return {
      owned: documents.owned.filter(matches),
      sharedWithMe: documents.sharedWithMe.filter(matches),
    };
  }, [documents, query]);
  const open = (id: string | null) => {
    onOpen(id);
    setAccountsOpen(false);
    onMobileClose();
  };

  return (
    <>
      {mobileOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={onMobileClose}
        />
      )}
      <aside
        className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}
        aria-label="Document navigation"
      >
        <div className="sidebar-brand-row">
          <button type="button" className="brand" onClick={() => open(null)}>
            <span className="brand-mark">
              <FileText size={20} />
            </span>
            <span>Ajaia Docs</span>
          </button>
          <button
            type="button"
            className="icon-button mobile-close"
            aria-label="Close navigation"
            onClick={onMobileClose}
          >
            <X size={19} />
          </button>
        </div>
        <div className="sidebar-actions">
          <button type="button" className="button button-primary button-full" onClick={onCreate}>
            <Plus size={17} />
            New document
          </button>
          <button type="button" className="button button-secondary button-full" onClick={onImport}>
            <Upload size={16} />
            Import file
          </button>
        </div>
        <label className="search-field">
          <Search size={16} />
          <span className="visually-hidden">Search documents</span>
          <input
            type="search"
            placeholder="Search documents…"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
          />
          <kbd>⌘ K</kbd>
        </label>
        <nav className="document-nav" aria-label="Documents">
          <div className="nav-section">
            <div className="nav-heading">
              <span>My documents</span>
              <span>{filtered.owned.length}</span>
            </div>
            <ul>
              {filtered.owned.map((document) => (
                <DocumentLink
                  key={document.id}
                  document={document}
                  active={document.id === activeId}
                  onOpen={open}
                />
              ))}
            </ul>
            {filtered.owned.length === 0 && <p className="nav-empty">No matching documents</p>}
          </div>
          <div className="nav-section shared">
            <div className="nav-heading">
              <span>Shared with me</span>
              <span>{filtered.sharedWithMe.length}</span>
            </div>
            <ul>
              {filtered.sharedWithMe.map((document) => (
                <DocumentLink
                  key={document.id}
                  document={document}
                  active={document.id === activeId}
                  onOpen={open}
                />
              ))}
            </ul>
            {filtered.sharedWithMe.length === 0 && <p className="nav-empty">Nothing shared yet</p>}
          </div>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-utilities">
            <span>Workspace preferences</span>
            <button
              type="button"
              className="icon-button"
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              onClick={onToggleTheme}
            >
              {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
            </button>
          </div>
          <div className="account-wrap">
            {accountsOpen && (
              <div className="account-menu">
                <p className="eyebrow">Switch demo account</p>
                {users
                  .filter((item) => item.id !== user.id)
                  .map((item) => (
                    <button type="button" key={item.id} onClick={() => void onSwitch(item.id)}>
                      <Avatar user={item} size="sm" />
                      <span>
                        <strong>{item.name}</strong>
                        <small>{item.roleTitle}</small>
                      </span>
                    </button>
                  ))}
                <button type="button" className="logout-button" onClick={onLogout}>
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            )}
            <button
              type="button"
              className="account-button"
              aria-expanded={accountsOpen}
              onClick={() => setAccountsOpen((value) => !value)}
            >
              <Avatar user={user} />
              <span>
                <strong>{user.name}</strong>
                <small>{user.email}</small>
              </span>
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
