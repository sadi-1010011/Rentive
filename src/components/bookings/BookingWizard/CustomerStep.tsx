import { useMemo, useState } from 'react';
import { ArrowRight, Check, UserPlus } from 'lucide-react';
import { Button, SearchInput, StatusBadge } from '@/components/ui';
import type { Customer } from '@/types';
import { WizardActionBar } from './WizardActionBar';

interface CustomerStepProps {
  customers: Customer[];
  selectedCustomer: Customer | null;
  showMobilePortal: boolean;
  onSelectCustomer: (customer: Customer) => void;
  onOpenNewCustomer: () => void;
  onContinue: () => void;
}

export function CustomerStep({
  customers,
  selectedCustomer,
  showMobilePortal,
  onSelectCustomer,
  onOpenNewCustomer,
  onContinue,
}: CustomerStepProps) {
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');

  const filteredCustomers = useMemo(() => {
    const q = customerSearchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (cust) =>
        cust.name.toLowerCase().includes(q) ||
        cust.email.toLowerCase().includes(q) ||
        (cust.phone && cust.phone.toLowerCase().includes(q)),
    );
  }, [customers, customerSearchQuery]);

  return (
    <div className="animate-fadeIn space-y-4">
      <div className="space-y-2.5">
        <SearchInput
          value={customerSearchQuery}
          onSearch={setCustomerSearchQuery}
          placeholder="Search customer by name, email, or phone..."
        />
        <button
          type="button"
          onClick={onOpenNewCustomer}
          className="border-brand/70 text-brand hover:bg-brand-tint bg-surface flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-bold transition-colors"
        >
          <UserPlus className="h-4 w-4" />
          Create New Customer Profile
        </button>
      </div>

      <div className="space-y-2.5">
        <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
          {customerSearchQuery.trim() ? 'Matching Customers' : 'Recent Customers'}
        </h3>

        {filteredCustomers.length === 0 ? (
          <div className="bg-surface border-edge-strong rounded-2xl border border-dashed p-6 text-center">
            <p className="text-ink-muted mb-3 text-sm">
              No customers match &ldquo;{customerSearchQuery}&rdquo;.
            </p>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<UserPlus className="h-4 w-4" />}
              onClick={onOpenNewCustomer}
            >
              Register New Customer
            </Button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredCustomers.map((cust) => {
              const isSelected = selectedCustomer?.id === cust.id;
              return (
                <button
                  key={cust.id}
                  type="button"
                  onClick={() => onSelectCustomer(cust)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-left shadow-sm transition-all md:p-4 ${
                    isSelected
                      ? 'border-brand bg-brand-tint'
                      : 'border-edge bg-surface hover:border-edge-strong'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <img
                      src={
                        cust.avatar ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(cust.name || 'C')}&background=F3F4F6&color=4B5563`
                      }
                      alt={cust.name}
                      className="border-edge h-10 w-10 shrink-0 rounded-full border object-cover shadow-xs md:h-12 md:w-12"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-ink truncate text-sm font-bold">{cust.name}</h4>
                      <p className="text-ink-subtle truncate text-xs">{cust.email}</p>
                      {cust.phone && (
                        <p className="text-ink-muted truncate text-[11px] tabular-nums">
                          {cust.phone}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <StatusBadge status={cust.tier} type="customer-tier" />
                    {isSelected && (
                      <span className="bg-brand text-brand-contrast flex h-5 w-5 items-center justify-center rounded-full">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <WizardActionBar
        showMobilePortal={showMobilePortal}
        desktopSummary={
          <>
            <p className="text-ink-muted text-[11px] font-semibold tracking-wider uppercase">
              Selected Client
            </p>
            <p className="text-ink truncate text-sm font-bold">
              {selectedCustomer ? selectedCustomer.name : 'Choose a customer to continue'}
            </p>
          </>
        }
        desktopActions={
          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={!selectedCustomer}
            onClick={onContinue}
          >
            Continue to Items <ArrowRight className="h-4 w-4" />
          </Button>
        }
        mobileSummary={
          <>
            <p className="text-ink-muted text-[10px] font-bold tracking-wider uppercase">
              Selected
            </p>
            <p className="text-ink truncate text-xs font-bold">
              {selectedCustomer ? selectedCustomer.name : 'Select a customer to continue'}
            </p>
          </>
        }
        mobileActions={
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={!selectedCustomer}
            onClick={onContinue}
          >
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        }
      />
    </div>
  );
}
