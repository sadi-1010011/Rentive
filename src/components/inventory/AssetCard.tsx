import { motion } from 'motion/react';
import { MoreVertical } from 'lucide-react';
import { StatusBadge } from '@/components/ui';
import { EASE_OUT_EXPO } from '@/lib/motion';
import type { Asset } from '@/types';

interface AssetCardProps {
  asset: Asset;
  totalUnits: number;
  availableUnits: number;
  currencySymbol: string;
  onSelect: (assetId: string) => void;
  onOpenActions: (asset: Asset) => void;
}

export function AssetCard({
  asset,
  totalUnits,
  availableUnits,
  currencySymbol,
  onSelect,
  onOpenActions,
}: AssetCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
      className="bg-surface border-edge hover:border-brand/40 group relative flex items-center gap-3.5 rounded-2xl border p-3.5 shadow-sm transition-[border-color,box-shadow] duration-150 hover:shadow-md md:p-4"
    >
      <button
        type="button"
        aria-label={`View details for ${asset.name}`}
        onClick={() => onSelect(asset.id)}
        className="absolute inset-0 z-0 cursor-pointer rounded-2xl"
      />

      <div className="bg-surface-muted pointer-events-none relative z-10 h-20 w-20 shrink-0 overflow-hidden rounded-xl md:h-24 md:w-24">
        <img
          src={asset.image}
          alt={asset.name}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          referrerPolicy="no-referrer"
        />
      </div>

      <div className="pointer-events-none relative z-10 flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3
              title={asset.name}
              className="text-ink group-hover:text-brand line-clamp-1 min-w-0 text-base leading-snug font-bold transition-colors"
            >
              {asset.name}
            </h3>
            <button
              type="button"
              onClick={() => onOpenActions(asset)}
              aria-label={`Actions for ${asset.name}`}
              className="text-ink-subtle hover:text-ink hover:bg-surface-muted pointer-events-auto relative z-20 -mt-1 -mr-1.5 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors sm:h-8 sm:w-8"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-ink-muted truncate font-mono">
              {asset.category} · {asset.sku}
            </span>
            {totalUnits > 1 && (
              <span
                className={`shrink-0 font-bold tabular-nums ${
                  availableUnits === 0 ? 'text-danger' : 'text-ink-secondary'
                }`}
              >
                {availableUnits}/{totalUnits} free
              </span>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <StatusBadge status={asset.status} type="asset" />
            {asset.healthScore < 75 && (
              <span className="text-warning text-[10px] font-bold tabular-nums">
                {asset.healthScore}% hlth
              </span>
            )}
          </div>
          <span className="text-brand shrink-0 text-sm font-extrabold whitespace-nowrap tabular-nums">
            {currencySymbol}
            {asset.rate.toLocaleString('en-IN')}
            <span className="text-ink-muted text-[11px] font-medium">/day</span>
          </span>
        </div>
      </div>
    </motion.div>
  );
}
