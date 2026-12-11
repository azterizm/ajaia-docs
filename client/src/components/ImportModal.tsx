import { FileUp, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { ApiError } from "../api/client";
import { Modal } from "./Modal";

const MAX_SIZE = 2 * 1024 * 1024;
export function ImportModal({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (file: File) => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  function choose(candidate?: File) {
    setError("");
    if (!candidate) return;
    if (!/\.(txt|md|docx)$/i.test(candidate.name)) {
      setError("Choose a .txt, .md, or .docx file.");
      return;
    }
    if (candidate.size > MAX_SIZE) {
      setError("File is too large. Choose a file up to 2 MB.");
      return;
    }
    if (candidate.size === 0) {
      setError("This file is empty. Choose a file with content.");
      return;
    }
    setFile(candidate);
  }
  async function submit() {
    if (!file) {
      setError("Choose a file to import.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await onImport(file);
      setFile(null);
      onClose();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Import failed. Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <Modal open={open} onClose={onClose} titleId="import-title" className="import-modal">
      <span className="modal-symbol">
        <FileUp size={23} />
      </span>
      <h1 id="import-title">Bring your work into Ajaia</h1>
      <p className="modal-description">
        Turn an existing file into a formatted, editable document.
      </p>
      <section
        className="modal-drop-zone"
        aria-label="File import drop zone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          choose(event.dataTransfer.files[0]);
        }}
      >
        <Upload size={25} />
        <strong>Drop your file here</strong>
        <span>or</span>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => inputRef.current?.click()}
        >
          Choose a file
        </button>
        <small>.txt, .md, or .docx · maximum 2 MB</small>
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept=".txt,.md,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          aria-label="File to import"
          onChange={(event) => choose(event.target.files?.[0])}
        />
      </section>
      {file && (
        <div className="selected-file">
          <FileUp size={18} />
          <span>
            <strong>{file.name}</strong>
            <small>{(file.size / 1024).toFixed(1)} KB</small>
          </span>
          <button type="button" className="text-button" onClick={() => setFile(null)}>
            Remove
          </button>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button type="button" className="button button-secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={!file || pending}
          onClick={() => void submit()}
        >
          {pending ? "Importing…" : "Import document"}
        </button>
      </div>
    </Modal>
  );
}
