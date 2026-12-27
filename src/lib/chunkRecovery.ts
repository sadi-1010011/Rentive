const CHUNK_RELOAD_STORAGE_KEY = 'rentive_chunk_reload_at';
export const CHUNK_RELOAD_COOLDOWN_MS = 60_000;

const CHUNK_ERROR_PATTERNS = [
  /ChunkLoadError/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
  /Loading chunk [\w-]+ failed/i,
  /Loading CSS chunk [\w-]+ failed/i,
];

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : typeof error === 'object' && 'message' in error
          ? String((error as { message: unknown }).message)
          : '';
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

export function buildCacheBustingUrl(href: string, timestamp = Date.now()): string {
  const url = new URL(href);
  url.searchParams.set('_r', String(timestamp));
  return url.toString();
}

export function getLastChunkReloadTimestamp(storage?: Storage): number | null {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : undefined);
    if (!target) return null;
    const raw = target.getItem(CHUNK_RELOAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearChunkReloadFlag(storage?: Storage): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : undefined);
    target?.removeItem(CHUNK_RELOAD_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export interface AutoReloadOptions {
  now?: number;
  cooldownMs?: number;
  storage?: Storage;
  href?: string;
  navigate?: (url: string) => void;
}

/**
 * Attempts a single cache-busting reload on dynamic chunk failures.
 * Uses a sessionStorage timestamp guard to prevent reload loops.
 * Returns true if a reload was initiated, false if suppressed by the guard.
 */
export function tryAutoReloadForChunkError(options: AutoReloadOptions = {}): boolean {
  if (typeof window === 'undefined' && !options.href) return false;

  const now = options.now ?? Date.now();
  const cooldownMs = options.cooldownMs ?? CHUNK_RELOAD_COOLDOWN_MS;
  const storage = options.storage ?? window.sessionStorage;

  const lastAttempt = getLastChunkReloadTimestamp(storage);
  if (lastAttempt !== null && now - lastAttempt < cooldownMs) {
    return false;
  }

  try {
    storage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Without sessionStorage we cannot safely guard against reload loops
    return false;
  }

  const nextUrl = buildCacheBustingUrl(options.href ?? window.location.href, now);
  if (options.navigate) {
    options.navigate(nextUrl);
  } else {
    window.location.replace(nextUrl);
  }
  return true;
}

export function reloadFreshApp(): void {
  clearChunkReloadFlag();
  window.location.replace(buildCacheBustingUrl(window.location.href));
}
