import { Mail, MessageCircle, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { LEGAL_CONFIG } from '@/constants/legal';
import { BRAND_META, SUPPORT_CONTACT } from '@/constants/marketing';
import { StoreBadges, type AppPlatform } from './StoreBadges';

interface LandingFooterProps {
  onOpenComingSoon: (platform: AppPlatform) => void;
}

export function LandingFooter({ onOpenComingSoon }: LandingFooterProps) {
  return (
    <footer className="border-edge bg-surface-alt border-t pt-14 pb-24 sm:pb-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="space-y-4 md:col-span-4">
            <Link to={ROUTES.LANDING} className="inline-flex items-center gap-2.5">
              <img src="/favicon.svg" alt="Rentive logo" className="h-9 w-9 rounded-xl shadow-sm" />
              <span className="font-display text-ink text-xl font-bold tracking-tight">
                {BRAND_META.name}
              </span>
            </Link>
            <p className="text-ink-secondary max-w-xs text-xs leading-relaxed">
              Modern rental management software for physical-asset operators. Works on web —
              Android and iOS apps coming soon.
            </p>
            <div className="pt-1">
              <StoreBadges size="sm" location="footer" onOpenComingSoon={onOpenComingSoon} />
            </div>
          </div>

          {/* Product Column */}
          <div className="space-y-3 md:col-span-2">
            <p className="text-ink text-xs font-bold tracking-wider uppercase">Product</p>
            <ul className="space-y-2.5 text-xs">
              {[
                ['Features', '/#features'],
                ['Industries', '/#industries'],
                ['How It Works', '/#how-it-works'],
                ['Mobile Apps', '/#apps'],
                ['Pricing', '/#pricing'],
                ['FAQ', '/#faq'],
              ].map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="text-ink-secondary hover:text-ink transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company & Legal */}
          <div className="space-y-3 md:col-span-3">
            <p className="text-ink text-xs font-bold tracking-wider uppercase">Company &amp; Legal</p>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link to={ROUTES.ABOUT} className="text-ink-secondary hover:text-ink">
                  About Us
                </Link>
              </li>
              <li>
                <Link to={ROUTES.CONTACT} className="text-ink-secondary hover:text-ink">
                  Contact &amp; Support
                </Link>
              </li>
              <li>
                <Link to={ROUTES.PRIVACY} className="text-ink-secondary hover:text-ink">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to={ROUTES.TERMS} className="text-ink-secondary hover:text-ink">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to={ROUTES.REFUND} className="text-ink-secondary hover:text-ink">
                  Refund &amp; Cancellation
                </Link>
              </li>
              <li>
                <Link to={ROUTES.LOGIN} className="text-ink-secondary hover:text-ink">
                  Log In
                </Link>
              </li>
              <li>
                <Link to={ROUTES.SIGNUP} className="text-ink-secondary hover:text-ink">
                  Start Free Trial
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Column (centralized from SUPPORT_CONTACT) */}
          <div className="space-y-3 md:col-span-3">
            <p className="text-ink text-xs font-bold tracking-wider uppercase">Get in Touch</p>
            <ul className="space-y-2.5 text-xs">
              <li>
                <a
                  href={`mailto:${LEGAL_CONFIG.supportEmail}`}
                  className="text-ink-secondary hover:text-ink inline-flex items-center gap-2 transition-colors"
                >
                  <Mail className="text-brand-text h-3.5 w-3.5 shrink-0" />
                  {LEGAL_CONFIG.supportEmail}
                </a>
              </li>
              <li>
                <a
                  href={SUPPORT_CONTACT.telUrl}
                  className="text-ink-secondary hover:text-ink inline-flex items-center gap-2 transition-colors"
                >
                  <Phone className="text-brand-text h-3.5 w-3.5 shrink-0" />
                  {SUPPORT_CONTACT.phone}
                </a>
              </li>
              <li>
                <a
                  href={SUPPORT_CONTACT.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink-secondary hover:text-ink inline-flex items-center gap-2 transition-colors"
                >
                  <MessageCircle className="text-success h-3.5 w-3.5 shrink-0" />
                  Chat on WhatsApp
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-edge text-ink-muted mt-12 flex flex-col items-center justify-between gap-2 border-t pt-6 text-center text-xs sm:flex-row sm:text-left">
          <p>
            &copy; {BRAND_META.year} {BRAND_META.name}. All rights reserved.
          </p>
          <p>{BRAND_META.tagline} · Works on Web · Android &amp; iOS coming soon</p>
        </div>
      </div>
    </footer>
  );
}
