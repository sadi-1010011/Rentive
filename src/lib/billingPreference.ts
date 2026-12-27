import { STORAGE_KEYS } from '@/constants';

export type BillingCyclePreference = 'monthly' | 'annual';

export function getStoredBillingCycle(): BillingCyclePreference {
  if (typeof window === 'undefined') return 'annual';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.BILLING_CYCLE);
    if (raw === 'monthly' || raw === 'annual') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted/private contexts
  }
  return 'annual';
}

export function setStoredBillingCycle(cycle: BillingCyclePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.BILLING_CYCLE, cycle);
  } catch {
    // Ignore storage access errors in restricted/private contexts
  }
}
