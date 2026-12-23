import { ArrowRight, Eye } from 'lucide-react';

interface DemoBannerProps {
  onCreateAccount: () => void;
}

export function DemoBanner({ onCreateAccount }: DemoBannerProps) {
  return (
    <div
      role="status"
      className="bg-brand-tint border-brand-accent/40 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs shadow-xs sm:px-4"
    >
      <div className="text-ink flex items-center gap-2 font-semibold">
        <Eye className="text-brand-accent h-4 w-4 shrink-0" />
        <span>Demo Workspace · Sample camera-rental data</span>
      </div>
      <button
        type="button"
        onClick={onCreateAccount}
        className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors"
      >
        Create Free Account
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
