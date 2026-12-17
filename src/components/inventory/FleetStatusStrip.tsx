interface FleetCounts {
  all: number;
  available: number;
  rented: number;
  maintenance: number;
}

interface FleetStatusStripProps {
  statusFilter: string;
  counts: FleetCounts;
  onChange: (status: string) => void;
}

export function FleetStatusStrip({ statusFilter, counts, onChange }: FleetStatusStripProps) {
  const segments = [
    { key: 'All', label: 'All', count: counts.all },
    { key: 'Available', label: 'Avail', count: counts.available },
    { key: 'Rented', label: 'Rented', count: counts.rented },
    { key: 'Maintenance', label: 'Maint', count: counts.maintenance },
  ];

  return (
    <div className="bg-surface border-edge grid grid-cols-4 items-center gap-1 rounded-2xl border p-1 shadow-xs">
      {segments.map((seg) => {
        const active = statusFilter === seg.key;
        return (
          <button
            key={seg.key}
            type="button"
            onClick={() => onChange(seg.key)}
            className={`flex cursor-pointer items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold transition-colors ${
              active ? 'bg-brand-tint text-brand shadow-2xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span>{seg.label}</span>
            <span className={`tabular-nums ${active ? 'text-brand' : 'text-ink-secondary'}`}>
              {seg.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
