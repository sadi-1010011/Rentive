import { Skeleton } from '@/components/ui';

interface FleetCounts {
  all: number;
  available: number;
  rented: number;
  maintenance: number;
  archived?: number;
}

interface FleetStatusStripProps {
  statusFilter: string;
  counts: FleetCounts;
  isLoading?: boolean;
  isError?: boolean;
  onChange: (status: string) => void;
}

export function FleetStatusStrip({
  statusFilter,
  counts,
  isLoading = false,
  isError = false,
  onChange,
}: FleetStatusStripProps) {
  const showArchived = !isLoading && !isError && ((counts.archived ?? 0) > 0 || statusFilter === 'Archived');
  const segments = [
    { key: 'All', label: 'All', count: counts.all },
    { key: 'Available', label: 'Avail', count: counts.available },
    { key: 'Rented', label: 'Rented', count: counts.rented },
    { key: 'Maintenance', label: 'Maint', count: counts.maintenance },
    ...(showArchived
      ? [{ key: 'Archived', label: 'Arch', count: counts.archived ?? 0 }]
      : []),
  ];

  return (
    <div
      className={`bg-surface border-edge no-scrollbar flex items-center gap-1 overflow-x-auto rounded-2xl border p-1 shadow-xs sm:grid ${
        showArchived ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
      }`}
    >
      {segments.map((seg) => {
        const active = statusFilter === seg.key;
        return (
          <button
            key={seg.key}
            type="button"
            onClick={() => onChange(seg.key)}
            className={`flex shrink-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition-colors sm:px-2 ${
              active ? 'bg-brand-tint text-brand shadow-2xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span>{seg.label}</span>
            {isLoading ? (
              <Skeleton className="h-3 w-5 rounded" />
            ) : (
              <span className={`tabular-nums ${active ? 'text-brand' : 'text-ink-secondary'}`}>
                {isError ? '—' : seg.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
