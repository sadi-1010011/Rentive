import type { TypedSupabaseClient } from './supabase';
import type { Database } from '../types/database.types';
import { calculateBillableDuration } from '../utils/bookingTime';
import { formatCurrency } from '../utils/format';
import { reconcileAssetStatuses } from './assetStatus.service';
import { isRevenueCollectionKind, summarizePayments } from './booking.service';

type BookingRow = Database['public']['Tables']['bookings']['Row'];
type PaymentRow = Pick<
  Database['public']['Tables']['payments']['Row'],
  'booking_id' | 'amount' | 'kind' | 'direction' | 'method' | 'paid_at'
>;
type AssetWithCategoryRow = Database['public']['Tables']['assets']['Row'] & {
  categories: { name: string } | Array<{ name: string }> | null;
};

const CURRENCY_MAP: Record<string, string> = {
  INR: '₹',
  EUR: '€',
  GBP: '£',
  USD: '$',
};

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const CATEGORY_COLORS = [
  'bg-[#735c00]',
  'bg-[#d4af37]',
  'bg-[#e4e2e1]',
  'bg-stone-400',
  'bg-[#111111]',
];

const PAYMENT_COLORS = [
  'bg-[#111111]',
  'bg-[#735c00]',
  'bg-[#d4af37]',
  'bg-stone-400',
  'bg-[#e4e2e1]',
];

function unwrapSingle<T>(val: T | T[] | null): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function parseCalendarDate(value: string | null): Date {
  if (!value) return new Date(NaN);
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  return new Date(value);
}

function toPaise(amount: number | string): number {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

function signedCollectionPaise(row: Pick<PaymentRow, 'amount' | 'kind' | 'direction'>): number {
  if (!isRevenueCollectionKind(row.kind)) return 0;
  const dir = row.direction === -1 ? -1 : 1;
  return toPaise(row.amount) * dir;
}

/**
 * Pure helper summing collected revenue (advance, balance, deposit_applied),
 * signed by `direction`, for entries whose `paid_at` falls in `[windowStartMs, windowEndMs)`.
 * Excludes deposit_hold, deposit_refund, rent_charge, rent_credit, late_fee, and damage_fee.
 */
export function sumCollectedRevenueInWindow(
  payments: ReadonlyArray<Pick<PaymentRow, 'amount' | 'kind' | 'direction' | 'paid_at'>>,
  windowStartMs: number,
  windowEndMs: number = Number.POSITIVE_INFINITY,
): number {
  let totalPaise = 0;
  for (const row of payments) {
    const paise = signedCollectionPaise(row);
    if (paise === 0) continue;
    const paidMs = new Date(row.paid_at).getTime();
    if (isNaN(paidMs)) continue;
    if (paidMs >= windowStartMs && paidMs < windowEndMs) {
      totalPaise += paise;
    }
  }
  return totalPaise / 100;
}

function formatTrendPair(curr: number, prev: number): { value: string; positive: boolean } {
  if (prev === 0) {
    if (curr === 0) return { value: '0%', positive: true };
    return { value: 'New', positive: true };
  }
  const pct = ((curr - prev) / prev) * 100;
  if (pct === 0) return { value: '0%', positive: true };
  return {
    value: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`,
    positive: pct >= 0,
  };
}

function computeTenantLedgerBalances(bookings: BookingRow[], payments: PaymentRow[]) {
  const byBooking = new Map<string, PaymentRow[]>();
  for (const row of payments) {
    const list = byBooking.get(row.booking_id);
    if (list) list.push(row);
    else byBooking.set(row.booking_id, [row]);
  }

  let receivablesPaise = 0;
  let depositsHeldPaise = 0;
  let openBalancesCount = 0;

  for (const b of bookings) {
    if (b.status === 'Draft') continue;
    const summary = summarizePayments(byBooking.get(b.id) || []);
    const duePaise = Math.round(summary.amountDue * 100);
    const depositPaise = Math.round(summary.depositBalance * 100);
    if (duePaise > 0) {
      receivablesPaise += duePaise;
      openBalancesCount += 1;
    }
    depositsHeldPaise += depositPaise;
  }

  return {
    receivables: receivablesPaise / 100,
    depositsHeld: depositsHeldPaise / 100,
    openBalancesCount,
  };
}

/**
 * Pure helper computing Top Yielding Assets strictly from collected ledger entries
 * (`advance`, `balance`, `deposit_applied`, signed by `direction`).
 * Multi-asset bookings are prorated by each asset's `daily_rate` (equal split if rates sum to 0).
 */
export function computeTopYieldingAssets(params: {
  assets: ReadonlyArray<{
    id: string;
    name: string;
    sku: string | null;
    image_url: string | null;
    status: string;
    daily_rate: number;
    replacement_value: number | null;
  }>;
  payments: ReadonlyArray<Pick<PaymentRow, 'booking_id' | 'amount' | 'kind' | 'direction'>>;
  bookingAssets: ReadonlyArray<{ asset_id: string; booking_id: string }>;
  currencySymbol: string;
  limit?: number;
}) {
  const { assets, payments, bookingAssets, currencySymbol, limit = 3 } = params;

  const collectedByBookingPaise = new Map<string, number>();
  for (const p of payments) {
    const paise = signedCollectionPaise(p);
    if (paise === 0) continue;
    collectedByBookingPaise.set(
      p.booking_id,
      (collectedByBookingPaise.get(p.booking_id) || 0) + paise,
    );
  }

  const assetRateById = new Map<string, number>();
  for (const a of assets) {
    assetRateById.set(a.id, Math.max(0, Number(a.daily_rate || 0)));
  }

  const assetsByBooking = new Map<string, string[]>();
  for (const ba of bookingAssets) {
    const list = assetsByBooking.get(ba.booking_id);
    if (list) list.push(ba.asset_id);
    else assetsByBooking.set(ba.booking_id, [ba.asset_id]);
  }

  const assetEarningsPaise: Record<string, number> = {};
  for (const [bookingId, collectedPaise] of collectedByBookingPaise.entries()) {
    const linkedAssetIds = assetsByBooking.get(bookingId);
    if (!linkedAssetIds || linkedAssetIds.length === 0) continue;

    const totalRate = linkedAssetIds.reduce(
      (sum, assetId) => sum + (assetRateById.get(assetId) || 0),
      0,
    );

    for (const assetId of linkedAssetIds) {
      const weight =
        totalRate > 0
          ? (assetRateById.get(assetId) || 0) / totalRate
          : 1 / linkedAssetIds.length;
      assetEarningsPaise[assetId] = (assetEarningsPaise[assetId] || 0) + collectedPaise * weight;
    }
  }

  return assets
    .map((a) => ({
      name: a.name,
      id: a.sku || a.id,
      image: a.image_url || '/default-asset.svg',
      utilization: a.status === 'Rented' ? '100%' : '0%',
      insurance: `Verified (${formatCurrency(a.replacement_value || 0, currencySymbol)})`,
      earningsNumeric: Math.round((assetEarningsPaise[a.id] || 0) / 100),
    }))
    .sort((a, b) => b.earningsNumeric - a.earningsNumeric)
    .slice(0, limit)
    .map(({ earningsNumeric, ...rest }) => ({
      ...rest,
      earnings: formatCurrency(earningsNumeric, currencySymbol),
    }));
}

export async function generateDashboardMetrics(
  supabase: TypedSupabaseClient,
  tenantId: string,
) {
  const [bookingsRes, paymentsRes] = await Promise.all([
    supabase.from('bookings').select('*').eq('tenant_id', tenantId),
    supabase
      .from('payments')
      .select('booking_id, amount, kind, direction, method, paid_at')
      .eq('tenant_id', tenantId),
  ]);

  if (bookingsRes.error) throw bookingsRes.error;
  if (paymentsRes.error) throw paymentsRes.error;

  const bookings = bookingsRes.data || [];
  const payments = (paymentsRes.data || []) as PaymentRow[];

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = today - 24 * 60 * 60 * 1000;
  const weekAgo = today - 7 * 24 * 60 * 60 * 1000;
  const twoWeeksAgo = weekAgo - 7 * 24 * 60 * 60 * 1000;
  const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()).getTime();
  const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, now.getDate()).getTime();
  const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()).getTime();
  const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate()).getTime();

  const buckets = {
    today: { curr: 0, prev: 0 },
    week: { curr: 0, prev: 0 },
    month: { curr: 0, prev: 0 },
    year: { curr: 0, prev: 0 },
  };

  for (const row of payments) {
    const paise = signedCollectionPaise(row);
    if (paise === 0) continue;
    const paidMs = new Date(row.paid_at).getTime();
    if (isNaN(paidMs)) continue;

    if (paidMs >= today) buckets.today.curr += paise;
    else if (paidMs >= yesterday) buckets.today.prev += paise;

    if (paidMs >= weekAgo) buckets.week.curr += paise;
    else if (paidMs >= twoWeeksAgo) buckets.week.prev += paise;

    if (paidMs >= monthAgo) buckets.month.curr += paise;
    else if (paidMs >= twoMonthsAgo) buckets.month.prev += paise;

    if (paidMs >= yearAgo) buckets.year.curr += paise;
    else if (paidMs >= twoYearsAgo) buckets.year.prev += paise;
  }

  const buildPeriod = (b: { curr: number; prev: number }) => {
    const current = b.curr / 100;
    const previous = b.prev / 100;
    const trend = formatTrendPair(current, previous);
    return {
      current,
      previous,
      growth: trend.value,
      positive: trend.positive,
    };
  };

  const { receivables, depositsHeld, openBalancesCount } = computeTenantLedgerBalances(
    bookings,
    payments,
  );

  return {
    collections: {
      today: buildPeriod(buckets.today),
      week: buildPeriod(buckets.week),
      month: buildPeriod(buckets.month),
      year: buildPeriod(buckets.year),
    },
    receivables,
    depositsHeld,
    openBalancesCount,
  };
}

export async function generateAnalyticsReport(
  supabase: TypedSupabaseClient,
  tenantId: string,
  timeframe: string,
) {
  const { data: profile } = await supabase
    .from('profiles')
    .select('currency')
    .eq('id', tenantId)
    .maybeSingle();

  const currencySymbol = CURRENCY_MAP[profile?.currency || 'INR'] || '₹';

  const [bookingsRes, assetsRes, paymentsRes] = await Promise.all([
    supabase.from('bookings').select('*').eq('tenant_id', tenantId),
    supabase.from('assets').select('*, categories(name)').eq('tenant_id', tenantId),
    supabase
      .from('payments')
      .select('booking_id, amount, kind, direction, method, paid_at')
      .eq('tenant_id', tenantId),
  ]);

  if (bookingsRes.error) throw bookingsRes.error;
  if (assetsRes.error) throw assetsRes.error;
  if (paymentsRes.error) throw paymentsRes.error;

  const bookings: BookingRow[] = bookingsRes.data || [];
  const payments: PaymentRow[] = (paymentsRes.data || []) as PaymentRow[];
  const rawAssets = (assetsRes.data || []) as AssetWithCategoryRow[];
  const reconciledAssets = await reconcileAssetStatuses(supabase, tenantId, rawAssets);
  const activeFleetAssets = reconciledAssets.filter((a) => a.status !== 'Archived');

  const assetIds = reconciledAssets.map((a) => a.id);
  let maintenanceLogs: Array<{ cost: number | null; date: string; status: string | null }> = [];
  if (assetIds.length > 0) {
    const { data: logs, error: logsErr } = await supabase
      .from('maintenance_logs')
      .select('cost, date, status')
      .in('asset_id', assetIds);
    if (logsErr) throw logsErr;
    maintenanceLogs = logs || [];
  }

  const nowDate = new Date();
  let timeframeStart = new Date(nowDate.getTime() - 30 * 24 * 60 * 60 * 1000);
  if (timeframe === '7d') {
    timeframeStart = new Date(nowDate.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (timeframe === 'ytd') {
    timeframeStart = new Date(nowDate.getFullYear(), 0, 1);
  }

  const scopedBookings = bookings.filter((b) =>
    b.created_at ? new Date(b.created_at) >= timeframeStart : false,
  );
  const scopedPayments = payments.filter((p) => {
    const d = new Date(p.paid_at);
    return !isNaN(d.getTime()) && d >= timeframeStart;
  });

  // Revenue (collections only, signed by direction) by last 6 months keyed by YYYY-MM using paid_at
  const revenueByMonth: Record<string, { label: string; paise: number }> = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    revenueByMonth[key] = { label: MONTH_NAMES[d.getMonth()], paise: 0 };
  }

  const currentYear = nowDate.getFullYear();
  let ytdRevenuePaise = 0;

  for (const p of payments) {
    const paise = signedCollectionPaise(p);
    if (paise === 0) continue;
    const d = new Date(p.paid_at);
    if (isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (revenueByMonth[key] !== undefined) {
      revenueByMonth[key].paise += paise;
    }
    if (d.getFullYear() === currentYear) {
      ytdRevenuePaise += paise;
    }
  }

  const revenueData = Object.values(revenueByMonth).map((entry) => ({
    month: entry.label,
    value: entry.paise / 100,
  }));

  const momRevenueData = Object.values(revenueByMonth).map((entry) => {
    const revenue = entry.paise / 100;
    return {
      month: entry.label,
      revenue,
      label: formatCurrency(revenue, currencySymbol),
    };
  });

  // Category Utilization
  const categoryStats: Record<string, { total: number; rented: number }> = {};
  for (const a of activeFleetAssets) {
    const catName = unwrapSingle(a.categories)?.name || 'Uncategorized';
    if (!categoryStats[catName]) categoryStats[catName] = { total: 0, rented: 0 };
    categoryStats[catName].total += 1;
    if (a.status === 'Rented') categoryStats[catName].rented += 1;
  }

  const categoryUtilization = Object.keys(categoryStats)
    .map((cat, idx) => ({
      name: cat,
      percentage:
        categoryStats[cat].total > 0
          ? Math.round((categoryStats[cat].rented / categoryStats[cat].total) * 100)
          : 0,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }))
    .sort((a, b) => b.percentage - a.percentage);

  // Top Yielding Assets (prorate collected ledger revenue within timeframe across booking_assets)
  const activeBookingIds = Array.from(
    new Set(
      scopedPayments
        .filter((p) => signedCollectionPaise(p) !== 0)
        .map((p) => p.booking_id),
    ),
  );
  let bookingAssets: Array<{ asset_id: string; booking_id: string }> = [];
  if (activeBookingIds.length > 0) {
    const res = await supabase
      .from('booking_assets')
      .select('asset_id, booking_id')
      .in('booking_id', activeBookingIds);
    if (res.error) throw res.error;
    bookingAssets = res.data || [];
  }

  const topYieldingAssetsData = computeTopYieldingAssets({
    assets: reconciledAssets,
    payments: scopedPayments,
    bookingAssets,
    currencySymbol,
  });

  // Payment Methods Breakdown strictly from collected ledger rows (deposit settlements show as 'Deposit')
  const paymentMethodsPaise: Record<string, number> = {};
  let totalCollectedMethodsPaise = 0;

  for (const p of scopedPayments) {
    const paise = signedCollectionPaise(p);
    if (paise === 0) continue;
    const method =
      p.kind === 'deposit_applied' ? 'Deposit' : p.method?.trim() || 'Other';
    paymentMethodsPaise[method] = (paymentMethodsPaise[method] || 0) + paise;
  }

  for (const paise of Object.values(paymentMethodsPaise)) {
    if (paise > 0) totalCollectedMethodsPaise += paise;
  }

  const paymentMethodsData = Object.keys(paymentMethodsPaise)
    .map((method, idx) => {
      const paise = paymentMethodsPaise[method];
      const amount = paise / 100;
      const percentage =
        totalCollectedMethodsPaise > 0 && paise > 0
          ? Math.round((paise / totalCollectedMethodsPaise) * 100)
          : 0;
      return {
        method,
        percentage,
        amount: formatCurrency(amount, currencySymbol),
        color: PAYMENT_COLORS[idx % PAYMENT_COLORS.length],
      };
    })
    .sort((a, b) => b.percentage - a.percentage);

  // Summary Stats (collections-only gross revenue, expenses, net profit, receivables, deposit liability)
  const grossRevenuePaise = scopedPayments.reduce(
    (acc, p) => acc + signedCollectionPaise(p),
    0,
  );
  const grossRevenue = grossRevenuePaise / 100;
  const totalExpenses = maintenanceLogs
    .filter((log) => log.status === 'Completed' && parseCalendarDate(log.date) >= timeframeStart)
    .reduce((sum, log) => sum + (log.cost || 0), 0);
  const totalProfit = Math.round((grossRevenue - totalExpenses) * 100) / 100;
  const ytdRevenue = ytdRevenuePaise / 100;

  const { receivables, depositsHeld, openBalancesCount } = computeTenantLedgerBalances(
    bookings,
    payments,
  );

  let rentedAssetsCount = 0;
  let serviceTickets = 0;
  for (const a of activeFleetAssets) {
    if (a.status === 'Rented') rentedAssetsCount++;
    if (a.status === 'Maintenance') serviceTickets++;
  }
  const avgUtil =
    activeFleetAssets.length > 0 ? (rentedAssetsCount / activeFleetAssets.length) * 100 : 0;

  const getBookingTermDays = (b: BookingRow): number | null => {
    if (b.pricing_days_snapshot && b.pricing_days_snapshot >= 1) {
      return b.pricing_days_snapshot;
    }
    const p = b.pickup_at || b.start_date;
    const r = b.return_at || b.end_date;
    if (!p || !r) return null;
    return calculateBillableDuration(p, r).billableDays;
  };

  let totalRentalDays = 0;
  let totalBookings = 0;
  for (const b of scopedBookings) {
    const days = getBookingTermDays(b);
    if (days !== null) {
      totalRentalDays += days;
      totalBookings++;
    }
  }
  const avgRentalTerm = totalBookings > 0 ? totalRentalDays / totalBookings : 0;

  const revenueValues = Object.values(revenueByMonth).map((e) => e.paise / 100);
  let totalGrowthPct = 0;
  let growthMonths = 0;
  for (let i = 1; i < revenueValues.length; i++) {
    const prev = revenueValues[i - 1];
    const curr = revenueValues[i];
    if (prev > 0) {
      totalGrowthPct += ((curr - prev) / prev) * 100;
      growthMonths++;
    }
  }
  const avgMomGrowth = growthMonths > 0 ? totalGrowthPct / growthMonths : 0;
  const avgMomGrowthStr =
    growthMonths > 0 ? `${avgMomGrowth > 0 ? '+' : ''}${avgMomGrowth.toFixed(1)}% Avg` : '0% Avg';

  const currentMonthIdx = revenueValues.length - 1;
  const prevMonthIdx = currentMonthIdx - 1;
  const currProfit = revenueValues[currentMonthIdx] || 0;
  const prevProfit = prevMonthIdx >= 0 ? revenueValues[prevMonthIdx] : 0;

  const nowMs = nowDate.getTime();
  const thirtyDaysAgo = nowMs - 30 * 24 * 60 * 60 * 1000;
  const sixtyDaysAgo = thirtyDaysAgo - 30 * 24 * 60 * 60 * 1000;

  let currUtilBookings = 0;
  let prevUtilBookings = 0;
  let currTermDays = 0;
  let prevTermDays = 0;

  for (const b of bookings) {
    if (b.status === 'Cancelled' || b.status === 'Draft' || !b.created_at) continue;
    const d = new Date(b.created_at).getTime();
    const term = getBookingTermDays(b) ?? 0;
    if (d >= thirtyDaysAgo) {
      if (['Active', 'Out for Delivery', 'Completed'].includes(b.status)) {
        currUtilBookings++;
      }
      currTermDays += term;
    } else if (d >= sixtyDaysAgo) {
      if (['Active', 'Out for Delivery', 'Completed'].includes(b.status)) {
        prevUtilBookings++;
      }
      prevTermDays += term;
    }
  }

  const currAvgTerm =
    totalBookings > 0 && currTermDays > 0 ? currTermDays / Math.max(1, scopedBookings.length) : 0;
  const prevAvgTerm = prevUtilBookings > 0 ? prevTermDays / prevUtilBookings : 0;

  const utilTrend =
    avgUtil === 0 && currUtilBookings === 0
      ? { value: '0%', positive: true }
      : formatTrendPair(currUtilBookings, prevUtilBookings);

  const trends = {
    profit: formatTrendPair(currProfit, prevProfit),
    utilization: avgUtil === 0 ? { value: '0%', positive: true } : utilTrend,
    serviceTickets: { value: 'Stable', positive: true },
    avgRentalTerm: formatTrendPair(currAvgTerm, prevAvgTerm),
  };

  const topCategory = categoryUtilization.length > 0 ? categoryUtilization[0] : null;
  let optimizationInsight =
    'Optimization Insight: Add more inventory to start generating actionable analytics for fleet expansion.';
  if (topCategory) {
    if (topCategory.percentage >= 70) {
      optimizationInsight = `Optimization Insight: ${topCategory.name} remain highly booked with ${topCategory.percentage}% active cycles. Consider expanding this fleet to maximize upcoming seasonal rental volumes.`;
    } else if (topCategory.percentage > 0) {
      optimizationInsight = `Optimization Insight: ${topCategory.name} lead current utilization at ${topCategory.percentage}% active cycles. Monitor demand trends before expanding this category.`;
    } else {
      optimizationInsight =
        'Optimization Insight: All asset classes are currently at 0% active utilization. Focus on promoting available inventory or confirming upcoming bookings.';
    }
  }

  return {
    revenueData,
    momRevenueData,
    categoryUtilization,
    topYieldingAssetsData,
    paymentMethodsData,
    optimizationInsight,
    summary: {
      totalProfit: formatCurrency(totalProfit, currencySymbol),
      grossRevenue: formatCurrency(grossRevenue, currencySymbol),
      receivables: formatCurrency(receivables, currencySymbol),
      depositsHeld: formatCurrency(depositsHeld, currencySymbol),
      openBalancesCount,
      totalExpenses: formatCurrency(totalExpenses, currencySymbol),
      avgUtil: `${avgUtil.toFixed(1)}%`,
      serviceTickets: `${serviceTickets} Active`,
      avgRentalTerm: `${avgRentalTerm.toFixed(1)} Days`,
      ytdRevenue: `YTD ${formatCurrency(ytdRevenue, currencySymbol)}`,
      avgMomGrowth: avgMomGrowthStr,
      trends,
    },
  };
}
