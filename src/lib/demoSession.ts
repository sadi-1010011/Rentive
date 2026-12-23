export const DEMO_SESSION_STORAGE_KEY = 'rentive_demo_session';
export const DEMO_TOKEN_PREFIX = 'rnt_demo.';
export const DEMO_READ_ONLY_MESSAGE =
  'Demo is read-only — create a free account to try bookings.';
export const DEMO_UNAVAILABLE_MESSAGE =
  'Demo workspace is temporarily unavailable. Please try again shortly or start a free trial.';

export interface StoredDemoSession {
  token: string;
  expiresAt: string;
}

type Listener = (session: StoredDemoSession | null) => void;
const listeners = new Set<Listener>();

function notify(session: StoredDemoSession | null): void {
  listeners.forEach((listener) => {
    try {
      listener(session);
    } catch {
      // Never break caller on subscriber error
    }
  });
}

export function subscribeDemoSession(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDemoSession(): StoredDemoSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDemoSession>;
    if (
      !parsed ||
      typeof parsed.token !== 'string' ||
      !parsed.token.startsWith(DEMO_TOKEN_PREFIX) ||
      typeof parsed.expiresAt !== 'string'
    ) {
      window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
      return null;
    }
    const expiresMs = Date.parse(parsed.expiresAt);
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
      return null;
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function getValidDemoToken(): string | null {
  return getDemoSession()?.token ?? null;
}

export function isDemoSessionActive(): boolean {
  return getValidDemoToken() !== null;
}

export function saveDemoSession(session: StoredDemoSession): void {
  if (typeof window === 'undefined') return;
  if (!session.token.startsWith(DEMO_TOKEN_PREFIX)) return;
  try {
    window.sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
  notify(session);
}

export function clearDemoSession(): void {
  if (typeof window === 'undefined') return;
  let hadEntry = false;
  try {
    hadEntry = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY) !== null;
    window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
  if (hadEntry) {
    notify(null);
  }
}
