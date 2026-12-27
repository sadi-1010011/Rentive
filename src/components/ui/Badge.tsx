/**
 * Badge — generic badge for displaying labels with semantic color variants.
 */

import React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  bg?: string;
  text?: string;
  border?: string;
  icon?: React.ReactNode;
  className?: string;
}

export function Badge({
  children,
  bg = 'bg-neutral-status-tint',
  text = 'text-neutral-status',
  border,
  icon,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap',
        border && 'border',
        bg,
        text,
        border,
        className,
      )}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
