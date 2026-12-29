import { Link } from 'react-router-dom';
import { PublicLayout } from '@/components/landing/PublicLayout';
import { SeoHead } from '@/components/shared/SeoHead';
import { ROUTES } from '@/constants';
import { LEGAL_CONFIG } from '@/constants/legal';
import { BRAND_META, SUPPORT_CONTACT } from '@/constants/marketing';

const SECTIONS = [
  {
    id: 'information-collected',
    title: '1. Information We Collect',
    body: [
      `When you register for or use ${BRAND_META.name}, we collect account information you provide directly — such as your full name, email address, phone number, business name, industry category, preferred currency, timezone, and notification preferences.`,
      'As you run your rental operations, we store the workspace data you choose to add, including inventory items, SKUs, categories, pricing rules, bookings, customer records, maintenance logs, and generated invoice metadata.',
      'We also collect basic technical and diagnostic information (such as browser type, device OS, and error telemetry) strictly to maintain performance, security, and uptime.',
    ],
  },
  {
    id: 'device-permissions',
    title: '2. Device Permissions & Upcoming Mobile Apps',
    body: [
      'On our Web application (and upcoming Android and iOS apps), optional permissions such as camera access and photo library access are requested only when you scan asset QR codes or upload product and profile images.',
      'We do not access your camera, gallery, or notifications in the background or for advertising purposes.',
    ],
  },
  {
    id: 'how-we-use-data',
    title: '3. How We Use Your Data',
    body: [
      `We use collected information solely to provide, secure, and improve ${BRAND_META.name} — including account authentication, date-overlap scheduling checks, deposit and payment calculations, PDF invoice generation, revenue analytics, and customer support.`,
      'We never sell, rent, or trade your business or customer data to third-party advertisers or data brokers.',
    ],
  },
  {
    id: 'security-rls',
    title: '4. Data Security & Workspace Isolation',
    body: [
      'Authentication is handled via Supabase Auth (supporting email/password, Google OAuth, and GitHub OAuth) with encrypted token transport over HTTPS.',
      'All workspace records are stored in PostgreSQL protected by Row Level Security (RLS) so each business account accesses its own records. Uploaded customer ID documents are stored in a private storage bucket accessed via short-lived (5-minute) signed URLs restricted to your workspace folder. Sensitive actions — including workspace exports, ID document views/deletions, and account deletions — are recorded in server-side audit logs.',
    ],
  },
  {
    id: 'cookies-storage',
    title: '5. Cookies & Local Storage',
    body: [
      'We use essential browser storage solely to keep you signed in, remember your Light / Dark / System theme preference, cache workspace views for fast mobile loading, and support Progressive Web App (PWA) installation.',
    ],
  },
  {
    id: 'third-parties',
    title: '6. Third-Party Services & WhatsApp Sharing',
    body: [
      'When you choose to share a booking confirmation, invoice, or reminder via WhatsApp, the pre-filled message is opened in WhatsApp under your own account and is governed by WhatsApp’s privacy policy.',
      'Service providers used to operate the platform include Supabase (database, authentication, and file storage), Razorpay (subscription payment processing), Resend (transactional email delivery), and cloud hosting providers.',
    ],
  },
  {
    id: 'retention-deletion',
    title: '7. Data Retention & Account Deletion',
    body: [
      'We retain your workspace data for as long as your account remains active or as needed to provide the service. After trial/subscription expiry or cancellation, account data is retained for 30 days so you can export or reactivate, then deleted or anonymised, unless a longer period is required for legal, tax, security or dispute purposes. You may request export or earlier deletion via support.',
      'While signed in, you can download a JSON or CSV export of your assets, customers, bookings, payment ledger, and invoice metadata from Settings → Security & Data → Export Workspace Data, and download PDF invoices. You can also delete your account and workspace records (including uploaded ID document files in storage) from Settings → Security & Data → Delete Account & Data by typing DELETE, except where a longer retention period is required by law, tax, security, or dispute-resolution obligations.',
    ],
  },
  {
    id: 'your-rights',
    title: '8. Your Rights & Privacy Choices',
    body: [
      'Depending on your jurisdiction, you have the right to access, correct, export, restrict, or delete personal information we hold about you, as well as withdraw optional consent such as notification preferences inside Settings → Notifications.',
    ],
  },
  {
    id: 'childrens-privacy',
    title: '9. Children’s Privacy',
    body: [
      `${BRAND_META.name} is designed for commercial rental business operators and is not intended for individuals under 18 years of age. We do not knowingly collect personal information from minors.`,
    ],
  },
  {
    id: 'policy-updates',
    title: '10. Changes to This Policy',
    body: [
      'We may update this Privacy Policy periodically as our platform grows. Material changes will be reflected on this page with an updated effective date.',
      `Operator: ${LEGAL_CONFIG.entityName} · Address: ${LEGAL_CONFIG.businessAddress} · GSTIN: ${LEGAL_CONFIG.gstin}`,
    ],
  },
] as const;

interface PrivacyPolicyProps {
  isAuthenticated?: boolean;
}

export default function PrivacyPolicy({ isAuthenticated = false }: PrivacyPolicyProps) {
  return (
    <PublicLayout isAuthenticated={isAuthenticated}>
      {() => (
        <>
          <SeoHead
            title="Privacy Policy"
            description={`Read how ${BRAND_META.name} collects, protects, and manages your rental business data across our Web application (and upcoming Android and iOS apps).`}
            path={ROUTES.PRIVACY}
          />

          <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="border-edge mb-10 border-b pb-8">
              <p className="text-brand-text mb-2 text-xs font-bold tracking-widest uppercase">
                Legal
              </p>
              <h1 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-4xl">
                Privacy Policy
              </h1>
              <p className="text-ink-muted mt-2 text-sm">
                Effective date: December {BRAND_META.year} · Applies to the {BRAND_META.name} Web
                application (and upcoming Android &amp; iOS apps)
              </p>
            </div>

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              {/* Sticky Desktop Table of Contents */}
              <aside className="hidden lg:col-span-3 lg:block">
                <div className="bg-surface border-edge sticky top-24 rounded-2xl border p-4">
                  <p className="text-ink mb-3 text-xs font-bold tracking-wider uppercase">
                    On this page
                  </p>
                  <nav className="space-y-1.5" aria-label="Privacy policy sections">
                    {SECTIONS.map((s) => (
                      <a
                        key={s.id}
                        href={`#${s.id}`}
                        className="text-ink-secondary hover:text-brand block text-xs leading-snug transition-colors"
                      >
                        {s.title}
                      </a>
                    ))}
                  </nav>
                </div>
              </aside>

              {/* Policy Content */}
              <article className="space-y-8 lg:col-span-9">
                {SECTIONS.map((section) => (
                  <section key={section.id} id={section.id} className="scroll-mt-24 space-y-2.5">
                    <h2 className="font-display text-ink text-lg font-bold sm:text-xl">
                      {section.title}
                    </h2>
                    {section.body.map((para) => (
                      <p
                        key={para}
                        className="text-ink-secondary text-sm leading-relaxed"
                      >
                        {para}
                      </p>
                    ))}
                  </section>
                ))}

                <section className="bg-surface-alt border-edge rounded-2xl border p-6">
                  <h2 className="font-display text-ink mb-2 text-lg font-bold">
                    11. Contact Our Privacy Team
                  </h2>
                  <p className="text-ink-secondary text-sm leading-relaxed">
                    For privacy inquiries, data exports, or account deletion requests, reach us at{' '}
                    <a
                      href={`mailto:${LEGAL_CONFIG.supportEmail}`}
                      className="text-brand font-semibold hover:underline"
                    >
                      {LEGAL_CONFIG.supportEmail}
                    </a>
                    , call{' '}
                    <a
                      href={SUPPORT_CONTACT.telUrl}
                      className="text-brand font-semibold hover:underline"
                    >
                      {SUPPORT_CONTACT.phone}
                    </a>
                    , review our{' '}
                    <Link to={ROUTES.REFUND} className="text-brand font-semibold hover:underline">
                      Refund &amp; Cancellation Policy
                    </Link>
                    , or visit our{' '}
                    <Link to={ROUTES.CONTACT} className="text-brand font-semibold hover:underline">
                      Contact page
                    </Link>
                    .
                  </p>
                </section>
              </article>
            </div>
          </section>
        </>
      )}
    </PublicLayout>
  );
}
