import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowRight, Compass, Loader2, Play } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { publicApi } from '@/api';
import { SeoHead } from '@/components/shared/SeoHead';
import { ROUTES } from '@/constants';
import { FAQ_ITEMS } from '@/constants/marketing';
import { toast } from '@/hooks/useToast';
import { trackEvent } from '@/lib/analytics';
import { DEMO_UNAVAILABLE_MESSAGE, saveDemoSession } from '@/lib/demoSession';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { getErrorMessage } from '@/types/api';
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
import { PlatformHighlightsStrip } from './PlatformHighlightsStrip';
import { PricingSection } from './PricingSection';
import { RoiCalculatorSection } from './RoiCalculatorSection';
import type { AppPlatform } from './StoreBadges';
import { StoreBadgeModal } from './StoreBadgeModal';
import { TrustSecuritySection } from './TrustSecuritySection';

interface LandingPageProps {
  isAuthenticated?: boolean;
}

const FAQ_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ_ITEMS.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.answer,
    },
  })),
};

export default function LandingPage({ isAuthenticated = false }: LandingPageProps) {
  const [comingSoonPlatform, setComingSoonPlatform] = useState<AppPlatform | null>(null);
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [startingDemo, setStartingDemo] = useState(false);
  const { hash } = useLocation();
  const navigate = useNavigate();

  const handleTryDemo = async () => {
    if (startingDemo || isAuthenticated) return;
    trackEvent('lp_cta_try_demo_click', { location: 'landing' });
    setStartingDemo(true);
    try {
      const session = await publicApi.createDemoSession();
      saveDemoSession({ token: session.token, expiresAt: session.expiresAt });
      navigate(ROUTES.DASHBOARD);
    } catch (err) {
      toast.error(getErrorMessage(err, DEMO_UNAVAILABLE_MESSAGE));
    } finally {
      setStartingDemo(false);
    }
  };

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace('#', ''));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [hash]);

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
      <SeoHead
        title="Rentive — Web-First Rental Management Software"
        description="Track inventory, check date overlaps, scan QR codes, manage security deposits, generate GST-ready PDF invoices, and share pre-filled WhatsApp updates from one web workspace."
        path={ROUTES.LANDING}
        jsonLd={FAQ_SCHEMA}
      />
      <div className="bg-canvas text-ink min-h-screen font-sans transition-colors duration-200">
        <LandingNavbar isAuthenticated={isAuthenticated} />

        <main>
          <HeroSection
            isAuthenticated={isAuthenticated}
            onTryDemo={handleTryDemo}
            startingDemo={startingDemo}
          />
          <PlatformHighlightsStrip />
          <ComparisonSection />
          <FeatureShowcase />
          <IndustriesSection />
          <RoiCalculatorSection />
          <HowItWorksSection />
          <MobileAppsSection
            onOpenComingSoon={setComingSoonPlatform}
            isAuthenticated={isAuthenticated}
          />
          <TrustSecuritySection />
          <PricingSection />
          <FaqSection />
          <FinalCtaSection
            isAuthenticated={isAuthenticated}
            onTryDemo={handleTryDemo}
            startingDemo={startingDemo}
          />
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
                to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.SIGNUP}
                onClick={() =>
                  trackEvent(
                    isAuthenticated ? 'lp_cta_dashboard_click' : 'lp_cta_start_free_click',
                    { location: 'sticky_mobile' },
                  )
                }
                className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                {isAuthenticated ? 'Open Dashboard' : 'Start Free Trial'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {isAuthenticated ? (
                <a
                  href="#features"
                  className="border-edge-strong bg-surface-field text-ink inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                >
                  <Compass className="text-brand-accent h-3.5 w-3.5" />
                  Features
                </a>
              ) : (
                <button
                  type="button"
                  disabled={startingDemo}
                  onClick={handleTryDemo}
                  className="border-edge-strong bg-surface-field text-ink inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {startingDemo ? (
                    <Loader2 className="text-brand-accent h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="text-brand-accent h-3.5 w-3.5" />
                  )}
                  {startingDemo ? 'Opening...' : 'Try Demo'}
                </button>
              )}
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
