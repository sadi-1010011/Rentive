/**
 * SearchInput — debounced search field with Lucide Search icon.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SearchInputProps {
  value?: string;
  onSearch: (query: string) => void;
  onPendingChange?: (pending: boolean) => void;
  placeholder?: string;
  debounceMs?: number;
  className?: string;
  ariaLabel?: string;
}

export function SearchInput({
  value: externalValue,
  onSearch,
  onPendingChange,
  placeholder = 'Search...',
  debounceMs = 300,
  className,
  ariaLabel,
}: SearchInputProps) {
  const [localValue, setLocalValue] = useState(externalValue || '');
  const [isPending, setIsPending] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (externalValue !== undefined) {
      setLocalValue(externalValue);
    }
  }, [externalValue]);

  const setPendingState = (next: boolean) => {
    setIsPending(next);
    onPendingChange?.(next);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setLocalValue(newValue);
    setPendingState(true);

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      onSearch(newValue);
      setPendingState(false);
    }, debounceMs);
  };

  const handleClear = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setLocalValue('');
    setPendingState(false);
    onSearch('');
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className={cn('relative', className)}>
      {isPending ? (
        <Loader2
          aria-label="Searching"
          className="text-brand pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 animate-spin"
        />
      ) : (
        <Search className="text-ink-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
      )}
      <input
        type="text"
        value={localValue}
        onChange={handleChange}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className={cn(
          'bg-surface border-edge text-ink placeholder-ink-faint w-full rounded-xl border py-2.5 pr-10 pl-10 text-sm',
          'focus:ring-brand-accent/30 focus:border-brand-accent shadow-xs transition-colors focus:ring-2 focus:outline-none',
        )}
      />
      {localValue && (
        <button
          type="button"
          onClick={handleClear}
          className="hover:bg-surface-subtle text-ink-muted absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
