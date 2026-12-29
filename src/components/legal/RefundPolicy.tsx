import { Link } from 'react-router-dom';
import { PublicLayout } from '@/components/landing/PublicLayout';
import { SeoHead } from '@/components/shared/SeoHead';
import { ROUTES } from '@/constants';
import { LEGAL_CONFIG } from '@/constants/legal';
import { BRAND_META, SUPPORT_CONTACT } from '@/constants/marketing';

const SECTIONS = [
  {
    id: 'prepaid-model',
    title: '1. Prepaid Plans — Manual Renewal Only',
    body: [
      `${BRAND_META.name} paid plans (Starter, Growth, and Business) operate on a prepaid one-time payment model for the selected monthly or annual period.`,
      'There is no automatic recurring debit or auto-renewal. At the end of your paid period, your plan expires unless you choose to renew it manually from Settings → Subscription.',
    ],
  },
  {
    id: 'cancellation',
    title: '2. Cancellation Policy',
    body: [
      'Because plans do not auto-renew, you may stop renewing at any time with no further charges. If you stop using a paid plan during an active period, access continues until the end of the already-paid period.',
      'You can export your workspace data (JSON/CSV) or permanently delete your account from Settings → Security & Data at any time.',
    ],
  },
  {
    id: 'refunds',
    title: '3. Refund Policy',
    body: [
      'Prepaid subscription fees are non-refundable for partial or unused billing periods, except where required by applicable law or in cases of verified duplicate/erroneous charges.',
      `If you believe you were charged in error or experienced a duplicate payment, email ${LEGAL_CONFIG.supportEmail} with your Razorpay Payment ID and receipt reference within 7 days so our team can review it.`,
    ],
  },
  {
    id: 'receipts-tax',
    title: '4. Payment Receipts & Tax Invoices',
    body: [
      'Displayed subscription prices are GST-inclusive in INR — checkout charges the exact displayed plan price with no extra tax added on top.',
      'After payment confirmation, you can download a payment receipt from Settings → Subscription. Formal GST tax-invoice formatting (including SAC code and operator GSTIN) is subject to owner/CA confirmation.',
    ],
  },
  {
    id: 'data-retention',
    title: '5. Data Retention After Expiry',
    body: [
      'After a 14-day trial or paid plan expires, workspace data is retained for 30 days so you can export or reactivate, then deleted or anonymised following manual review, unless a longer retention period is required for legal, tax, security, or dispute purposes.',
    ],
  },
  {
    id: 'operator-details',
    title: '6. Operator Details & Jurisdiction',
    body: [
      `Legal Entity: ${LEGAL_CONFIG.entityName}`,
      `Registered Address: ${LEGAL_CONFIG.businessAddress}`,
      `GSTIN: ${LEGAL_CONFIG.gstin}`,
      `Governing Law & Jurisdiction: ${LEGAL_CONFIG.jurisdiction}`,
    ],
  },
] as const;

interface RefundPolicyProps {
  isAuthenticated?: boolean;
}

export default function RefundPolicy({ isAuthenticated = false }: RefundPolicyProps) {
  return (
    <PublicLayout isAuthenticated={isAuthenticated}>
      {() => (
        <>
          <SeoHead
            title="Refund & Cancellation Policy"
            description={`Read ${BRAND_META.name}'s refund, cancellation, prepaid manual-renewal, and 30-day data retention policy.`}
            path={ROUTES.REFUND}
          />

          <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="border-edge mb-10 border-b pb-8">
              <p className="text-brand-text mb-2 text-xs font-bold tracking-widest uppercase">
                Legal
              </p>
              <h1 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-4xl">
                Refund &amp; Cancellation Policy
              </h1>
              <p className="text-ink-muted mt-2 text-sm">
                Effective date: December {BRAND_META.year} · Applies to prepaid {BRAND_META.name}{' '}
                plans (manual renewal, no auto-charge)
              </p>
              {LEGAL_CONFIG.hasPendingPlaceholders && (
                <p className="border-warning-border bg-warning-tint text-warning mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium">
                  Draft structure pending owner/legal review: bracketed operator, GSTIN, and
                  jurisdiction fields must be configured before paid public launch.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <aside className="hidden lg:col-span-3 lg:block">
                <div className="bg-surface border-edge sticky top-24 rounded-2xl border p-4">
                  <p className="text-ink mb-3 text-xs font-bold tracking-wider uppercase">
                    On this page
                  </p>
                  <nav className="space-y-1.5" aria-label="Refund policy sections">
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
                  <h2 className="font-display text-ink mb-2 text-lg font-bold">
                    7. Billing Support
                  </h2>
                  <p className="text-ink-secondary text-sm leading-relaxed">
                    Questions about a payment, refund, or cancellation? Email{' '}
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
                    , or review our{' '}
                    <Link to={ROUTES.TERMS} className="text-brand font-semibold hover:underline">
                      Terms of Service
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
