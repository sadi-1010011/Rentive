/**
 * EmptyState — displayed when a list or page has no data.
 */

import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center px-6 py-16 text-center', className)}
    >
      {Icon && (
        <div className="bg-surface-muted mb-5 flex h-16 w-16 items-center justify-center rounded-2xl">
          <Icon className="text-ink-muted h-8 w-8" />
        </div>
      )}
      <h3 className="text-ink mb-2 text-lg font-bold">{title}</h3>
      {description && <p className="text-ink-muted mb-6 max-w-sm text-sm">{description}</p>}
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="primary" size="md">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
