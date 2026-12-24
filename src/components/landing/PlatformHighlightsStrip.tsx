import { Clock, Globe2, ShieldCheck, Smartphone } from 'lucide-react';

const HIGHLIGHTS = [
  { icon: Smartphone, label: 'Works on Web', sub: 'Android & iOS coming soon' },
  { icon: Clock, label: 'Guided Setup', sub: '3-step onboarding' },
  { icon: Globe2, label: '4 Currencies · 6 Zones', sub: 'INR, USD, EUR, GBP' },
  { icon: ShieldCheck, label: 'Row-Level Security', sub: 'Workspace-isolated data' },
] as const;

export function PlatformHighlightsStrip() {
  return (
    <section className="border-edge bg-surface border-y py-6 sm:py-7">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 min-[420px]:grid-cols-2 sm:gap-5 sm:px-6 lg:grid-cols-4 lg:gap-6 lg:px-8">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center gap-3">
              <div className="bg-brand-tint text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                <Icon className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-ink text-xs font-bold sm:text-[13px]">{item.label}</p>
                <p className="text-ink-muted text-[11px]">{item.sub}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
