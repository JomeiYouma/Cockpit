import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { markSkipConfirm } from '@/lib/confirmSkip';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  /**
   * If provided, adds a "Ne plus demander" checkbox that remembers the skip
   * for this key during the current session (forgotten when the app reloads).
   * The caller must call `shouldSkipConfirm(key)` beforehand to bypass
   * opening the dialog.
   */
  rememberKey?: string;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  tone = 'danger',
  loading,
  rememberKey,
}: ConfirmDialogProps) {
  const [skipNext, setSkipNext] = useState(false);

  // Reset the checkbox on every (re)opening so the previous state is not kept.
  useEffect(() => {
    if (open) setSkipNext(false);
  }, [open]);

  const handleConfirm = () => {
    if (skipNext && rememberKey) markSkipConfirm(rememberKey);
    onConfirm();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={handleConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-ink-700">
        <p>{description ?? 'Cette action est définitive — confirme-la pour continuer.'}</p>
        {rememberKey ? (
          <label className="flex items-center gap-2 text-xs text-ink-600">
            <input
              type="checkbox"
              checked={skipNext}
              onChange={(e) => setSkipNext(e.target.checked)}
              className="h-4 w-4 rounded border-ink-300 text-brand-600"
            />
            Ne plus demander pour cette session
          </label>
        ) : null}
      </div>
    </Modal>
  );
}
