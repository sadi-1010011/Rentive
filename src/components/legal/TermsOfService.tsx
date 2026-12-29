import { Link } from 'react-router-dom';
import { PublicLayout } from '@/components/landing/PublicLayout';
import { SeoHead } from '@/components/shared/SeoHead';
import { ROUTES } from '@/constants';
import { LEGAL_CONFIG } from '@/constants/legal';
import { BRAND_META, SUPPORT_CONTACT } from '@/constants/marketing';

const SECTIONS = [
  {
    id: 'acceptance',
    title: '1. Acceptance of Terms',
    body: [
      `By accessing or using the ${BRAND_META.name} Web application or upcoming Android and iOS apps (the “Service”), you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree, please discontinue use of the Service.`,
    ],
  },
  {
    id: 'accounts',
    title: '2. Eligibility & Account Security',
    body: [
      'You must be at least 18 years old and authorized to act on behalf of the business you register. You agree to provide accurate account information and maintain the confidentiality of your login credentials.',
      'You are responsible for all activity carried out under your workspace account.',
    ],
  },
  {
    id: 'acceptable-use',
    title: '3. Acceptable Use',
    body: [
      'You may use the Service solely for lawful rental business operations. You agree not to probe, reverse-engineer, disrupt, scrape, overload, or bypass security controls or workspace isolation boundaries.',
    ],
  },
  {
    id: 'subscriptions',
    title: '4. Free Trial, Prepaid Plans & Billing',
    body: [
      'New workspaces may start with a 14-day free trial with no credit card required. Paid plans (Starter, Growth, Business, or custom arrangements) are prepaid one-time payments for the selected monthly or annual period at the GST-inclusive prices displayed on our pricing page, with no extra GST added at checkout.',
      'Plans operate on manual renewal only — there is no automatic recurring debit or auto-renewal. You may stop renewing anytime with no further charges. Subscription fees are non-refundable for partial billing periods except where required by applicable law or verified duplicate charges. After trial or prepaid plan expiry, account data is retained for 30 days so you can export or reactivate, then deleted or anonymised following manual review, unless a longer period is required for legal, tax, security or dispute purposes. You may request export or earlier deletion via support.',
    ],
  },
  {
    id: 'invoices-tax',
    title: '5. Invoices, Deposits & Tax Responsibility',
    body: [
      `${BRAND_META.name} provides tools to calculate subtotals, discounts, refundable security deposits, taxes, and itemized PDF invoices. You remain solely responsible for verifying tax rates (including GST or local taxes), contractual rental terms, and regulatory compliance applicable to your business.`,
    ],
  },
  {
    id: 'customer-data',
    title: '6. Ownership of Your Data',
    body: [
      'You retain full ownership of all inventory catalogs, booking records, customer lists, invoices, and reports you store in your workspace. You grant us a limited license solely to host, back up, and process this data to operate the Service for you.',
    ],
  },
  {
    id: 'intellectual-property',
    title: '7. Intellectual Property',
    body: [
      `All software code, visual design systems, logos, trademarks, and documentation comprising ${BRAND_META.name} remain the exclusive property of ${BRAND_META.name} and its licensors.`,
    ],
  },
  {
    id: 'availability',
    title: '8. Service Availability & Updates',
    body: [
      'We strive to maintain high availability and regularly ship improvements across our Web application (and upcoming Android and iOS apps). Temporary maintenance windows or updates may occasionally interrupt access; where practical, we aim to minimize disruption.',
    ],
  },
  {
    id: 'liability',
    title: '9. Disclaimers & Limitation of Liability',
    body: [
      `To the maximum extent permitted by law, ${BRAND_META.name} is provided “as is” without warranties of uninterrupted operation or fitness for a particular purpose. In no event shall ${BRAND_META.name} be liable for indirect, incidental, special, or consequential damages, including lost rental revenue or disputes between you and your customers.`,
    ],
  },
  {
    id: 'termination',
    title: '10. Suspension & Termination',
    body: [
      'You may stop using the Service or request account deletion at any time. We may suspend or terminate access if these Terms are violated or to protect the security of the platform and other customers.',
    ],
  },
  {
    id: 'changes',
    title: '11. Updates to These Terms',
    body: [
      'We may revise these Terms from time to time. Continued use of the Service after updated Terms are published constitutes acceptance of the revised Terms.',
    ],
  },
  {
    id: 'operator',
    title: '12. Operator Details & Governing Law',
    body: [
      `Legal Entity: ${LEGAL_CONFIG.entityName}`,
      `Registered Address: ${LEGAL_CONFIG.businessAddress}`,
      `GSTIN: ${LEGAL_CONFIG.gstin}`,
      `Governing Law & Jurisdiction: ${LEGAL_CONFIG.jurisdiction}`,
    ],
  },
] as const;

interface TermsOfServiceProps {
  isAuthenticated?: boolean;
}

export default function TermsOfService({ isAuthenticated = false }: TermsOfServiceProps) {
  return (
    <PublicLayout isAuthenticated={isAuthenticated}>
      {() => (
        <>
          <SeoHead
            title="Terms of Service"
            description={`Read the Terms of Service governing your use of ${BRAND_META.name} rental management software on Web (and upcoming Android and iOS apps).`}
            path={ROUTES.TERMS}
          />

          <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="border-edge mb-10 border-b pb-8">
              <p className="text-brand-text mb-2 text-xs font-bold tracking-widest uppercase">
                Legal
              </p>
              <h1 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-4xl">
                Terms of Service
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
                  <nav className="space-y-1.5" aria-label="Terms of service sections">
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

              {/* Content */}
              <article className="space-y-8 lg:col-span-9">
                {SECTIONS.map((section) => (
                  <section key={section.id} id={section.id} className="scroll-mt-24 space-y-2.5">
                    <h2 className="font-display text-ink text-lg font-bold sm:text-xl">
                      {section.title}
                    </h2>
                    {section.body.map((para) => (
                      <p key={para} className="text-ink-secondary text-sm leading-relaxed">
                        {para}
                      </p>
                    ))}
                  </section>
                ))}

                <section className="bg-surface-alt border-edge rounded-2xl border p-6">
                  <h2 className="font-display text-ink mb-2 text-lg font-bold">13. Contact</h2>
                  <p className="text-ink-secondary text-sm leading-relaxed">
                    Questions about these terms? Email{' '}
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
                    , read our{' '}
                    <Link to={ROUTES.REFUND} className="text-brand font-semibold hover:underline">
                      Refund &amp; Cancellation Policy
                    </Link>
                    , or reach us through our{' '}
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
