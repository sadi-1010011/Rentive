import { CheckCircle2, ChevronRight, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '@/components/ui';
import { ROUTES } from '@/constants';
import { getTimezoneLabel, type AgendaItem } from '@/lib/domain';

interface TodayAgendaListProps {
  items: AgendaItem[];
  isUpdating: boolean;
  onViewDetails: (item: AgendaItem) => void;
  onTriggerAction: (item: AgendaItem) => void;
}

export function TodayAgendaList({
  items,
  isUpdating,
  onViewDetails,
  onTriggerAction,
}: TodayAgendaListProps) {
  const navigate = useNavigate();

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-ink-muted text-xs font-bold tracking-widest uppercase">
          Today's Agenda
        </h3>
        <button
          type="button"
          onClick={() => navigate(ROUTES.CALENDAR)}
          className="text-brand-text hover:text-brand-hover flex cursor-pointer items-center gap-1 text-xs font-bold transition-colors"
        >
          View Calendar <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="bg-surface border-edge divide-edge divide-y rounded-2xl border shadow-sm">
        {items.map((item) => {
          const [timeValue, meridiem] = item.time.split(' ');
          const tzLabel = item.timezoneLabel || (item.timezone ? getTimezoneLabel(item.timezone) : '');
          return (
            <div
              key={item.id}
              className={`hover:bg-surface-alt flex flex-col justify-between gap-4 p-4 transition-all lg:flex-row lg:items-center ${
                item.isCompleted ? 'bg-surface-alt opacity-60' : ''
              }`}
            >
              <div className="flex w-full items-start gap-4">
                <div className="flex min-w-18.75 shrink-0 flex-col items-center pt-0.5">
                  <span className="text-ink text-sm font-extrabold tabular-nums">{timeValue}</span>
                  <span className="text-ink-muted text-[10px] font-bold">
                    {meridiem}
                    {tzLabel ? ` ${tzLabel}` : ''}
                  </span>
                  <StatusBadge
                    status={item.isCompleted ? 'Completed' : item.status}
                    type="booking"
                    className="mt-1.5 px-1.5 py-0.5 text-[9px]"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 lg:flex-row lg:items-center lg:gap-4">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <h4 className="text-ink text-sm font-bold break-words">{item.assetName}</h4>
                      <span className="text-brand-text bg-brand-tint border-brand/25 hidden rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-widest whitespace-nowrap uppercase md:block">
                        {item.type}
                      </span>
                    </div>
                    <p className="text-ink-secondary text-xs font-medium break-words">
                      Renter: <span className="text-ink font-semibold">{item.renter}</span>
                    </p>
                  </div>

                  <div className="mt-1 flex w-full flex-col gap-1 lg:mt-0 lg:w-auto lg:items-end">
                    <div className="flex w-full items-center gap-2 lg:w-auto">
                      <button
                        type="button"
                        onClick={() => onViewDetails(item)}
                        className="border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle hover:border-edge-strong text-ink group flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border p-2 transition-all"
                        title="View Details"
                        aria-label={`View details for ${item.assetName}`}
                      >
                        <ExternalLink className="text-ink-muted group-hover:text-ink h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={item.isDisabled || isUpdating}
                        aria-describedby={
                          item.isDisabled && item.disabledReason
                            ? `agenda-reason-${item.id}`
                            : undefined
                        }
                        onClick={() => onTriggerAction(item)}
                        className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all lg:flex-none ${
                          item.isDisabled
                            ? 'bg-surface-subtle text-ink-muted cursor-not-allowed'
                            : 'bg-brand hover:bg-brand-hover active:bg-brand-active text-brand-contrast cursor-pointer shadow-sm'
                        }`}
                      >
                        {item.isCompleted ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                        {item.isCompleted ? item.actionCompletedText : item.actionText}
                      </button>
                    </div>
                    {!item.isCompleted && item.isDisabled && item.disabledReason && (
                      <p
                        id={`agenda-reason-${item.id}`}
                        className="text-warning text-[11px] font-medium"
                      >
                        {item.disabledReason}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {items.length === 0 && (
          <div className="text-ink-muted p-8 text-center text-sm italic">
            No items on the agenda for today.
          </div>
        )}
      </div>
    </div>
  );
}
