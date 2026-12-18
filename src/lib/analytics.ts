/**
 * Lightweight, provider-agnostic analytics event tracker.
 * Plug in PostHog, Plausible, Mixpanel, or GA4 here without touching UI components.
 */

type EventPayload = Record<string, string | number | boolean | null | undefined>;

export function trackEvent(eventName: string, properties?: EventPayload): void {
  if (typeof window === 'undefined') return;

  const win = window as unknown as {
    gtag?: (cmd: string, event: string, params?: EventPayload) => void;
    plausible?: (event: string, options?: { props?: EventPayload }) => void;
    posthog?: { capture: (event: string, props?: EventPayload) => void };
  };

  try {
    if (win.gtag) win.gtag('event', eventName, properties);
    if (win.plausible) win.plausible(eventName, { props: properties });
    if (win.posthog) win.posthog.capture(eventName, properties);
  } catch {
    // Ignore third-party analytics failures
  }

  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.debug('[analytics]', eventName, properties ?? {});
  }
}
