import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { ROUTES } from '@/constants';

interface InventoryStatusCardProps {
  availablePct: number;
  rentedPct: number;
  maintenancePct: number;
  bookedLabel?: string;
}

export function InventoryStatusCard({
  availablePct,
  rentedPct,
  maintenancePct,
  bookedLabel = 'Rented Out',
}: InventoryStatusCardProps) {
  const navigate = useNavigate();

  const rows = [
    { label: 'Available', pct: availablePct, barClass: 'bg-[#00e676]' },
    { label: bookedLabel, pct: rentedPct, barClass: 'bg-[#2979ff]' },
    { label: 'Maintenance', pct: maintenancePct, barClass: 'bg-[#ff1744]' },
  ];

  return (
    <div className="bg-surface border-edge relative flex h-full flex-col overflow-hidden rounded-2xl border p-6 shadow-sm md:p-5 lg:p-6">
      <div className="flex-1">
        <h4 className="text-ink mb-1 text-lg font-bold md:text-base lg:text-lg">
          Inventory Status
        </h4>
        <p className="text-ink-secondary dark:text-ink-muted mb-6 text-sm md:mb-4 md:text-[13px]">
          Real-time status of your assets.
        </p>

        <div className="mb-6 space-y-4 md:mb-5 md:space-y-3">
          {rows.map((row) => (
            <div key={row.label}>
              <div className="mb-1.5 flex justify-between text-xs font-semibold">
                <span className="text-ink-secondary">{row.label}</span>
                <span className="text-ink">{row.pct}%</span>
              </div>
              <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${row.barClass}`}
                  style={{ width: `${row.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <Button
        variant="primary"
        size="lg"
        onClick={() => navigate(ROUTES.INVENTORY)}
        className="dark:bg-brand dark:hover:bg-brand-hover mt-auto min-h-12 w-full bg-[#111111] hover:bg-[#222222] md:min-h-10 md:py-2.5 md:text-sm"
      >
        Manage Inventory
      </Button>
    </div>
  );
}
