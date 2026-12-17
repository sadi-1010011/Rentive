import React from 'react';
import { createPortal } from 'react-dom';

interface WizardActionBarProps {
  showMobilePortal: boolean;
  desktopSummary: React.ReactNode;
  desktopActions: React.ReactNode;
  mobileSummary: React.ReactNode;
  mobileActions: React.ReactNode;
  desktopVisibilityClass?: string;
}

export function WizardActionBar({
  showMobilePortal,
  desktopSummary,
  desktopActions,
  mobileSummary,
  mobileActions,
  desktopVisibilityClass = 'sm:flex',
}: WizardActionBarProps) {
  return (
    <>
      <div
        className={`border-edge-strong/60 bg-surface/90 sticky bottom-4 z-20 hidden items-center justify-between gap-4 rounded-2xl border p-4 shadow-lg backdrop-blur-xl ${desktopVisibilityClass}`}
      >
        <div className="min-w-0">{desktopSummary}</div>
        <div className="flex shrink-0 items-center gap-2.5">{desktopActions}</div>
      </div>

      {showMobilePortal &&
        createPortal(
          <div className="border-edge-strong/60 bg-surface/92 fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-xl backdrop-blur-xl sm:hidden">
            <div className="min-w-0">{mobileSummary}</div>
            <div className="flex shrink-0 items-center gap-2">{mobileActions}</div>
          </div>,
          document.body,
        )}
    </>
  );
}
