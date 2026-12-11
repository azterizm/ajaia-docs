import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

export function Modal({
  open,
  onClose,
  titleId,
  children,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  titleId: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`modal ${className}`} aria-labelledby={titleId} onClose={onClose}>
      <button
        type="button"
        className="icon-button modal-close"
        aria-label="Close dialog"
        onClick={() => ref.current?.close()}
      >
        <X size={19} />
      </button>
      {children}
    </dialog>
  );
}
