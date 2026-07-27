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
        'bg-white rounded-2xl border border-[#efeeeb] shadow-sm',
        hoverable && 'hover:shadow-md hover:border-[#d0c5af] transition-all duration-150 cursor-pointer',
        onClick && 'text-left w-full cursor-pointer',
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
  return (
    <div className={cn('p-5 border-b border-[#efeeeb]', className)}>{children}</div>
  );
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
