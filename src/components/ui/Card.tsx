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
  const Component = onClick ? 'button' : 'div';
  return (
    <Component
      className={cn(
        'bg-surface border-edge rounded-2xl border shadow-sm',
        hoverable &&
          'hover:border-edge-strong cursor-pointer transition-all duration-150 hover:shadow-md',
        onClick && 'w-full cursor-pointer text-left',
        className,
      )}
      onClick={onClick}
    >
      {children}
    </Component>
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
