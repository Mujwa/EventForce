import { useEffect, useId, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDestructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const val = dialog.returnValue;
      dialog.returnValue = '';
      if (val === 'confirm') {
        onConfirm();
      } else {
        onCancel();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onConfirm, onCancel]);

  return (
    <dialog ref={dialogRef} className="ef-dialog" aria-labelledby={titleId}>
      <h1 id={titleId} style={{ fontSize: '1.25rem', marginBlockEnd: '0.5rem' }}>
        {title}
      </h1>
      <p style={{ color: 'var(--ef-charcoal-600)', marginBlockEnd: '1.25rem' }}>{description}</p>
      <form method="dialog" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
        <button value="cancel" className="ef-btn ef-btn-outline" autoFocus={isDestructive}>
          {cancelLabel}
        </button>
        <button
          value="confirm"
          className={`ef-btn ${isDestructive ? 'ef-btn-danger' : 'ef-btn-primary'}`}
          autoFocus={!isDestructive}
        >
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
