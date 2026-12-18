import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { BRAND_META, SUPPORT_CONTACT } from '@/constants/marketing';

export default function TermsOfService() {
  return (
    <div className="bg-canvas text-ink min-h-screen font-sans">
      <header className="border-edge bg-canvas/85 sticky top-0 z-20 border-b backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link
            to={ROUTES.LANDING}
            className="text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {BRAND_META.name}
          </Link>
          <ThemeSwitcher compact layoutId="termsThemeSwitcher" />
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-2">
          <p className="text-brand text-xs font-bold tracking-widest uppercase">Legal</p>
          <h1 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-4xl">
            Terms of Service
          </h1>
          <p className="text-ink-muted text-sm">Last updated: December {BRAND_META.year}</p>
        </div>

        <section className="text-ink-secondary space-y-6 text-sm leading-relaxed">
          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">1. Acceptance of Terms</h2>
            <p>
              By accessing or using {BRAND_META.name} across Web, Android, or iOS, you agree to
              comply with these Terms of Service and all applicable laws governing your rental
              business operations.
            </p>
          </div>

          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">
              2. Account Responsibilities
            </h2>
            <p>
              You are responsible for safeguarding your sign-in credentials and for all activity
              occurring inside your workspace, including the accuracy of inventory rates, customer
              records, tax settings, and generated invoices.
            </p>
          </div>

          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">
              3. Subscriptions &amp; Free Trial
            </h2>
            <p>
              New accounts may receive a 14-day free trial. Paid plan pricing, billing cycles, and
              applicable taxes are presented clearly on the pricing page and may be adjusted with
              advance notice.
            </p>
          </div>

          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">
              4. Service Availability &amp; Liability
            </h2>
            <p>
              We work to keep {BRAND_META.name} reliable and continuously updated. To the fullest
              extent permitted by law, {BRAND_META.name} is provided &ldquo;as is&rdquo; without
              warranties regarding uninterrupted availability or indirect business losses.
            </p>
          </div>

          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">5. Contact</h2>
            <p>
              Questions about these terms? Email{' '}
              <a href={SUPPORT_CONTACT.mailtoUrl} className="text-brand font-semibold hover:underline">
                {SUPPORT_CONTACT.email}
              </a>{' '}
              or call{' '}
              <a href={SUPPORT_CONTACT.telUrl} className="text-brand font-semibold hover:underline">
                {SUPPORT_CONTACT.phone}
              </a>
              .
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
