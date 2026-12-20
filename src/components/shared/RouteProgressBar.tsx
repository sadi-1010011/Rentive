import { useEffect, useState } from 'react';

interface RouteProgressBarProps {
  /** Wait before showing so fast chunk loads (<150ms) never flash. */
  delayMs?: number;
}

/**
 * Unobtrusive top hairline progress bar for in-app tab transitions.
 * Avoids replacing the workspace view with a jarring spinner flicker.
 */
export function RouteProgressBar({ delayMs = 150 }: RouteProgressBarProps) {
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) {
      setVisible(true);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading view"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-transparent"
    >
      <div className="from-brand/0 via-brand-accent to-brand/0 h-full w-1/2 animate-[rentiveShimmer_1.15s_ease-in-out_infinite] rounded-full bg-gradient-to-r shadow-[0_0_8px_rgba(212,175,55,0.55)] motion-reduce:hidden" />
      <span className="sr-only">Loading view...</span>
    </div>
  );
}
