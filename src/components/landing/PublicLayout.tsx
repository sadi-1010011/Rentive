import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import type { AppPlatform } from '@/components/landing/StoreBadges';
import { StoreBadgeModal } from '@/components/landing/StoreBadgeModal';

interface PublicLayoutProps {
  isAuthenticated?: boolean;
  children: (ctx: { onOpenComingSoon: (platform: AppPlatform) => void }) => React.ReactNode;
}

export function PublicLayout({ isAuthenticated = false, children }: PublicLayoutProps) {
  const [comingSoonPlatform, setComingSoonPlatform] = useState<AppPlatform | null>(null);
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace('#', ''));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-canvas text-ink flex min-h-screen flex-col font-sans transition-colors duration-200">
        <LandingNavbar isAuthenticated={isAuthenticated} />
        <main className="flex-1">{children({ onOpenComingSoon: setComingSoonPlatform })}</main>
        <LandingFooter onOpenComingSoon={setComingSoonPlatform} />
        <StoreBadgeModal
          platform={comingSoonPlatform}
          onClose={() => setComingSoonPlatform(null)}
        />
      </div>
    </MotionConfig>
  );
}
