import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { abortInFlightSessionRequests } from './api';

export const MAX_QUERY_RETRIES = 3;
export const BASE_RETRY_DELAY_MS = 2_000;
export const MAX_RETRY_DELAY_MS = 8_000;

/**
 * Determines whether a failed query/read request is transient and safe to retry
 * (network errors, request timeouts, 408 Request Timeout, or 5xx responses).
 * Non-transient 4xx client errors (400/401/403/404/409/422/429) never retry.
 */
export function isTransientError(error: unknown): boolean {
  // Never retry intentionally cancelled/aborted requests (e.g. from session/scope changes).
  if (axios.isCancel(error)) {
    return false;
  }

  if (axios.isAxiosError(error)) {
    if (error.code === 'ERR_CANCELED') {
      return false;
    }
    if (!error.response) {
      // Network drop, DNS failure, CORS/offline, or timeout (ECONNABORTED / ETIMEDOUT)
      return true;
    }
    const status = error.response.status;
    return status === 408 || (status >= 500 && status <= 599);
  }

  if (error instanceof Error) {
    const code = (error as Error & { code?: string }).code;
    if (code === 'ERR_CANCELED' || error.name === 'CanceledError' || error.name === 'AbortError') {
      return false;
    }
    if (code === 'ECONNABORTED' || code === 'ETIMEDOUT' || code === 'ERR_NETWORK') {
      return true;
    }
  }

  return false;
}

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  return isTransientError(error);
}

export function getQueryRetryDelay(attemptIndex: number): number {
  return Math.min(BASE_RETRY_DELAY_MS * 2 ** attemptIndex, MAX_RETRY_DELAY_MS);
}

/**
 * Retries a read-only async operation (e.g., demo profile hydration outside React Query)
 * using the exact same transient-error check, max retries, and exponential backoff.
 */
export async function retryTransientRead<T>(
  fn: () => Promise<T>,
  options?: {
    maxRetries?: number;
    delayFn?: (attemptIndex: number) => number;
    shouldRetry?: (failureCount: number, error: unknown) => boolean;
    onRetry?: (attemptNumber: number, error: unknown) => void;
  },
): Promise<T> {
  const maxRetries = options?.maxRetries ?? MAX_QUERY_RETRIES;
  const delayFn = options?.delayFn ?? getQueryRetryDelay;
  const shouldRetry = options?.shouldRetry ?? ((count, err) => count < maxRetries && isTransientError(err));

  for (let failureCount = 0; ; failureCount += 1) {
    try {
      return await fn();
    } catch (error) {
      if (!shouldRetry(failureCount, error)) {
        throw error;
      }
      const delayMs = delayFn(failureCount);
      options?.onRetry?.(failureCount + 1, error);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: shouldRetryQuery,
      retryDelay: getQueryRetryDelay,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

/**
 * Immediately aborts in-flight authenticated network requests, cancels active
 * React Query observers (so responses from a previous demo/account session cannot
 * repopulate the cache), and synchronously wipes all cached queries & mutations.
 */
export function resetWorkspaceCache(): void {
  abortInFlightSessionRequests();
  void queryClient.cancelQueries();
  queryClient.clear();
  queryClient.getMutationCache().clear();
}
