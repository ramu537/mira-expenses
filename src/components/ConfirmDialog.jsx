import { AlertTriangle, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

export default function ConfirmDialog({
  open, expense, busy, error, onCancel, onConfirm, title = "Delete this expense?", description, confirmLabel = "Delete expense",
}) {
  const dialogRef = useRef(null);
  const headingId = useId();
  const returnFocus = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement;
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
      returnFocus.current?.focus?.({ preventScroll: true });
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="dialog confirm-dialog"
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) onCancel();
      }}
    >
      <div className="dialog-card">
        <button className="icon-button dialog-close" type="button" onClick={onCancel} disabled={busy} aria-label="Close">
          <X size={19} />
        </button>
        <span className="confirm-icon"><AlertTriangle size={22} /></span>
        <h2 id={headingId}>{title}</h2>
        {error && !busy && <p className="integration-error" role="alert">{error}</p>}
        <p>{description || <><strong>{expense?.title}</strong> will be removed from your expenses. You can undo this using the message that appears after deleting.</>}</p>
        <div className="dialog-actions">
          <button className="button button--ghost" type="button" onClick={onCancel} disabled={busy}>Keep it</button>
          <button className="button button--danger" type="button" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting…" : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

