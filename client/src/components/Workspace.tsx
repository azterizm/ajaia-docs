import { AlertCircle, FileText, Home, LoaderCircle, Menu } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../api/client";
import type { DocumentDetail, DocumentLists, Share, User } from "../api/types";
import { ConfirmDialog } from "./ConfirmDialog";
import { DocumentEditor } from "./DocumentEditor";
import { HomeView } from "./HomeView";
import { ImportModal } from "./ImportModal";
import { ShareModal } from "./ShareModal";
import { Sidebar } from "./Sidebar";
import { Toast } from "./Toast";

const emptyDocuments: DocumentLists = { owned: [], sharedWithMe: [] };
const routeDocumentId = () => window.location.pathname.match(/^\/docs\/([^/]+)$/)?.[1] ?? null;

export function Workspace({
  user,
  users,
  onSwitch,
  onLogout,
  theme,
  onToggleTheme,
}: {
  user: User;
  users: User[];
  onSwitch: (id: string) => Promise<void>;
  onLogout: () => Promise<void>;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  const [documents, setDocuments] = useState<DocumentLists>(emptyDocuments);
  const [selectedId, setSelectedId] = useState<string | null>(routeDocumentId);
  const [activeDocument, setActiveDocument] = useState<DocumentDetail | null>(null);
  const [loadingDocument, setLoadingDocument] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const [query, setQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const activeSaveFlush = useRef<(() => Promise<void>) | null>(null);
  const registerSaveFlush = useCallback((flush: (() => Promise<void>) | null) => {
    activeSaveFlush.current = flush;
  }, []);

  const loadDocuments = useCallback(async () => {
    try {
      setDocuments(await api.documents.list());
    } catch (cause) {
      setToast({
        message: cause instanceof ApiError ? cause.message : "Could not load documents.",
        tone: "error",
      });
    }
  }, []);
  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const openDocument = useCallback((id: string | null) => {
    const path = id ? "/docs/" + id : "/";
    if (window.location.pathname !== path) window.history.pushState({}, "", path);
    setSelectedId(id);
    setDocumentError("");
    setShareOpen(false);
  }, []);
  useEffect(() => {
    const navigate = () => setSelectedId(routeDocumentId());
    window.addEventListener("popstate", navigate);
    return () => window.removeEventListener("popstate", navigate);
  }, []);
  useEffect(() => {
    if (!selectedId) {
      setActiveDocument(null);
      setLoadingDocument(false);
      return;
    }
    let cancelled = false;
    setLoadingDocument(true);
    setActiveDocument(null);
    setDocumentError("");
    api.documents
      .get(selectedId)
      .then((document) => {
        if (!cancelled) setActiveDocument(document);
      })
      .catch((cause) => {
        if (!cancelled)
          setDocumentError(
            cause instanceof ApiError ? cause.message : "Could not open this document.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoadingDocument(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);
  useEffect(() => {
    const search = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.querySelector<HTMLInputElement>(".search-field input")?.focus();
      }
    };
    window.addEventListener("keydown", search);
    return () => window.removeEventListener("keydown", search);
  }, []);
  useEffect(() => {
    document.title = activeDocument
      ? activeDocument.title + " | Ajaia Docs"
      : "Ajaia Docs — Write together";
  }, [activeDocument]);

  async function switchWorkspaceAccount(userId: string) {
    await activeSaveFlush.current?.();
    await onSwitch(userId);
  }
  async function logoutWorkspace() {
    await activeSaveFlush.current?.();
    await onLogout();
  }

  async function createDocument() {
    try {
      const created = await api.documents.create();
      await loadDocuments();
      openDocument(created.id);
    } catch (cause) {
      setToast({
        message: cause instanceof ApiError ? cause.message : "Could not create a document.",
        tone: "error",
      });
    }
  }
  async function importDocument(file: File) {
    const created = await api.documents.import(file);
    await loadDocuments();
    openDocument(created.id);
    setToast({ message: "File imported as an editable document", tone: "success" });
  }
  async function importFromDrop(file: File) {
    try {
      await importDocument(file);
    } catch (cause) {
      setToast({
        message: cause instanceof ApiError ? cause.message : "Import failed.",
        tone: "error",
      });
    }
  }
  async function deleteDocument() {
    if (!activeDocument) return;
    setDeleting(true);
    try {
      await api.documents.delete(activeDocument.id);
      setDeleteOpen(false);
      openDocument(null);
      await loadDocuments();
      setToast({ message: "Document deleted", tone: "success" });
    } catch (cause) {
      setToast({
        message: cause instanceof ApiError ? cause.message : "Delete failed.",
        tone: "error",
      });
    } finally {
      setDeleting(false);
    }
  }
  function updateShares(shares: Share[]) {
    setActiveDocument((current) => (current ? { ...current, shares } : current));
    void loadDocuments();
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Sidebar
        user={user}
        users={users}
        documents={documents}
        activeId={selectedId}
        query={query}
        onQuery={setQuery}
        onOpen={openDocument}
        onCreate={() => void createDocument()}
        onImport={() => setImportOpen(true)}
        onSwitch={switchWorkspaceAccount}
        onLogout={() => void logoutWorkspace()}
        theme={theme}
        onToggleTheme={onToggleTheme}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className="workspace-panel">
        {!selectedId && (
          <div className="mobile-home-bar">
            <button
              type="button"
              className="icon-button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <span className="brand">
              <span className="brand-mark">
                <FileText size={17} />
              </span>
              Ajaia Docs
            </span>
            <button type="button" className="icon-button" aria-label="Workspace home">
              <Home size={18} />
            </button>
          </div>
        )}
        {loadingDocument ? (
          <main className="center-state" id="main-content">
            <LoaderCircle className="spin" size={28} />
            <p>Opening your document…</p>
          </main>
        ) : documentError ? (
          <main className="center-state" id="main-content">
            <span className="error-symbol">
              <AlertCircle size={28} />
            </span>
            <h1>Unable to open document</h1>
            <p>{documentError}</p>
            <button
              type="button"
              className="button button-primary"
              onClick={() => openDocument(null)}
            >
              Back to workspace
            </button>
          </main>
        ) : activeDocument ? (
          <DocumentEditor
            key={activeDocument.id}
            document={activeDocument}
            onHome={() => openDocument(null)}
            onMenu={() => setMobileOpen(true)}
            onShare={() => setShareOpen(true)}
            onDelete={() => setDeleteOpen(true)}
            onSaved={() => void loadDocuments()}
            onRegisterFlush={registerSaveFlush}
          />
        ) : (
          <HomeView
            user={user}
            documents={documents}
            onOpen={openDocument}
            onCreate={() => void createDocument()}
            onImport={() => setImportOpen(true)}
            onImportFile={(file) => void importFromDrop(file)}
          />
        )}
      </div>
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={importDocument}
      />
      {activeDocument && (
        <ShareModal
          open={shareOpen}
          document={activeDocument}
          users={users}
          onClose={() => setShareOpen(false)}
          onSharesChange={updateShares}
          onToast={(message) => setToast({ message, tone: "success" })}
        />
      )}
      {activeDocument && (
        <ConfirmDialog
          open={deleteOpen}
          title={activeDocument.title}
          onClose={() => setDeleteOpen(false)}
          onConfirm={() => void deleteDocument()}
          pending={deleting}
        />
      )}
      {toast && <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />}
    </div>
  );
}
