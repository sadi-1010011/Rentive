import { APP_DOWNLOAD_LINKS } from '@/constants/marketing';
import { trackEvent } from '@/lib/analytics';

export type AppPlatform = 'android' | 'ios';

interface StoreBadgesProps {
  onOpenComingSoon: (platform: AppPlatform) => void;
  variant?: 'dark' | 'adaptive';
  size?: 'sm' | 'md';
  location?: string;
}

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.32c.68-.83 1.14-1.98 1.01-3.12-.98.04-2.17.65-2.87 1.48-.63.72-1.18 1.89-1.03 3 1.1.09 2.21-.55 2.89-1.36z" />
    </svg>
  );
}

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M3.609 1.814L13.792 12 3.61 22.186a1.487 1.487 0 0 1-.61-1.2V3.014c0-.476.224-.924.609-1.2zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 0 1 0 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.8 8.99l-2.302 2.302-8.634-8.634z" />
    </svg>
  );
}

export function StoreBadges({
  onOpenComingSoon,
  variant = 'adaptive',
  size = 'md',
  location = 'unknown',
}: StoreBadgesProps) {
  const baseClass =
    variant === 'dark'
      ? 'bg-white/10 hover:bg-white/16 border-white/20 text-white'
      : 'bg-[#171715] hover:bg-[#2a2924] text-[#f5f4f0] border-[#2a2924] dark:bg-white dark:hover:bg-[#efeeeb] dark:text-[#111111] dark:border-white';

  const padClass = size === 'sm' ? 'px-3.5 py-2 gap-2.5' : 'px-4.5 py-2.5 gap-3';
  const iconClass = size === 'sm' ? 'h-4.5 w-4.5' : 'h-5.5 w-5.5';
  const titleClass = size === 'sm' ? 'text-xs font-semibold' : 'text-sm font-semibold';

  const handleClick = (platform: AppPlatform) => {
    const url = APP_DOWNLOAD_LINKS[platform];
    trackEvent('lp_store_badge_click', {
      platform,
      location,
      status: url ? 'live' : 'coming_soon',
    });

    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    onOpenComingSoon(platform);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => handleClick('android')}
        className={`inline-flex cursor-pointer items-center rounded-xl border text-left transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 ${baseClass} ${padClass}`}
      >
        <PlayIcon className={`${iconClass} shrink-0 text-[#d4af37]`} />
        <span className="flex flex-col leading-tight">
          <span className="text-[10px] font-medium tracking-wide uppercase opacity-75">
            {APP_DOWNLOAD_LINKS.android ? 'Get it on' : 'Coming soon on'}
          </span>
          <span className={titleClass}>Google Play</span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => handleClick('ios')}
        className={`inline-flex cursor-pointer items-center rounded-xl border text-left transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 ${baseClass} ${padClass}`}
      >
        <AppleIcon className={`${iconClass} shrink-0`} />
        <span className="flex flex-col leading-tight">
          <span className="text-[10px] font-medium tracking-wide uppercase opacity-75">
            {APP_DOWNLOAD_LINKS.ios ? 'Download on the' : 'Coming soon on'}
          </span>
          <span className={titleClass}>App Store</span>
        </span>
      </button>
    </div>
  );
}
