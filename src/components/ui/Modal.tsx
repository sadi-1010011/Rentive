/**
 * Modal — responsive dialog (centered modal on desktop, slide-up bottom sheet on mobile).
 */

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SPRING_SHEET } from '@/lib/motion';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  ariaLabel?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showCloseButton?: boolean;
  className?: string;
}

const sizeStyles: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'md:max-w-sm',
  md: 'md:max-w-md',
  lg: 'md:max-w-lg',
  xl: 'md:max-w-xl',
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openModalCount = 0;

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  ariaLabel,
  children,
  footer,
  size = 'md',
  showCloseButton = true,
  className,
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    openModalCount += 1;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = '';
      }
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !dialogRef.current) return;
    const bodyFocusable = contentRef.current?.querySelectorAll<HTMLElement>(
      'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
    );
    if (bodyFocusable && bodyFocusable.length > 0) {
      bodyFocusable[0].focus();
      return;
    }
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    if (focusable.length > 0) {
      focusable[0].focus();
    }
  }, [isOpen]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel || title}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-scrim absolute inset-0 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Dialog / Bottom Sheet */}
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.98 }}
            transition={SPRING_SHEET}
            className={cn(
              'bg-surface-raised border-edge relative w-full rounded-t-3xl border shadow-2xl md:rounded-2xl',
              'flex max-h-[92dvh] flex-col overflow-hidden md:max-h-[90dvh]',
              sizeStyles[size],
              className,
            )}
          >
            {/* Mobile Sheet Grabber */}
            <div className="bg-surface-raised flex shrink-0 justify-center pt-2.5 pb-1 md:hidden">
              <div className="bg-edge-strong h-1 w-10 rounded-full" />
            </div>

            {/* Header */}
            {(title || showCloseButton) && (
              <div className="border-edge bg-surface-raised flex shrink-0 items-center justify-between border-b px-5 py-4 md:p-5">
                <div className="min-w-0 flex-1 pr-2">
                  {title && <h2 className="text-ink truncate text-lg font-bold">{title}</h2>}
                  {subtitle && (
                    <p className="text-brand-text mt-0.5 truncate font-mono text-xs">{subtitle}</p>
                  )}
                </div>
                {showCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="hover:bg-surface-subtle text-ink-muted flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl p-2 transition-colors"
                    aria-label="Close dialog"
                  >
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>
            )}

            {/* Content */}
            <div ref={contentRef} className="flex-1 overflow-y-auto p-5 md:p-6">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="border-edge bg-surface-raised flex shrink-0 items-center justify-end gap-3 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:pb-4">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
