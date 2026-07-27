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

export function Badge({ children, bg = 'bg-[#f4f3f1]', text = 'text-[#4d4635]', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider',
        bg,
        text,
        className,
      )}
    >
      {children}
    </span>
  );
}
