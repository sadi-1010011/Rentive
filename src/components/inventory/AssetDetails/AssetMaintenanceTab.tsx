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
        <div className="space-y-4 rounded-2xl border border-[#d0ddff] bg-[#e8eeff] p-5 dark:border-[#2d4375] dark:bg-[#162038]">
          <div className="flex items-start gap-4">
            <div className="flex items-center justify-center rounded-full bg-white p-3 text-[#1a43e5] shadow-sm dark:bg-[#1e2d4f] dark:text-[#7da2ff]">
              <Wrench className="h-6 w-6 stroke-[1.5]" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[#1a43e5] dark:text-[#7da2ff]">
                Maintenance Health
              </h3>
              <p className="dark:text-ink-secondary mt-1 text-gray-800">
                Next Service Due:{' '}
                <span className="font-bold text-[#1a43e5] dark:text-[#7da2ff]">
                  {nextServiceDate}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenScheduleModal}
            className="w-full cursor-pointer rounded-xl bg-[#1a43e5] py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#1231be] active:scale-95"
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
                <div className="bg-canvas dark:border-surface absolute top-1 -left-7.75 rounded-full border-2 border-white p-1 text-green-600">
                  {log.status === 'Completed' ? (
                    <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                  ) : (
                    <Clock className="h-5 w-5 animate-pulse text-orange-500 dark:text-orange-400" />
                  )}
                </div>

                <div className="bg-surface border-edge hover:border-edge-strong space-y-2 rounded-xl border p-4 shadow-sm transition-all">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-ink font-semibold break-words">{log.title}</h4>
                      <span
                        className={`mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                          log.status === 'Completed'
                            ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300'
                            : 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                        }`}
                      >
                        {log.status}
                      </span>
                    </div>
                    <span className="text-ink-muted font-mono text-[10px] font-bold whitespace-nowrap uppercase">
                      {log.date}
                    </span>
                  </div>
                  <p className="text-ink-subtle text-xs leading-relaxed">{log.description}</p>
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
                        className="bg-success cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1a4a20] disabled:opacity-50"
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
