import { Download, Lock, ShieldCheck, Zap } from 'lucide-react';

const GUARANTEES = [
  {
    icon: ShieldCheck,
    title: 'Tenant-Isolated Security',
    desc: 'Every workspace is isolated via PostgreSQL Row Level Security (RLS) so each account only accesses its own records.',
  },
  {
    icon: Lock,
    title: 'Modern Authentication',
    desc: 'Protect your account with Supabase Auth supporting email/password, Google OAuth, and GitHub sign-in.',
  },
  {
    icon: Download,
    title: 'Export Your Data',
    desc: 'Download itemized PDF invoices and export CSV revenue & asset yield reports anytime you want.',
  },
  {
    icon: Zap,
    title: 'Built for Speed',
    desc: 'Mobile-first responsive design with Light, Dark, and System themes, filtering, and installable PWA support.',
  },
] as const;

export function TrustSecuritySection() {
  return (
    <section className="border-edge bg-surface-alt border-y py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {GUARANTEES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="space-y-3">
                <div className="bg-surface border-edge text-brand-accent flex h-10 w-10 items-center justify-center rounded-xl border shadow-xs">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-ink text-base font-bold">{item.title}</h3>
                <p className="text-ink-secondary text-xs leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
