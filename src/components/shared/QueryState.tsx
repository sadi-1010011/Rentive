import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui';
import { MAX_QUERY_RETRIES } from '@/lib/queryClient';
import { cn } from '@/lib/utils';

interface ServerWakeBannerProps {
  /** Number of failed attempts already made by React Query (0 if still on first slow request). */
  retryCount?: number;
  maxRetries?: number;
  message?: string;
  className?: string;
}

export function ServerWakeBanner({
  retryCount = 0,
  maxRetries = MAX_QUERY_RETRIES,
  message = 'Waking up server, retrying…',
  className,
}: ServerWakeBannerProps) {
  const attemptText =
    retryCount > 0 ? ` Retry ${Math.min(retryCount, maxRetries)} of ${maxRetries}.` : '';

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'bg-brand-tint border-brand-accent/30 text-ink flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xs',
        className,
      )}
    >
      <Loader2 className="text-brand-accent h-4 w-4 shrink-0 animate-spin" />
      <div className="min-w-0">
        <p className="font-semibold">{message}</p>
        <p className="text-ink-muted text-xs">
          First request after inactivity can take up to a minute.{attemptText}
        </p>
      </div>
    </div>
  );
}

interface QueryErrorStateProps {
  title?: string;
  description?: string;
  onRetry: () => void;
  isRetrying?: boolean;
  className?: string;
}

export function QueryErrorState({
  title = 'Unable to load data',
  description = 'The server took too long to respond or encountered an error. Please try again.',
  onRetry,
  isRetrying = false,
  className,
}: QueryErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'bg-surface border-edge-strong flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-14 text-center',
        className,
      )}
    >
      <div className="bg-danger/10 text-danger mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h3 className="text-ink mb-1.5 text-lg font-bold">{title}</h3>
      <p className="text-ink-muted mb-6 max-w-sm text-sm">{description}</p>
      <Button
        variant="primary"
        size="md"
        onClick={onRetry}
        loading={isRetrying}
        icon={!isRetrying ? <RefreshCw className="h-4 w-4" /> : undefined}
      >
        Retry
      </Button>
    </div>
  );
}
