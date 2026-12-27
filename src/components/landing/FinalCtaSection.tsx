import { motion } from 'motion/react';
import { ArrowRight, Compass, Loader2, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { trackEvent } from '@/lib/analytics';
import { scrollRevealVariants, VIEWPORT_ONCE } from '@/lib/motion';

interface FinalCtaSectionProps {
  isAuthenticated?: boolean;
  onTryDemo?: () => void;
  startingDemo?: boolean;
}

export function FinalCtaSection({
  isAuthenticated = false,
  onTryDemo,
  startingDemo = false,
}: FinalCtaSectionProps) {
  return (
    <section className="py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div
          variants={scrollRevealVariants}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="relative overflow-hidden rounded-3xl border border-[#3730A3]/35 bg-gradient-to-br from-[#1E1B4B] via-[#171512] to-[#121110] px-6 py-14 text-center text-[#F5F1E8] shadow-2xl sm:px-10 sm:py-14 lg:py-16"
        >
          <div className="pointer-events-none absolute top-[-30%] left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-[#818CF8]/18 blur-3xl" />

          <div className="relative mx-auto max-w-2xl space-y-6">
            <h2 className="font-display text-3xl leading-[1.1] font-bold tracking-tight text-white sm:text-[2.15rem] lg:text-[2.5rem]">
              Ready to retire your rental spreadsheet?
            </h2>
            <p className="text-sm leading-relaxed text-[#D6CFC2] sm:text-base">
              Set up your Rentive workspace with guided onboarding. Free for 14 days — no credit
              card required. Works on web today, with Android and iOS coming soon.
            </p>
            <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
              <Link
                to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.SIGNUP}
                onClick={() =>
                  trackEvent(
                    isAuthenticated ? 'lp_cta_dashboard_click' : 'lp_cta_start_free_click',
                    { location: 'final_cta' },
                  )
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#818CF8] px-7 py-3.5 text-sm font-bold text-[#17132E] shadow-lg transition-all hover:bg-[#A5B4FC] sm:w-auto sm:text-base"
              >
                {isAuthenticated ? 'Open Dashboard' : 'Start Free Now'}
                <ArrowRight className="h-4.5 w-4.5" />
              </Link>
              {isAuthenticated || !onTryDemo ? (
                <a
                  href="#features"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white transition-all hover:bg-white/16 sm:w-auto sm:text-base"
                >
                  <Compass className="h-4.5 w-4.5" />
                  Explore Features
                </a>
              ) : (
                <button
                  type="button"
                  disabled={startingDemo}
                  onClick={onTryDemo}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white transition-all hover:bg-white/16 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:text-base"
                >
                  {startingDemo ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <Play className="h-4.5 w-4.5" />
                  )}
                  {startingDemo ? 'Opening Demo...' : 'Try Live Demo'}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
