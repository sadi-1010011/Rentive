import React from 'react';
import { motion } from 'motion/react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { useThemeStore, type ThemeMode } from '@/hooks/useTheme';
import { SPRING_SNAPPY } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface ThemeSwitcherProps {
  compact?: boolean;
  iconOnlyBelowXl?: boolean;
  layoutId?: string;
  className?: string;
}

const OPTIONS: Array<{ value: ThemeMode; label: string; icon: React.ElementType }> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function ThemeSwitcher({
  compact = false,
  iconOnlyBelowXl = false,
  layoutId = 'themeSwitcherPill',
  className,
}: ThemeSwitcherProps) {
  const { theme, setTheme } = useThemeStore();

  return (
    <div
      role="radiogroup"
      aria-label="Theme preference"
      className={cn(
        'bg-surface-subtle dark:border-edge-strong inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-[#e3e2e0]/60 p-1',
        compact ? 'w-auto' : 'w-full sm:w-auto',
        className,
      )}
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const isActive = theme === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={opt.label}
            title={opt.label}
            onClick={() => setTheme(opt.value)}
            className={cn(
              'relative flex shrink-0 cursor-pointer items-center justify-center rounded-lg font-bold whitespace-nowrap transition-colors',
              compact
                ? iconOnlyBelowXl
                  ? 'flex-1 gap-1 px-1.5 py-1.5 text-[11px]'
                  : 'gap-1 px-2 py-1.5 text-[11px]'
                : 'min-h-9.5 flex-1 gap-1.5 px-3.5 py-2 text-xs',
              isActive
                ? 'text-brand dark:text-ink'
                : 'text-ink-secondary dark:text-ink-muted hover:text-ink',
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className="bg-surface border-edge dark:border-edge-strong absolute inset-0 rounded-lg border shadow-sm"
              />
            )}
            <Icon className={cn('relative z-10 shrink-0', compact ? 'h-3.5 w-3.5' : 'h-4 w-4')} />
            <span className={cn('relative z-10', iconOnlyBelowXl && 'hidden xl:inline')}>
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
