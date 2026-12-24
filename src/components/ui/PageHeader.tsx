import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
  hideTitleOnMobile?: boolean;
  className?: string;
}

/**
 * Standardized responsive page header used across all primary and secondary views.
 */
export function PageHeader({
  title,
  subtitle,
  backTo,
  onBack,
  actions,
  icon,
  hideTitleOnMobile = false,
  className,
}: PageHeaderProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (backTo) {
      navigate(backTo);
    }
  };

  return (
    <header
      className={cn(
        'border-edge flex-col gap-4 border-b pb-4 sm:flex-row sm:items-center md:pb-3.5',
        hideTitleOnMobile && !actions ? 'hidden md:flex' : 'flex',
        hideTitleOnMobile ? 'justify-end md:justify-between' : 'justify-between',
        className,
      )}
    >
      <div
        className={cn('min-w-0 items-center gap-3', hideTitleOnMobile ? 'hidden md:flex' : 'flex')}
      >
        {(backTo || onBack) && (
          <button
            type="button"
            onClick={handleBack}
            className="bg-surface border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle text-ink-secondary -ml-1 shrink-0 cursor-pointer rounded-xl border p-2 transition-colors"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-ink flex items-center gap-2.5 truncate text-2xl font-bold tracking-tight md:text-[22px] lg:text-2xl">
            {icon}
            <span className="truncate">{title}</span>
          </h1>
          {subtitle && (
            <p className="text-ink-muted mt-1 text-sm font-medium md:mt-0.5 md:text-xs lg:text-[13px]">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}
