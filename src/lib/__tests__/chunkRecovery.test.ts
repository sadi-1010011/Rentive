import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import {
  buildCacheBustingUrl,
  CHUNK_RELOAD_COOLDOWN_MS,
  clearChunkReloadFlag,
  isChunkLoadError,
  tryAutoReloadForChunkError,
} from '@/lib/chunkRecovery';
import { PublicRouteSkeleton } from '@/components/shared/RouteSkeleton';

describe('chunkRecovery auto-reload & loop guard', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('identifies dynamic import and stale chunk errors accurately', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://app/assets/Foo.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError({ name: 'ChunkLoadError', message: 'Loading chunk 42 failed' })).toBe(true);
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/app.css'))).toBe(true);
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it('adds a cache-busting _r query param while preserving path, params, and hash', () => {
    expect(buildCacheBustingUrl('https://rentive.app/inventory/asset/123?tab=history#top', 999)).toBe(
      'https://rentive.app/inventory/asset/123?tab=history&_r=999#top',
    );
  });

  it('reloads exactly once inside the cooldown window and recovers after cooldown expires', () => {
    const navigate = vi.fn();

    const first = tryAutoReloadForChunkError({
      now: 100_000,
      href: 'https://rentive.app/inventory/asset/1',
      navigate,
    });
    expect(first).toBe(true);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('https://rentive.app/inventory/asset/1?_r=100000');

    // Second failure shortly after is suppressed to prevent reload loops
    const second = tryAutoReloadForChunkError({
      now: 105_000,
      href: 'https://rentive.app/inventory/asset/1',
      navigate,
    });
    expect(second).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);

    // After cooldown window elapses, auto-recovery is permitted again
    const third = tryAutoReloadForChunkError({
      now: 100_000 + CHUNK_RELOAD_COOLDOWN_MS + 1,
      href: 'https://rentive.app/inventory/asset/1',
      navigate,
    });
    expect(third).toBe(true);
    expect(navigate).toHaveBeenCalledTimes(2);

    clearChunkReloadFlag();
    const fourth = tryAutoReloadForChunkError({
      now: 100_000 + CHUNK_RELOAD_COOLDOWN_MS + 2,
      href: 'https://rentive.app/inventory/asset/1',
      navigate,
    });
    expect(fourth).toBe(true);
    expect(navigate).toHaveBeenCalledTimes(3);
  });

  it('renders PublicRouteSkeleton immediately on frame 0 without blank delay', () => {
    render(createElement(PublicRouteSkeleton));
    expect(screen.getByRole('status', { name: 'Loading page' })).toBeInTheDocument();
    expect(screen.getByText('Rentive')).toBeInTheDocument();
  });
});
