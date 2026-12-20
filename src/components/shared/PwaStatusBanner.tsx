import { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'rentive_pwa_install_dismissed';

export function PwaStatusBanner() {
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
        className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-amber-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm"
      >
        <WifiOff className="h-3.5 w-3.5" />
        You&apos;re offline — showing cached data where available.
      </div>
    );
  }

  if (!installEvent || dismissed) return null;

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

  return (
    <div className="bg-surface border-edge-strong fixed right-4 bottom-20 z-40 flex max-w-xs items-center gap-3 rounded-2xl border p-3 shadow-xl md:bottom-5">
      <img src="/favicon.svg" alt="" className="h-9 w-9 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-ink truncate text-xs font-bold">Install Rentive App</p>
        <p className="text-ink-muted text-[10.5px]">Faster access from your home screen.</p>
      </div>
      <button
        type="button"
        onClick={handleInstall}
        className="bg-brand text-brand-contrast inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
      >
        <Download className="h-3 w-3" />
        Install
      </button>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install prompt"
        className="text-ink-muted hover:text-ink cursor-pointer p-0.5"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
