import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Receipt, ShieldCheck, Trash2 } from 'lucide-react';
import { bookingsApi } from '@/api';
import { Button } from '@/components/ui';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { toast } from '@/hooks/useToast';
import type { PaymentLedgerKind } from '@/types';
import { getErrorMessage } from '@/types/api';

const KIND_META: Record<
  PaymentLedgerKind,
  { label: string; badgeClass: string; prefix: string }
> = {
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

const PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'Bank'] as const;

interface BookingPaymentsLedgerProps {
  bookingId: string;
  currencySymbol: string;
  defaultPendingAmount: number;
  defaultDepositAmount: number;
  isClosed?: boolean;
  onLedgerUpdated?: (newAdvancePaid?: number) => void;
}

export function BookingPaymentsLedger({
  bookingId,
  currencySymbol,
  defaultPendingAmount,
  defaultDepositAmount,
  isClosed = false,
  onLedgerUpdated,
}: BookingPaymentsLedgerProps) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<PaymentLedgerKind>(
    defaultPendingAmount > 0 ? 'balance' : 'deposit_refund',
  );
  const [amount, setAmount] = useState(
    defaultPendingAmount > 0 ? defaultPendingAmount.toFixed(2) : '',
  );
  const [method, setMethod] = useState<string>('UPI');
  const [note, setNote] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.bookingPayments(bookingId),
    queryFn: () => bookingsApi.listPayments(bookingId),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      bookingsApi.addPayment(bookingId, {
        amount: Number(amount),
        kind,
        method,
        note: note.trim() || undefined,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookingPayments(bookingId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
      toast.success('Ledger entry recorded');
      setShowForm(false);
      setNote('');
      onLedgerUpdated?.(res.advancePaid);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to record payment entry.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (paymentId: string) => bookingsApi.deletePayment(bookingId, paymentId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookingPayments(bookingId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
      toast.success('Payment entry removed');
      onLedgerUpdated?.(res.summary.rentPaid);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to remove entry.'));
    },
  });

  const handleOpenPreset = (presetKind: PaymentLedgerKind, presetAmount: number) => {
    setKind(presetKind);
    setAmount(presetAmount > 0 ? presetAmount.toFixed(2) : '');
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

  const summary = data?.summary;
  const entries = data?.payments || [];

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
            onClick={() => handleOpenPreset(defaultPendingAmount > 0 ? 'balance' : 'deposit_hold', defaultPendingAmount)}
            className="text-brand hover:underline inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold"
          >
            <Plus className="h-3 w-3" />
            Add Entry
          </button>
        )}
      </div>

      {/* Quick Deposit & Extra Fee Summary Pills */}
      {summary &&
        (summary.depositHeld > 0 ||
          summary.depositRefunded > 0 ||
          summary.extraFees > 0 ||
          defaultDepositAmount > 0) && (
          <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
            <div className="bg-surface-field border-edge rounded-lg border px-2.5 py-1.5">
              <span className="text-ink-muted block">Deposit Held</span>
              <span className="text-ink font-bold tabular-nums">
                {currencySymbol}
                {summary.depositHeld.toFixed(2)}
              </span>
            </div>
            <div className="bg-surface-field border-edge rounded-lg border px-2.5 py-1.5">
              <span className="text-ink-muted block">Deposit Refundable</span>
              <span className="text-brand font-bold tabular-nums">
                {currencySymbol}
                {summary.depositBalance.toFixed(2)}
              </span>
            </div>
            <div className="bg-surface-field border-edge rounded-lg border px-2.5 py-1.5">
              <span className="text-ink-muted block">Damage / Late Fees</span>
              <span className="text-danger font-bold tabular-nums">
                {currencySymbol}
                {summary.extraFees.toFixed(2)}
              </span>
            </div>
          </div>
        )}

      {/* Quick action buttons for deposit lifecycle */}
      {!showForm && summary && (
        <div className="flex flex-wrap gap-1.5">
          {defaultDepositAmount > 0 && summary.depositHeld === 0 && !isClosed && (
            <button
              type="button"
              onClick={() => handleOpenPreset('deposit_hold', defaultDepositAmount)}
              className="border-edge bg-surface-field hover:bg-surface-subtle text-ink inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
            >
              <ShieldCheck className="h-3 w-3 text-blue-600" />
              Hold Deposit ({currencySymbol}
              {defaultDepositAmount.toFixed(0)})
            </button>
          )}
          {summary.depositBalance > 0 && (
            <button
              type="button"
              onClick={() => handleOpenPreset('deposit_refund', summary.depositBalance)}
              className="border-edge bg-surface-field hover:bg-surface-subtle text-ink inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
            >
              Refund Deposit ({currencySymbol}
              {summary.depositBalance.toFixed(0)})
            </button>
          )}
        </div>
      )}

      {/* Inline Entry Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface-field border-edge space-y-2.5 rounded-xl border p-3"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              aria-label="Entry type"
              value={kind}
              onChange={(e) => setKind(e.target.value as PaymentLedgerKind)}
              className="border-edge-strong bg-surface text-ink h-9 rounded-lg border px-2 text-xs font-medium outline-none"
            >
              <option value="balance">Balance Payment</option>
              <option value="advance">Advance Payment</option>
              <option value="deposit_hold">Deposit Hold</option>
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
            placeholder="Optional note (e.g. UPI ref, minor scratch deduction)"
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
            return (
              <li key={entry.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-ink-muted text-[11px]">{entry.method}</span>
                    <span className="text-ink-muted text-[10.5px]">
                      · {new Date(entry.paid_at).toLocaleDateString()}
                    </span>
                  </div>
                  {entry.note && <p className="text-ink-secondary truncate text-[11px]">{entry.note}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-ink font-bold tabular-nums">
                    {meta.prefix}
                    {currencySymbol}
                    {Number(entry.amount).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    aria-label="Delete entry"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(entry.id)}
                    className="text-ink-muted hover:text-danger cursor-pointer p-1 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
