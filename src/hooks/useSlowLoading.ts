import { useEffect, useState } from 'react';

export const DEFAULT_SLOW_LOADING_MS = 5_000;

/**
 * Returns true once a pending request has exceeded `delayMs` (~5s)
 * or immediately when React Query has already started retrying (`isRetrying`).
 */
export function useSlowLoading(
  isActive: boolean,
  options?: { delayMs?: number; isRetrying?: boolean },
): boolean {
  const delayMs = options?.delayMs ?? DEFAULT_SLOW_LOADING_MS;
  const isRetrying = Boolean(options?.isRetrying);
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    if (!isActive) {
      setElapsed(false);
      return;
    }
    const timer = window.setTimeout(() => setElapsed(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [isActive, delayMs]);

  return isActive && (elapsed || isRetrying);
}
