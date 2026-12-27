import { StatusBadge } from '@/components/ui';
import { formatCurrency } from '@/lib/utils';
import type { Asset, AssetStatus } from '@/types';

interface AssetHeroGalleryProps {
  asset: Asset;
  effectiveStatus: AssetStatus;
  calculatedUtilization: number;
  currencySymbol: string;
  onOpenLightbox: () => void;
}

export function AssetHeroGallery({
  asset,
  effectiveStatus,
  calculatedUtilization,
  currencySymbol,
  onOpenLightbox,
}: AssetHeroGalleryProps) {
  return (
    <div className="space-y-3 md:space-y-4">
      <section className="bg-surface-muted border-edge group relative aspect-16/10 w-full overflow-hidden rounded-2xl border shadow-sm sm:aspect-4/3 md:aspect-square">
        <button
          type="button"
          onClick={onOpenLightbox}
          aria-label={`View full image of ${asset.name}`}
          className="block h-full w-full cursor-zoom-in"
        >
          <img
            alt={asset.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            src={asset.image}
            referrerPolicy="no-referrer"
          />
        </button>
      </section>

      <section className="hidden p-1 md:block" data-purpose="product-info">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 title={asset.name} className="text-ink break-words text-2xl font-bold">
              {asset.name}
            </h2>
            <p className="text-ink-subtle mt-1 text-sm">
              SKU: <span className="text-ink font-bold">{asset.sku}</span>
            </p>
          </div>
          <div className="flex shrink-0">
            <StatusBadge status={effectiveStatus} type="asset" />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2.5 md:gap-3" data-purpose="stats-summary">
        <div className="bg-surface border-edge flex min-w-0 flex-col items-center justify-center rounded-xl border p-3 text-center shadow-sm md:p-4">
          <span className="text-brand max-w-full truncate text-base font-bold tabular-nums sm:text-xl md:text-2xl">
            {formatCurrency(asset.rate, currencySymbol)}
          </span>
          <span className="text-ink-muted mt-1 text-[10px] font-bold tracking-wider uppercase">
            Daily Rate
          </span>
        </div>
        <div className="bg-surface border-edge flex min-w-0 flex-col items-center justify-center rounded-xl border p-3 text-center shadow-sm md:p-4">
          <span className="text-ink max-w-full truncate text-base font-bold tabular-nums sm:text-xl md:text-2xl">
            {calculatedUtilization}%
          </span>
          <span className="text-ink-muted mt-1 text-[10px] font-bold tracking-wider uppercase">
            Utilization
          </span>
        </div>
        <div className="bg-surface border-edge flex min-w-0 flex-col items-center justify-center rounded-xl border p-3 text-center shadow-sm md:p-4">
          <span className="text-ink max-w-full truncate text-base font-bold tabular-nums sm:text-xl md:text-2xl">
            {asset.healthScore}%
          </span>
          <span className="text-ink-muted mt-1 text-[10px] font-bold tracking-wider uppercase">
            Health Score
          </span>
        </div>
      </section>
    </div>
  );
}
