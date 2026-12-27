import { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'rentive_pwa_install_dismissed';

export type PwaInstallPlacement = 'workspace' | 'desktop-only' | 'hidden';

interface PwaStatusBannerProps {
  /** Controls where the install prompt card appears; offline warning always shows on all routes. */
  installPlacement?: PwaInstallPlacement;
}

export function PwaStatusBanner({ installPlacement = 'workspace' }: PwaStatusBannerProps) {
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  if (offline) {
    return (
      <div
        role="status"
        className="bg-warning-tint text-warning border-warning-border fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 border-b px-4 pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 text-center text-xs font-bold shadow-sm"
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" />
        You&apos;re offline — showing cached data where available.
      </div>
    );
  }

  if (!installEvent || dismissed || installPlacement === 'hidden') return null;

  const handleInstall = async () => {
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    if (outcome === 'accepted') {
      setInstallEvent(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const visibilityClass = installPlacement === 'desktop-only' ? 'hidden md:flex' : 'flex';

  return (
    <div
      className={`bg-surface border-edge-strong fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-45 ${visibilityClass} items-center gap-3 rounded-2xl border p-3 shadow-xl md:inset-x-auto md:right-4 md:bottom-5 md:w-full md:max-w-xs`}
    >
      <img src="/favicon.svg" alt="" className="h-9 w-9 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-ink truncate text-xs font-bold">Install Rentive App</p>
        <p className="text-ink-muted text-[10.5px]">Faster access from your home screen.</p>
      </div>
      <button
        type="button"
        onClick={handleInstall}
        className="bg-brand text-brand-contrast inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold"
      >
        <Download className="h-3 w-3 shrink-0" />
        Install
      </button>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install prompt"
        className="text-ink-muted hover:text-ink flex min-h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg p-1.5"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
