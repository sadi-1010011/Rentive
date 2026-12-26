import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BASE_RETRY_DELAY_MS,
  MAX_QUERY_RETRIES,
  getQueryRetryDelay,
  isTransientError,
  queryClient,
  resetWorkspaceCache,
  retryTransientRead,
  shouldRetryQuery,
} from '@/lib/queryClient';

function makeAxiosError(status?: number, code?: string): AxiosError {
  const err = new AxiosError('Request failed', code);
  if (status !== undefined) {
    err.response = {
      status,
      statusText: 'Error',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { error: 'boom' },
    };
  }
  return err;
}

describe('queryClient retry & backoff policy', () => {
  afterEach(() => {
    queryClient.clear();
    vi.useRealTimers();
  });

  it('keeps mutations non-retrying and queries on the transient retry policy', () => {
    expect(queryClient.getDefaultOptions().mutations?.retry).toBe(false);
    expect(queryClient.getDefaultOptions().queries?.retry).toBe(shouldRetryQuery);
    expect(queryClient.getDefaultOptions().queries?.retryDelay).toBe(getQueryRetryDelay);
  });

  it('computes exponential backoff 2s -> 4s -> 8s', () => {
    expect(MAX_QUERY_RETRIES).toBe(3);
    expect(BASE_RETRY_DELAY_MS).toBe(2000);
    expect(getQueryRetryDelay(0)).toBe(2000);
    expect(getQueryRetryDelay(1)).toBe(4000);
    expect(getQueryRetryDelay(2)).toBe(8000);
    expect(getQueryRetryDelay(3)).toBe(8000);
  });

  it('retries network errors, timeouts, 408, and 5xx up to 3 times', () => {
    for (const err of [
      makeAxiosError(undefined, 'ECONNABORTED'),
      makeAxiosError(undefined, 'ETIMEDOUT'),
      makeAxiosError(undefined, 'ERR_NETWORK'),
      makeAxiosError(408),
      makeAxiosError(500),
      makeAxiosError(502),
      makeAxiosError(503),
      makeAxiosError(504),
    ]) {
      expect(isTransientError(err)).toBe(true);
      expect(shouldRetryQuery(0, err)).toBe(true);
      expect(shouldRetryQuery(1, err)).toBe(true);
      expect(shouldRetryQuery(2, err)).toBe(true);
      expect(shouldRetryQuery(3, err)).toBe(false);
    }
  });

  it('never retries non-transient 4xx client errors', () => {
    for (const status of [400, 401, 403, 404, 409, 422, 429]) {
      const err = makeAxiosError(status);
      expect(isTransientError(err)).toBe(false);
      expect(shouldRetryQuery(0, err)).toBe(false);
    }
  });

  it('retryTransientRead retries transient errors and resolves on recovery', async () => {
    vi.useFakeTimers();
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(makeAxiosError(undefined, 'ECONNABORTED'))
      .mockRejectedValueOnce(makeAxiosError(503))
      .mockResolvedValueOnce('ok');

    const onRetry = vi.fn();
    const promise = retryTransientRead(fn, { onRetry });

    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(4000);

    await expect(promise).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onRetry.mock.calls[0][0]).toBe(1);
    expect(onRetry.mock.calls[1][0]).toBe(2);
  });

  it('retryTransientRead throws immediately on 401 without retrying', async () => {
    const err401 = makeAxiosError(401);
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(err401);

    await expect(retryTransientRead(fn)).rejects.toBe(err401);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('resetWorkspaceCache cancels active queries and clears cached entries', async () => {
    queryClient.setQueryData(['analytics', '30d', { scope: 'demo:1' }], { grossRevenue: '₹99,999' });
    const cancelSpy = vi.spyOn(queryClient, 'cancelQueries');

    resetWorkspaceCache();

    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(['analytics', '30d', { scope: 'demo:1' }])).toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
