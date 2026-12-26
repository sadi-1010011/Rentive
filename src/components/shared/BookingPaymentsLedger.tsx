import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Receipt, RotateCcw, ShieldCheck } from 'lucide-react';
import { bookingsApi } from '@/api';
import { Button } from '@/components/ui';
import { queryKeys, scopeQueryKey, useWorkspaceScope } from '@/hooks/queries/queryKeys';
import { toast } from '@/hooks/useToast';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { BookingStatus, PaymentLedgerKind, PaymentLedgerSummary } from '@/types';
import {
  getErrorMessage,
  type ApiBooking,
  type ApiPaymentEntry,
  type PaymentLedgerResponse,
} from '@/types/api';

const KIND_META: Record<
  PaymentLedgerKind,
  { label: string; badgeClass: string; prefix: string; isSystem?: boolean }
> = {
  rent_charge: {
    label: 'Rent Charge',
    badgeClass: 'bg-surface-muted text-ink font-semibold',
    prefix: '+',
    isSystem: true,
  },
  rent_credit: {
    label: 'Rent Credit',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    prefix: '-',
    isSystem: true,
  },
  advance: {
    label: 'Advance',
    badgeClass: 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300',
    prefix: '+',
  },
  balance: {
    label: 'Balance',
    badgeClass: 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300',
    prefix: '+',
  },
  deposit_hold: {
    label: 'Deposit Hold',
    badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    prefix: '',
  },
  deposit_refund: {
    label: 'Deposit Refund',
    badgeClass: 'bg-surface-muted text-ink-secondary',
    prefix: '-',
  },
  deposit_applied: {
    label: 'Deposit Applied',
    badgeClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    prefix: '+',
  },
  damage_fee: {
    label: 'Damage Fee',
    badgeClass: 'bg-[#ffdad6] text-[#93000a] dark:bg-red-950/60 dark:text-red-300',
    prefix: '+',
  },
  late_fee: {
    label: 'Late Fee',
    badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    prefix: '+',
  },
};

const PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'Bank', 'Deposit'] as const;

interface BookingPaymentsLedgerProps {
  bookingId: string;
  currencySymbol: string;
  defaultPendingAmount: number;
  defaultDepositAmount: number;
  isClosed?: boolean;
  onLedgerUpdated?: (newCollected?: number) => void;
  onReversalWarning?: (balanceAfterReversal: number | null) => void;
}

export function BookingPaymentsLedger({
  bookingId,
  currencySymbol,
  defaultPendingAmount,
  defaultDepositAmount,
  isClosed = false,
  onLedgerUpdated,
  onReversalWarning,
}: BookingPaymentsLedgerProps) {
  const queryClient = useQueryClient();
  const scope = useWorkspaceScope();
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<PaymentLedgerKind>(
    defaultPendingAmount > 0 ? 'balance' : 'deposit_refund',
  );
  const [amount, setAmount] = useState(
    defaultPendingAmount > 0 ? defaultPendingAmount.toFixed(2) : '',
  );
  const [method, setMethod] = useState<string>('UPI');
  const [note, setNote] = useState('');

  // Inline append-only reversal state
  const [reversingId, setReversingId] = useState<string | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [localReversalBalance, setLocalReversalBalance] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: scopeQueryKey(queryKeys.bookingPayments(bookingId), scope),
    queryFn: () => bookingsApi.listPayments(bookingId),
  });

  const syncCachesAfterLedgerChange = (
    newEntry: ApiPaymentEntry | undefined,
    nextSummary: PaymentLedgerSummary,
    nextBookingStatus?: string,
  ) => {
    queryClient.setQueryData<PaymentLedgerResponse>(
      scopeQueryKey(queryKeys.bookingPayments(bookingId), scope),
      (prev) => {
        const prevList = prev?.payments ?? [];
        const merged =
          newEntry && !prevList.some((p) => p.id === newEntry.id)
            ? [newEntry, ...prevList].sort(
                (a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime(),
              )
            : prevList;
        return {
          payments: merged,
          summary: nextSummary,
        };
      },
    );

    queryClient.setQueryData<ApiBooking[]>(
      scopeQueryKey(queryKeys.bookings, scope),
      (prev) => {
        if (!Array.isArray(prev)) return prev;
        return prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                ledger: nextSummary,
                ...(nextBookingStatus ? { status: nextBookingStatus as BookingStatus } : {}),
              }
            : b,
        );
      },
    );
  };

  const invalidateLedgerQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.bookingPayments(bookingId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.analyticsAll,
        refetchType: 'all',
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.dashboardMetrics,
        refetchType: 'all',
      }),
    ]);
  };

  const addMutation = useMutation({
    mutationFn: () =>
      bookingsApi.addPayment(bookingId, {
        amount: Number(amount),
        kind,
        method,
        note: note.trim() || undefined,
      }),
    onSuccess: (res) => {
      syncCachesAfterLedgerChange(res.payment, res.summary, res.bookingStatus);
      void invalidateLedgerQueries();
      toast.success('Ledger entry recorded');
      setShowForm(false);
      setNote('');
      if (res.summary.amountDue === 0) {
        setLocalReversalBalance(null);
        onReversalWarning?.(null);
      }
      onLedgerUpdated?.(res.summary.collected);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to record payment entry.'));
    },
  });

  const reverseMutation = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      bookingsApi.reversePayment(bookingId, paymentId, reason),
    onSuccess: (res) => {
      syncCachesAfterLedgerChange(res.reversal, res.summary);
      void invalidateLedgerQueries();
      toast.success('Ledger entry reversed');
      setReversingId(null);
      setReversalReason('');
      if (res.balanceAfterReversal > 0) {
        setLocalReversalBalance(res.balanceAfterReversal);
        onReversalWarning?.(res.balanceAfterReversal);
      } else {
        setLocalReversalBalance(null);
        onReversalWarning?.(null);
      }
      onLedgerUpdated?.(res.summary.collected);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to reverse ledger entry.'));
    },
  });

  const handleOpenPreset = (
    presetKind: PaymentLedgerKind,
    presetAmount: number,
    presetMethod?: string,
    presetNote?: string,
  ) => {
    setKind(presetKind);
    setAmount(presetAmount > 0 ? presetAmount.toFixed(2) : '');
    if (presetMethod) setMethod(presetMethod);
    setNote(presetNote ?? '');
    setReversingId(null);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      toast.error('Please enter a valid positive amount.');
      return;
    }
    addMutation.mutate();
  };

  const handleConfirmReverse = (e: React.FormEvent, paymentId: string) => {
    e.preventDefault();
    reverseMutation.mutate({ paymentId, reason: reversalReason.trim() });
  };

  const summary = data?.summary;
  const entries = useMemo(() => data?.payments || [], [data?.payments]);

  const reversalByOriginalId = useMemo(() => {
    const map = new Map<string, (typeof entries)[number]>();
    for (const entry of entries) {
      if (entry.reversal_of) {
        map.set(entry.reversal_of, entry);
      }
    }
    return map;
  }, [entries]);

  const isCancelled = isClosed;
  const effectiveAmountDue = summary ? summary.amountDue : defaultPendingAmount;
  const effectiveDepositBalance = summary ? summary.depositBalance : 0;
  const canApplyDeposit = !isCancelled && effectiveDepositBalance > 0 && effectiveAmountDue > 0;
  const applyDepositAmount = Math.min(effectiveDepositBalance, effectiveAmountDue);
  const advanceOverpaid = isCancelled && summary ? summary.overpaid : 0;

  return (
    <div className="bg-surface dark:bg-surface-muted border-edge space-y-3 rounded-xl border p-4 shadow-sm">
      <div className="border-edge flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <div className="flex items-center gap-1.5">
          <Receipt className="text-brand h-3.5 w-3.5" />
          <h4 className="text-brand text-xs font-bold tracking-widest uppercase">
            Payments &amp; Deposit Ledger
          </h4>
        </div>
        {!isClosed && !showForm && (
          <button
            type="button"
            onClick={() =>
              handleOpenPreset(
                effectiveAmountDue > 0 ? 'balance' : 'deposit_hold',
                effectiveAmountDue,
                'UPI',
              )
            }
            className="text-brand inline-flex min-h-8 cursor-pointer items-center gap-1 py-1 text-[11px] font-bold hover:underline"
          >
            <Plus className="h-3 w-3" />
            Add Entry
          </button>
        )}
      </div>

      {/* Warning banner when reversal leaves an unpaid balance */}
      {localReversalBalance !== null && localReversalBalance > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Balance due {formatCurrency(localReversalBalance, currencySymbol)} after reversal —
            review before handover.
          </span>
        </div>
      )}

      {/* Summary Pills */}
      {summary && (
        <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
          <div className="bg-surface-field border-edge min-w-0 rounded-lg border px-2.5 py-1.5">
            <span className="text-ink-muted block truncate">Amount Due</span>
            <span
              className={`font-bold tabular-nums ${summary.amountDue > 0 ? 'text-danger' : 'text-success'}`}
            >
              {formatCurrency(summary.amountDue, currencySymbol)}
            </span>
          </div>
          <div className="bg-surface-field border-edge min-w-0 rounded-lg border px-2.5 py-1.5">
            <span className="text-ink-muted block truncate">Collected</span>
            <span className="text-success font-bold tabular-nums">
              {formatCurrency(summary.collected, currencySymbol)}
            </span>
          </div>
          <div className="bg-surface-field border-edge min-w-0 rounded-lg border px-2.5 py-1.5">
            <span className="text-ink-muted block truncate">Deposit Refundable</span>
            <span className="text-brand font-bold tabular-nums">
              {formatCurrency(summary.depositBalance, currencySymbol)}
            </span>
          </div>
          <div className="bg-surface-field border-edge min-w-0 rounded-lg border px-2.5 py-1.5">
            <span className="text-ink-muted block truncate">Late/Damage Fees</span>
            <span className="text-danger font-bold tabular-nums">
              {formatCurrency(summary.extraFees, currencySymbol)}
            </span>
          </div>
          <div className="bg-surface-field border-edge min-w-0 rounded-lg border px-2.5 py-1.5">
            <span className="text-ink-muted block truncate">Deposit Held</span>
            <span className="text-ink font-bold tabular-nums">
              {formatCurrency(summary.depositHeld, currencySymbol)}
            </span>
          </div>
        </div>
      )}

      {/* Explicit advance refund/credit callout on cancelled bookings */}
      {isCancelled && advanceOverpaid > 0 && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Advance paid: {formatCurrency(advanceOverpaid, currencySymbol)}.</strong>{' '}
            Refund or credit this amount to the customer (use the reverse button on the advance row
            below to keep the audit trail).
          </span>
        </div>
      )}

      {/* Quick Action Buttons for Deposit Lifecycle & Settlement */}
      {!showForm && summary && (
        <div className="flex flex-wrap gap-1.5">
          {canApplyDeposit && (
            <button
              type="button"
              onClick={() =>
                handleOpenPreset(
                  'deposit_applied',
                  applyDepositAmount,
                  'Deposit',
                  'Deposit applied to balance at settlement',
                )
              }
              className="border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-200 inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold"
            >
              <ShieldCheck className="h-3 w-3" />
              Apply Deposit to Balance ({formatCurrency(applyDepositAmount, currencySymbol)})
            </button>
          )}
          {defaultDepositAmount > 0 && summary.depositHeld === 0 && !isClosed && (
            <button
              type="button"
              onClick={() => handleOpenPreset('deposit_hold', defaultDepositAmount, 'UPI')}
              className="border-edge bg-surface-field hover:bg-surface-subtle text-ink inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
            >
              <ShieldCheck className="h-3 w-3 text-blue-600" />
              Hold Deposit ({formatCurrency(defaultDepositAmount, currencySymbol)})
            </button>
          )}
          {summary.depositBalance > 0 && (
            <button
              type="button"
              onClick={() => handleOpenPreset('deposit_refund', summary.depositBalance, 'UPI')}
              className="border-edge bg-surface-field hover:bg-surface-subtle text-ink inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
            >
              Refund Deposit ({formatCurrency(summary.depositBalance, currencySymbol)})
            </button>
          )}
        </div>
      )}

      {/* Inline Entry Form (manual kinds only — never rent_charge or rent_credit) */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface-field border-edge space-y-2.5 rounded-xl border p-3"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              aria-label="Entry type"
              value={kind}
              onChange={(e) => {
                const nextKind = e.target.value as PaymentLedgerKind;
                setKind(nextKind);
                if (nextKind === 'deposit_applied') {
                  setMethod('Deposit');
                }
              }}
              className="border-edge-strong bg-surface text-ink h-9 rounded-lg border px-2 text-xs font-medium outline-none"
            >
              <option value="balance">Balance Payment</option>
              <option value="advance">Advance Payment</option>
              <option value="deposit_hold">Deposit Hold</option>
              <option value="deposit_applied">Deposit Applied to Balance</option>
              <option value="deposit_refund">Deposit Refund</option>
              <option value="late_fee">Late Fee</option>
              <option value="damage_fee">Damage Fee</option>
            </select>
            <input
              type="number"
              min="0.01"
              step="any"
              required
              aria-label="Amount"
              placeholder={`Amount (${currencySymbol})`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="border-edge-strong bg-surface text-ink h-9 rounded-lg border px-2.5 text-xs tabular-nums outline-none"
            />
            <select
              aria-label="Payment method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="border-edge-strong bg-surface text-ink h-9 rounded-lg border px-2 text-xs font-medium outline-none"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            placeholder="Optional note (e.g. UPI ref, minor scratch fee)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="border-edge-strong bg-surface text-ink h-9 w-full rounded-lg border px-2.5 text-xs outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 min-h-0 px-3 text-xs"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={addMutation.isPending}
              className="h-8 min-h-0 px-3 text-xs"
            >
              Save Entry
            </Button>
          </div>
        </form>
      )}

      {/* Timeline */}
      {isLoading ? (
        <p className="text-ink-muted py-2 text-xs">Loading payment history...</p>
      ) : entries.length === 0 ? (
        <p className="text-ink-muted py-1 text-xs">No transactions logged yet.</p>
      ) : (
        <ul className="divide-edge divide-y">
          {entries.map((entry) => {
            const meta = KIND_META[entry.kind] || KIND_META.balance;
            const isReversal = entry.direction === -1;
            const matchingReversal = reversalByOriginalId.get(entry.id);
            const isReversed = Boolean(matchingReversal);
            const isSystemRow = Boolean(meta.isSystem);
            const canReverse = !isSystemRow && !isReversal && !isReversed;
            const isConfirmingReverse = reversingId === entry.id;

            const displayPrefix = isReversal
              ? meta.prefix === '+'
                ? '-'
                : meta.prefix === '-'
                  ? '+'
                  : '-'
              : meta.prefix;

            return (
              <li
                key={entry.id}
                className={`space-y-2 py-2.5 text-xs ${isReversal || isReversed ? 'opacity-75' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isReversal
                            ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            : meta.badgeClass
                        }`}
                      >
                        {isReversal ? `Reversal · ${meta.label}` : meta.label}
                      </span>
                      {isReversed && (
                        <span
                          title={matchingReversal?.note || 'This entry was reversed'}
                          className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        >
                          Reversed
                        </span>
                      )}
                      <span className="text-ink-muted text-[11px]">{entry.method}</span>
                      <span className="text-ink-muted text-[10.5px]">
                        · {formatDate(entry.paid_at)}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="text-ink-secondary truncate text-[11px]">{entry.note}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`font-bold tabular-nums ${
                        isReversed
                          ? 'text-ink-muted line-through'
                          : isReversal
                            ? 'text-danger'
                            : 'text-ink'
                      }`}
                    >
                      {displayPrefix}
                      {formatCurrency(Number(entry.amount), currencySymbol)}
                    </span>
                    {canReverse && (
                      <button
                        type="button"
                        aria-label={`Reverse ${meta.label} entry`}
                        title="Reverse entry"
                        disabled={reverseMutation.isPending}
                        onClick={() => {
                          setShowForm(false);
                          setReversingId(isConfirmingReverse ? null : entry.id);
                          setReversalReason('');
                        }}
                        className="text-ink-muted flex min-h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg p-1.5 transition-colors hover:text-amber-700 dark:hover:text-amber-400"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline reversal confirmation & reason prompt */}
                {isConfirmingReverse && (
                  <form
                    onSubmit={(e) => handleConfirmReverse(e, entry.id)}
                    className="bg-surface-field border-edge flex flex-col gap-2 rounded-lg border p-2.5 sm:flex-row sm:items-center"
                  >
                    <input
                      type="text"
                      aria-label="Reversal reason"
                      placeholder="Reason for reversal (optional)"
                      value={reversalReason}
                      onChange={(e) => setReversalReason(e.target.value)}
                      className="border-edge-strong bg-surface text-ink h-8 flex-1 rounded-lg border px-2.5 text-xs outline-none"
                    />
                    <div className="flex shrink-0 justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 min-h-0 px-2.5 text-xs"
                        onClick={() => {
                          setReversingId(null);
                          setReversalReason('');
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="danger"
                        size="sm"
                        loading={reverseMutation.isPending}
                        className="h-8 min-h-0 px-3 text-xs"
                      >
                        Confirm Reverse
                      </Button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
