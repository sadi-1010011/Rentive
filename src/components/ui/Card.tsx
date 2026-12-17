/**
 * Card — standard container matching Rentive card styling.
 */

import React from 'react';
import { cn } from '@/lib/utils';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  hoverable?: boolean;
}

export function Card({ children, className, onClick, hoverable = false }: CardProps) {
  if (onClick) {
    return (
      <button
        type="button"
        className={cn(
          'bg-surface border-edge w-full cursor-pointer rounded-2xl border text-left shadow-sm',
          hoverable && 'hover:border-edge-strong transition-all duration-150 hover:shadow-md',
          className,
        )}
        onClick={onClick}
      >
        {children}
      </button>
    );
  }

  return (
    <div
      className={cn(
        'bg-surface border-edge rounded-2xl border shadow-sm',
        hoverable &&
          'hover:border-edge-strong cursor-pointer transition-all duration-150 hover:shadow-md',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn('border-edge border-b p-5', className)}>{children}</div>;
}

export function CardContent({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn('p-5', className)}>{children}</div>;
}
