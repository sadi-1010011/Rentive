import { CheckCircle, Clock, Wrench } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { MaintenanceLog } from '@/types';

interface AssetMaintenanceTabProps {
  maintenanceLogs: MaintenanceLog[];
  nextServiceDate: string;
  currencySymbol: string;
  isCompleting: boolean;
  onOpenScheduleModal: () => void;
  onCompleteLog: (logId: string) => void;
}

export function AssetMaintenanceTab({
  maintenanceLogs,
  nextServiceDate,
  currencySymbol,
  isCompleting,
  onOpenScheduleModal,
  onCompleteLog,
}: AssetMaintenanceTabProps) {
  return (
    <div className="space-y-6">
      <section data-purpose="health-summary">
        <div className="border-info-border bg-info-tint space-y-4 rounded-2xl border p-5">
          <div className="flex items-start gap-4">
            <div className="bg-surface text-info border-info-border flex items-center justify-center rounded-full border p-3 shadow-sm">
              <Wrench className="h-6 w-6 stroke-[1.5]" />
            </div>
            <div>
              <h3 className="text-info text-lg font-semibold">Maintenance Health</h3>
              <p className="text-ink-secondary mt-1">
                Next Service Due:{' '}
                <span className="text-info font-bold">{nextServiceDate}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenScheduleModal}
            className="bg-brand hover:bg-brand-hover active:bg-brand-active text-brand-contrast w-full cursor-pointer rounded-xl py-3.5 text-sm font-bold shadow-md transition-all active:scale-95"
          >
            Schedule Maintenance
          </button>
        </div>
      </section>

      <section data-purpose="maintenance-history" className="space-y-4">
        <h3 className="text-ink text-lg font-bold">Maintenance Logs</h3>
        {maintenanceLogs.length === 0 ? (
          <div className="bg-surface border-edge-strong text-ink-muted rounded-2xl border border-dashed p-6 text-center text-xs italic">
            No maintenance logs recorded for this asset yet.
          </div>
        ) : (
          <div className="border-edge relative ml-4 space-y-6 border-l-2 pl-6">
            {maintenanceLogs.map((log) => (
              <div key={log.id} className="group relative">
                <div className="bg-canvas border-surface absolute top-1 -left-7.75 rounded-full border-2 p-1">
                  {log.status === 'Completed' ? (
                    <CheckCircle className="text-success h-5 w-5" />
                  ) : (
                    <Clock className="text-warning h-5 w-5 animate-pulse motion-reduce:animate-none" />
                  )}
                </div>

                <div className="bg-surface border-edge hover:border-edge-strong space-y-2 rounded-xl border p-4 shadow-sm transition-all">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-ink font-semibold break-words">{log.title}</h4>
                      <span
                        className={`mt-1 inline-block rounded border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                          log.status === 'Completed'
                            ? 'bg-success-tint border-success-border text-success'
                            : 'bg-warning-tint border-warning-border text-warning'
                        }`}
                      >
                        {log.status}
                      </span>
                    </div>
                    <span className="text-ink-muted font-mono text-[10px] font-bold whitespace-nowrap uppercase">
                      {log.date}
                    </span>
                  </div>
                  <p className="text-ink-muted text-xs leading-relaxed">{log.description}</p>
                  <p className="text-ink-secondary pt-1 text-xs">
                    Technician: <strong className="text-ink font-semibold">{log.technician}</strong>{' '}
                    • Cost:{' '}
                    <strong className="text-ink font-semibold tabular-nums">
                      {formatCurrency(Number(log.cost), currencySymbol)}
                    </strong>
                  </p>
                  {log.status !== 'Completed' && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => onCompleteLog(log.id)}
                        disabled={isCompleting}
                        className="bg-success text-success-contrast hover:bg-success/90 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        Mark Completed
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
