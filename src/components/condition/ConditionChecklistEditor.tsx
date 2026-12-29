import { AlertTriangle, CheckCircle2, HelpCircle, Lock } from 'lucide-react';
import {
  CONDITION_NOTE_MAX_LENGTH,
  type ChecklistItemStatus,
  type ChecklistSnapshotItem,
} from '@/lib/domain/conditionChecklists';

interface ConditionChecklistEditorProps {
  items: ChecklistSnapshotItem[];
  onChange?: (next: ChecklistSnapshotItem[]) => void;
  readOnly?: boolean;
  lockedLabel?: string;
  compact?: boolean;
}

const STATUS_BUTTONS: Array<{
  value: ChecklistItemStatus;
  label: string;
  activeClass: string;
  icon: typeof CheckCircle2;
}> = [
  {
    value: 'ok',
    label: 'OK',
    activeClass: 'bg-success text-success-contrast border-success',
    icon: CheckCircle2,
  },
  {
    value: 'damaged',
    label: 'Damaged',
    activeClass: 'bg-danger text-white border-danger',
    icon: AlertTriangle,
  },
  {
    value: 'missing',
    label: 'Missing',
    activeClass: 'bg-warning text-white border-warning',
    icon: HelpCircle,
  },
];

export function ConditionChecklistEditor({
  items,
  onChange,
  readOnly = false,
  lockedLabel,
  compact = false,
}: ConditionChecklistEditorProps) {
  const handleStatusChange = (index: number, status: ChecklistItemStatus) => {
    if (readOnly || !onChange) return;
    const next = items.map((item, idx) => (idx === index ? { ...item, status } : item));
    onChange(next);
  };

  const handleNoteChange = (index: number, note: string) => {
    if (readOnly || !onChange) return;
    const next = items.map((item, idx) =>
      idx === index ? { ...item, note: note.slice(0, CONDITION_NOTE_MAX_LENGTH) } : item,
    );
    onChange(next);
  };

  if (items.length === 0) {
    return (
      <p className="text-ink-muted py-2 text-xs italic">
        No checklist items recorded.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {lockedLabel && (
        <div className="text-ink-muted flex items-center gap-1.5 text-[11px] font-semibold">
          <Lock className="h-3 w-3 shrink-0" />
          <span>{lockedLabel}</span>
        </div>
      )}
      <ul className="space-y-2">
        {items.map((item, idx) => {
          const isDamaged = item.status === 'damaged';
          const isMissing = item.status === 'missing';
          const rowBorder = isDamaged
            ? 'border-danger-border bg-danger-tint/40'
            : isMissing
              ? 'border-warning-border bg-warning-tint/40'
              : 'border-edge bg-surface-field';

          return (
            <li
              key={item.id}
              className={`rounded-xl border transition-colors ${compact ? 'p-2' : 'p-2.5'} ${rowBorder}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-ink text-xs font-semibold">{item.label}</span>
                {readOnly ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                      isDamaged
                        ? 'bg-danger-tint text-danger border-danger-border'
                        : isMissing
                          ? 'bg-warning-tint text-warning border-warning-border'
                          : 'bg-success-tint text-success border-success-border'
                    }`}
                  >
                    {isDamaged ? 'Damaged' : isMissing ? 'Missing' : 'OK'}
                  </span>
                ) : (
                  <div
                    role="group"
                    aria-label={`${item.label} status`}
                    className="flex items-center gap-1"
                  >
                    {STATUS_BUTTONS.map((btn) => {
                      const active = item.status === btn.value;
                      const Icon = btn.icon;
                      return (
                        <button
                          key={btn.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleStatusChange(idx, btn.value)}
                          className={`inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                            active
                              ? btn.activeClass
                              : 'border-edge-strong bg-surface text-ink-secondary hover:bg-surface-muted'
                          }`}
                        >
                          <Icon className="h-3 w-3 shrink-0" />
                          {btn.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {(isDamaged || isMissing || item.note) &&
                (readOnly ? (
                  item.note && (
                    <p className="text-ink-secondary mt-1.5 text-[11px]">{item.note}</p>
                  )
                ) : (
                  <input
                    type="text"
                    aria-label={`Note for ${item.label}`}
                    placeholder={
                      isDamaged
                        ? 'Describe damage (e.g. hairline scratch on front ring)'
                        : isMissing
                          ? 'Describe missing part'
                          : 'Optional note'
                    }
                    value={item.note || ''}
                    onChange={(e) => handleNoteChange(idx, e.target.value)}
                    className="border-edge-strong bg-surface text-ink focus:ring-focus focus:border-brand mt-2 h-8 w-full rounded-lg border px-2.5 text-xs focus:ring-2 focus:outline-none"
                  />
                ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
