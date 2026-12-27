/**
 * ConfirmDialog — "Are you sure?" dialog for destructive or confirmed actions.
 */

import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
}: ConfirmDialogProps) {
  const isDanger = variant === 'danger';

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm" showCloseButton={false} ariaLabel={title}>
      <div className="space-y-4 text-center">
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${
            isDanger
              ? 'bg-danger-tint border-danger-border'
              : 'bg-brand-tint border-brand/30'
          }`}
        >
          <AlertTriangle
            className={`h-6 w-6 ${isDanger ? 'text-danger' : 'text-brand-text'}`}
          />
        </div>
        <div>
          <h3 className="text-ink mb-1 text-lg font-bold">{title}</h3>
          <p className="text-ink-muted text-sm">{message}</p>
        </div>
        <div className="flex gap-3 pt-2">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={variant} className="flex-1" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
