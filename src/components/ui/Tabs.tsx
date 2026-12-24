import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { SPRING_SNAPPY } from '@/lib/motion';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  badge?: number;
}

interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  variant?: 'segmented' | 'underline';
  className?: string;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  variant = 'segmented',
  className,
}: TabsProps<T>) {
  if (variant === 'underline') {
    return (
      <nav className={cn('border-edge border-b', className)}>
        <ul
          role="tablist"
          className="no-scrollbar flex justify-between gap-1 overflow-x-auto px-1 md:justify-start md:gap-2"
        >
          {options.map((tab) => {
            const isActive = value === tab.value;
            return (
              <li key={tab.value} className="relative" role="presentation">
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onChange(tab.value)}
                  className={cn(
                    'relative flex min-h-11 cursor-pointer items-center gap-1.5 px-3.5 py-3 text-sm font-semibold whitespace-nowrap transition-colors',
                    isActive ? 'text-brand font-bold' : 'text-ink-subtle hover:text-ink',
                  )}
                >
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span className="bg-brand text-brand-contrast rounded-full px-1.5 py-0.5 text-[10px] font-bold">
                      {tab.badge}
                    </span>
                  )}
                  {isActive && (
                    <motion.span
                      layoutId={layoutId}
                      transition={SPRING_SNAPPY}
                      className="bg-brand absolute right-0 bottom-0 left-0 h-0.5 rounded-full"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  return (
    <div
      role="tablist"
      className={cn(
        'bg-surface-subtle no-scrollbar inline-flex w-full overflow-x-auto rounded-xl p-1 md:w-auto',
        className,
      )}
    >
      {options.map((tab) => {
        const isActive = value === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.value)}
            className={cn(
              'relative flex min-h-9.5 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3.5 md:flex-none md:px-5',
              isActive
                ? 'text-brand dark:text-ink'
                : 'text-ink-secondary dark:text-ink-muted hover:text-ink',
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className="bg-surface absolute inset-0 rounded-lg shadow-sm"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
            {typeof tab.badge === 'number' && tab.badge > 0 && (
              <span
                className={cn(
                  'relative z-10 rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums transition-colors',
                  isActive
                    ? 'bg-brand/15 text-brand dark:bg-brand/25 dark:text-brand-accent'
                    : 'bg-surface/70 text-ink-muted dark:bg-surface/70 dark:text-ink-muted',
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
