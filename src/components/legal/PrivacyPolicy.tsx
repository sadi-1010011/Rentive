import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { BRAND_META, SUPPORT_CONTACT } from '@/constants/marketing';

export default function PrivacyPolicy() {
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
          <ThemeSwitcher compact layoutId="privacyThemeSwitcher" />
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-2">
          <p className="text-brand text-xs font-bold tracking-widest uppercase">Legal</p>
          <h1 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="text-ink-muted text-sm">Last updated: December {BRAND_META.year}</p>
        </div>

        <section className="text-ink-secondary space-y-6 text-sm leading-relaxed">
          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">1. Information We Collect</h2>
            <p>
              When you create a {BRAND_META.name} account, we collect account details such as your
              name, email address, phone number, business name, and preferences (currency, timezone,
              and notification settings). As you operate your workspace, we store the inventory,
              booking, customer, maintenance, and invoice records you enter.
            </p>
          </div>

          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">2. How We Use Your Data</h2>
            <p>
              We use your data strictly to deliver, maintain, and improve the {BRAND_META.name} Web,
              Android, and iOS applications — including authentication, conflict-free scheduling,
              PDF invoice generation, analytics reporting, and customer support. We do not sell your
              data to third parties.
            </p>
          </div>

          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">
              3. Data Security &amp; Isolation
            </h2>
            <p>
              Workspaces are authenticated using Supabase Auth and isolated at the database level
              with PostgreSQL Row Level Security (RLS), ensuring each business can only access its
              own records.
            </p>
          </div>

          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">4. Your Choices &amp; Export</h2>
            <p>
              You may update your profile details, export analytics reports to CSV, download PDF
              invoices, or request deletion of your account and associated workspace data at any
              time by contacting us.
            </p>
          </div>

          <div>
            <h2 className="font-display text-ink mb-2 text-lg font-bold">5. Contact Us</h2>
            <p>
              For privacy inquiries or data deletion requests, reach out to{' '}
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
