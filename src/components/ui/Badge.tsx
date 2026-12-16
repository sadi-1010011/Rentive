/**
 * Badge — generic badge for displaying labels with color variants.
 */

import React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  bg?: string;
  text?: string;
  className?: string;
}

export function Badge({
  children,
  bg = 'bg-surface-muted dark:bg-surface-subtle',
  text = 'text-ink-secondary',
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase',
        bg,
        text,
        className,
      )}
    >
      {children}
    </span>
  );
}
