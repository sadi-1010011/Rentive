import React from 'react';
import { Modal } from '@/components/ui';

export interface ActionSheetOption {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  iconWrapperClassName?: string;
  containerClassName?: string;
  labelClassName?: string;
  descriptionClassName?: string;
  onClick: () => void;
}

interface ActionSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  options: ActionSheetOption[];
}

export function ActionSheetModal({
  isOpen,
  onClose,
  title,
  subtitle,
  options,
}: ActionSheetModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} subtitle={subtitle} size="sm">
      <div className="space-y-2.5">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={opt.onClick}
            className={
              opt.containerClassName ||
              'bg-surface-field border-edge hover:bg-surface-muted flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors'
            }
          >
            <div
              className={
                opt.iconWrapperClassName ||
                'bg-brand-tint text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-lg'
              }
            >
              {opt.icon}
            </div>
            <div className="min-w-0 flex-1">
              <span className={opt.labelClassName || 'text-ink block text-sm font-bold'}>
                {opt.label}
              </span>
              <span className={opt.descriptionClassName || 'text-ink-muted text-xs'}>
                {opt.description}
              </span>
            </div>
          </button>
        ))}
      </div>
    </Modal>
  );
}
