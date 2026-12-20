import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '@/components/landing/PublicLayout';
import { SeoHead } from '@/components/shared/SeoHead';
import { ROUTES } from '@/constants';

export default function NotFoundPage({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  return (
    <PublicLayout isAuthenticated={isAuthenticated}>
      {() => (
        <>
          <SeoHead
            title="Page Not Found"
            description="The page you requested could not be found."
            path="/404"
            noIndex
          />
          <section className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center sm:py-32">
            <div className="bg-brand-tint text-brand mb-6 flex h-16 w-16 items-center justify-center rounded-2xl">
              <Compass className="h-8 w-8" />
            </div>
            <p className="text-brand dark:text-brand-accent text-xs font-bold tracking-widest uppercase">
              Error 404
            </p>
            <h1 className="font-display text-ink mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              We couldn&apos;t find that page.
            </h1>
            <p className="text-ink-secondary mt-3 text-sm leading-relaxed">
              The link may be outdated or mistyped. Head back home or open your workspace dashboard.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LANDING}
                className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                {isAuthenticated ? 'Back to Dashboard' : 'Back to Home'}
              </Link>
              <Link
                to={ROUTES.CONTACT}
                className="border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex items-center rounded-xl border px-5 py-2.5 text-sm font-semibold transition-colors"
              >
                Contact Support
              </Link>
            </div>
          </section>
        </>
      )}
    </PublicLayout>
  );
}
