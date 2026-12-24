import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { trackEvent } from '@/lib/analytics';
import { EASE_OUT_EXPO } from '@/lib/motion';

const NAV_LINKS = [
  { label: 'Features', to: '/#features' },
  { label: 'Industries', to: '/#industries' },
  { label: 'Pricing', to: '/#pricing' },
  { label: 'About', to: ROUTES.ABOUT },
  { label: 'Contact', to: ROUTES.CONTACT },
] as const;

interface LandingNavbarProps {
  isAuthenticated?: boolean;
}

export function LandingNavbar({ isAuthenticated = false }: LandingNavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 ${
        scrolled
          ? 'bg-canvas/85 border-edge border-b backdrop-blur-xl'
          : 'bg-canvas/0 border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to={ROUTES.LANDING}
          className="flex shrink-0 items-center gap-2.5 focus:outline-none"
          aria-label="Rentive home"
        >
          <img src="/favicon.svg" alt="Rentive logo" className="h-9 w-9 rounded-xl shadow-sm" />
          <span className="font-display text-ink text-xl font-bold tracking-tight">Rentive</span>
        </Link>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main Navigation">
          {NAV_LINKS.map((item) => {
            const isActive = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-brand dark:text-brand-accent font-semibold'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:block">
            <ThemeSwitcher compact layoutId="landingThemeSwitcher" />
          </div>

          {isAuthenticated ? (
            <Link
              to={ROUTES.DASHBOARD}
              onClick={() => trackEvent('lp_cta_dashboard_click', { location: 'navbar' })}
              className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm transition-all sm:px-4 sm:py-2.5 sm:text-sm"
            >
              Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                to={ROUTES.LOGIN}
                className="text-ink-secondary hover:text-ink hidden px-3 py-2 text-sm font-semibold transition-colors md:inline-flex"
              >
                Log In
              </Link>

              <Link
                to={ROUTES.SIGNUP}
                onClick={() => trackEvent('lp_cta_start_free_click', { location: 'navbar' })}
                className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm transition-all sm:px-4 sm:py-2.5 sm:text-sm"
              >
                Start Free
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="border-edge bg-surface text-ink inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border lg:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
            className="bg-surface border-edge overflow-hidden border-t shadow-lg lg:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="text-ink-secondary hover:bg-surface-muted hover:text-ink block rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors"
                >
                  {item.label}
                </Link>
              ))}
              <div className="border-edge mt-3 flex items-center justify-between border-t pt-3">
                <Link
                  to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN}
                  onClick={() => setMobileOpen(false)}
                  className="text-ink hover:text-brand px-3 py-2 text-sm font-semibold"
                >
                  {isAuthenticated ? 'Open Dashboard' : 'Log In'}
                </Link>
                <ThemeSwitcher compact layoutId="landingMobileThemeSwitcher" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
