import axios, { CanceledError, type AxiosRequestConfig } from 'axios';
import { clearDemoSession, getValidDemoToken } from './demoSession';
import { supabase } from './supabase';

const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

  if (
    typeof window !== 'undefined' &&
    envUrl.includes('localhost') &&
    window.location.hostname !== 'localhost'
  ) {
    return envUrl.replace('localhost', window.location.hostname);
  }

  return envUrl;
};

let sessionEpoch = 0;
let sessionAbortController = new AbortController();

const PUBLIC_ENDPOINT_PREFIXES = [
  '/public/demo/session',
  '/public/invoices/',
  '/public/contact',
  '/public/waitlist',
] as const;

function isPublicRequest(url?: string): boolean {
  if (!url) return false;
  return PUBLIC_ENDPOINT_PREFIXES.some((prefix) => url.includes(prefix));
}

function combineSignals(
  sessionSignal: AbortSignal,
  callerSignal?: AxiosRequestConfig['signal'],
): AbortSignal {
  if (!callerSignal) return sessionSignal;
  if (typeof AbortSignal !== 'undefined' && 'any' in AbortSignal && callerSignal instanceof AbortSignal) {
    return AbortSignal.any([sessionSignal, callerSignal]);
  }
  const merged = new AbortController();
  const onAbort = () => merged.abort();
  if (sessionSignal.aborted || callerSignal.aborted) {
    merged.abort();
    return merged.signal;
  }
  sessionSignal.addEventListener('abort', onAbort, { once: true });
  callerSignal.addEventListener?.('abort', onAbort, { once: true });
  return merged.signal;
}

/**
 * Increments the session epoch and aborts all in-flight authenticated API requests
 * from the previous demo/account session so late responses can never repopulate cache.
 */
export function abortInFlightSessionRequests(): number {
  sessionEpoch += 1;
  const previous = sessionAbortController;
  sessionAbortController = new AbortController();
  previous.abort('Session scope changed');
  return sessionEpoch;
}

export function getSessionEpoch(): number {
  return sessionEpoch;
}

const api = axios.create({
  baseURL: getApiUrl(),
  timeout: 15_000,
});

interface EpochConfig extends AxiosRequestConfig {
  __sessionEpoch?: number;
  __isPublic?: boolean;
}

api.interceptors.request.use(async (config) => {
  const epochConfig = config as EpochConfig;

  // Never attach auth tokens or session abort signals to public endpoints.
  if (isPublicRequest(config.url)) {
    epochConfig.__isPublic = true;
    return config;
  }

  const requestEpoch = sessionEpoch;
  epochConfig.__sessionEpoch = requestEpoch;
  epochConfig.__isPublic = false;
  config.signal = combineSignals(sessionAbortController.signal, config.signal);

  const {
    data: { session },
  } = await supabase.auth.getSession();

  // If the session switched while awaiting getSession(), abort before dispatching on the wire.
  if (requestEpoch !== sessionEpoch) {
    throw new CanceledError('Stale session request aborted');
  }

  if (session?.access_token) {
    // Real Supabase session always takes precedence over any leftover demo token.
    clearDemoSession();
    config.headers.Authorization = `Bearer ${session.access_token}`;
    return config;
  }

  const demoToken = getValidDemoToken();
  if (demoToken) {
    config.headers.Authorization = `Bearer ${demoToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const cfg = response.config as EpochConfig | undefined;
    if (cfg && !cfg.__isPublic && cfg.__sessionEpoch !== undefined && cfg.__sessionEpoch !== sessionEpoch) {
      return Promise.reject(new CanceledError('Stale session response discarded'));
    }
    return response;
  },
  (error) => {
    if (axios.isAxiosError(error)) {
      const cfg = error.config as EpochConfig | undefined;
      if (cfg && !cfg.__isPublic && cfg.__sessionEpoch !== undefined && cfg.__sessionEpoch !== sessionEpoch) {
        return Promise.reject(new CanceledError('Stale session error discarded'));
      }
      if (error.response?.status === 401) {
        if (getValidDemoToken()) {
          clearDemoSession();
        } else {
          // Clear stale local session on unauthorized responses; AuthGate handles redirect
          void supabase.auth.signOut({ scope: 'local' });
        }
      }
    }
    return Promise.reject(error);
  },
);

export default api;
