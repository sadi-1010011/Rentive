import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowRight, Smartphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { trackEvent } from '@/lib/analytics';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { ComparisonSection } from './ComparisonSection';
import { FaqSection } from './FaqSection';
import { FeatureShowcase } from './FeatureShowcase';
import { FinalCtaSection } from './FinalCtaSection';
import { HeroSection } from './HeroSection';
import { HowItWorksSection } from './HowItWorksSection';
import { IndustriesSection } from './IndustriesSection';
import { LandingFooter } from './LandingFooter';
import { LandingNavbar } from './LandingNavbar';
import { MobileAppsSection } from './MobileAppsSection';
import { PricingSection } from './PricingSection';
import type { AppPlatform } from './StoreBadges';
import { StoreBadgeModal } from './StoreBadgeModal';
import { TrustSecuritySection } from './TrustSecuritySection';

interface LandingPageProps {
  isAuthenticated?: boolean;
}

export default function LandingPage({ isAuthenticated = false }: LandingPageProps) {
  const [comingSoonPlatform, setComingSoonPlatform] = useState<AppPlatform | null>(null);
  const [showStickyCta, setShowStickyCta] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? y / docHeight : 0;
      setShowStickyCta(y > 520 && ratio < 0.9);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-canvas text-ink min-h-screen font-sans transition-colors duration-200">
        <LandingNavbar isAuthenticated={isAuthenticated} />

        <main>
          <HeroSection />
          <ComparisonSection />
          <FeatureShowcase />
          <IndustriesSection />
          <HowItWorksSection />
          <MobileAppsSection onOpenComingSoon={setComingSoonPlatform} />
          <TrustSecuritySection />
          <PricingSection />
          <FaqSection />
          <FinalCtaSection />
        </main>

        <LandingFooter onOpenComingSoon={setComingSoonPlatform} />

        {/* Sticky Mobile Bottom Conversion Bar */}
        <AnimatePresence>
          {showStickyCta && (
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              className="border-edge bg-surface/92 fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex items-center gap-2 rounded-2xl border p-2 shadow-xl backdrop-blur-xl md:hidden"
            >
              <Link
                to={ROUTES.SIGNUP}
                onClick={() => trackEvent('lp_cta_start_free_click', { location: 'sticky_mobile' })}
                className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                Start Free Trial
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href="#apps"
                className="border-edge-strong bg-surface-field text-ink inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
              >
                <Smartphone className="text-brand-accent h-3.5 w-3.5" />
                Apps
              </a>
            </motion.div>
          )}
        </AnimatePresence>

        <StoreBadgeModal
          platform={comingSoonPlatform}
          onClose={() => setComingSoonPlatform(null)}
        />
      </div>
    </MotionConfig>
  );
}
