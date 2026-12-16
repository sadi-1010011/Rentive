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
        'flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-[#efeeeb]',
        hideTitleOnMobile && !actions ? 'hidden md:flex' : 'flex',
        hideTitleOnMobile ? 'justify-end md:justify-between' : 'justify-between',
        className,
      )}
    >
      <div className={cn('items-center gap-3 min-w-0', hideTitleOnMobile ? 'hidden md:flex' : 'flex')}>
        {(backTo || onBack) && (
          <button
            type="button"
            onClick={handleBack}
            className="p-2 -ml-1 rounded-xl bg-white border border-[#efeeeb] hover:bg-[#f4f3f1] text-[#4d4635] transition-colors shrink-0 cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-bold text-[#1a1c1a] tracking-tight flex items-center gap-2.5 truncate">
            {icon}
            <span className="truncate">{title}</span>
          </h1>
          {subtitle && (
            <p className="text-sm text-[#7f7663] mt-1 font-medium">{subtitle}</p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </header>
  );
}
