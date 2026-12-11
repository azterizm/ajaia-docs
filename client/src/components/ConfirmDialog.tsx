import { Trash2 } from "lucide-react";
import { Modal } from "./Modal";

export function ConfirmDialog({
  open,
  title,
  onClose,
  onConfirm,
  pending,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onConfirm: () => void;
  pending: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} titleId="delete-title" className="confirm-modal">
      <span className="modal-symbol danger">
        <Trash2 size={22} />
      </span>
      <h1 id="delete-title">Delete “{title}”?</h1>
      <p className="modal-description">
        This permanently removes the document for you and every collaborator. This action cannot be
        undone.
      </p>
      <div className="modal-actions">
        <button type="button" className="button button-secondary" onClick={onClose}>
          Keep document
        </button>
        <button
          type="button"
          className="button button-danger"
          disabled={pending}
          onClick={onConfirm}
        >
          {pending ? "Deleting…" : "Delete document"}
        </button>
      </div>
    </Modal>
  );
}
