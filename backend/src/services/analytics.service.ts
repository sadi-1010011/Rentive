import type { TypedSupabaseClient } from './supabase';
import type { Database } from '../types/database.types';
import { reconcileAssetStatuses } from './assetStatus.service';

type BookingRow = Database['public']['Tables']['bookings']['Row'];
type AssetWithCategoryRow = Database['public']['Tables']['assets']['Row'] & {
  categories: { name: string } | Array<{ name: string }> | null;
};

interface BookingAssetWithBooking {
  asset_id: string;
  booking_id: string;
  bookings:
    | { total_amount: number; advance_paid: number | null; status: string }
    | Array<{ total_amount: number; advance_paid: number | null; status: string }>
    | null;
}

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

export function getRealizedRevenue(booking: {
  status: string;
  total_amount?: number | null;
  advance_paid?: number | null;
}): number {
  if (['Completed', 'Active', 'Out for Delivery'].includes(booking.status)) {
    return booking.total_amount || 0;
  }
  if (booking.status !== 'Cancelled' && booking.status !== 'Draft') {
    return booking.advance_paid || 0;
  }
  return 0;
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

  const [bookingsRes, assetsRes] = await Promise.all([
    supabase.from('bookings').select('*').eq('tenant_id', tenantId),
    supabase.from('assets').select('*, categories(name)').eq('tenant_id', tenantId),
  ]);

  if (bookingsRes.error) throw bookingsRes.error;
  if (assetsRes.error) throw assetsRes.error;

  const bookings: BookingRow[] = bookingsRes.data || [];
  const rawAssets = (assetsRes.data || []) as AssetWithCategoryRow[];
  const reconciledAssets = await reconcileAssetStatuses(supabase, tenantId, rawAssets);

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

  // Revenue by last 6 months keyed by YYYY-MM
  const revenueByMonth: Record<string, { label: string; value: number }> = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    revenueByMonth[key] = { label: MONTH_NAMES[d.getMonth()], value: 0 };
  }

  for (const b of bookings) {
    const d = parseCalendarDate(b.start_date || b.created_at);
    if (isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (revenueByMonth[key] !== undefined) {
      revenueByMonth[key].value += getRealizedRevenue(b);
    }
  }

  const revenueData = Object.values(revenueByMonth).map((entry) => ({
    month: entry.label,
    value: entry.value,
  }));

  const momRevenueData = Object.values(revenueByMonth).map((entry) => ({
    month: entry.label,
    revenue: entry.value,
    label: `${Math.round(entry.value / 1000)}K`,
  }));

  // Category Utilization
  const categoryStats: Record<string, { total: number; rented: number }> = {};
  for (const a of reconciledAssets) {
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

  // Top Yielding Assets (prorated across multi-asset bookings)
  const bookingIds = scopedBookings.map((b) => b.id);
  let bookingAssets: BookingAssetWithBooking[] = [];
  if (bookingIds.length > 0) {
    const res = await supabase
      .from('booking_assets')
      .select('asset_id, booking_id, bookings(total_amount, advance_paid, status)')
      .in('booking_id', bookingIds);
    if (res.error) throw res.error;
    bookingAssets = (res.data || []) as BookingAssetWithBooking[];
  }

  const bookingAssetCounts: Record<string, number> = {};
  for (const ba of bookingAssets) {
    bookingAssetCounts[ba.booking_id] = (bookingAssetCounts[ba.booking_id] || 0) + 1;
  }

  const assetEarnings: Record<string, number> = {};
  for (const ba of bookingAssets) {
    const b = unwrapSingle(ba.bookings);
    if (!b) continue;
    const realizedRevenue = getRealizedRevenue(b);
    const shareCount = bookingAssetCounts[ba.booking_id] || 1;
    assetEarnings[ba.asset_id] = (assetEarnings[ba.asset_id] || 0) + realizedRevenue / shareCount;
  }

  const topYieldingAssetsData = reconciledAssets
    .map((a) => ({
      name: a.name,
      id: a.sku || a.id,
      image: a.image_url || '/default-asset.svg',
      utilization: a.status === 'Rented' ? '100%' : '0%',
      insurance: `Verified (${currencySymbol}${a.replacement_value || 0})`,
      earningsNumeric: Math.round(assetEarnings[a.id] || 0),
    }))
    .sort((a, b) => b.earningsNumeric - a.earningsNumeric)
    .slice(0, 3)
    .map(({ earningsNumeric, ...rest }) => ({
      ...rest,
      earnings: `${currencySymbol}${earningsNumeric.toLocaleString('en-IN')}`,
    }));

  // Payment Methods Breakdown
  const paymentMethodsStats: Record<string, number> = {};
  let totalRealizedForMethods = 0;

  for (const b of scopedBookings) {
    const realizedRevenue = getRealizedRevenue(b);
    if (realizedRevenue > 0) {
      const method = b.payment_method || 'Other';
      paymentMethodsStats[method] = (paymentMethodsStats[method] || 0) + realizedRevenue;
      totalRealizedForMethods += realizedRevenue;
    }
  }

  const paymentMethodsData = Object.keys(paymentMethodsStats)
    .map((method, idx) => {
      const amount = paymentMethodsStats[method];
      const percentage =
        totalRealizedForMethods > 0 ? Math.round((amount / totalRealizedForMethods) * 100) : 0;
      return {
        method,
        percentage,
        amount: `${currencySymbol}${amount.toLocaleString('en-IN')}`,
        color: PAYMENT_COLORS[idx % PAYMENT_COLORS.length],
      };
    })
    .sort((a, b) => b.percentage - a.percentage);

  // Summary Stats
  const grossRevenue = scopedBookings.reduce((acc, b) => acc + getRealizedRevenue(b), 0);
  const totalExpenses = maintenanceLogs
    .filter((log) => log.status === 'Completed' && parseCalendarDate(log.date) >= timeframeStart)
    .reduce((sum, log) => sum + (log.cost || 0), 0);
  const totalProfit = grossRevenue - totalExpenses;

  let rentedAssetsCount = 0;
  let serviceTickets = 0;
  for (const a of reconciledAssets) {
    if (a.status === 'Rented') rentedAssetsCount++;
    if (a.status === 'Maintenance') serviceTickets++;
  }
  const avgUtil =
    reconciledAssets.length > 0 ? (rentedAssetsCount / reconciledAssets.length) * 100 : 0;

  let totalRentalDays = 0;
  let totalBookings = 0;
  for (const b of scopedBookings) {
    if (b.start_date && b.end_date) {
      const diff = new Date(b.end_date).getTime() - new Date(b.start_date).getTime();
      totalRentalDays += Math.max(1, diff / (1000 * 3600 * 24));
      totalBookings++;
    }
  }
  const avgRentalTerm = totalBookings > 0 ? totalRentalDays / totalBookings : 0;

  const currentYear = nowDate.getFullYear();
  let ytdRevenue = 0;
  for (const b of bookings) {
    const d = parseCalendarDate(b.start_date || b.created_at);
    if (!isNaN(d.getTime()) && d.getFullYear() === currentYear) {
      ytdRevenue += getRealizedRevenue(b);
    }
  }

  const revenueValues = Object.values(revenueByMonth).map((e) => e.value);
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
    const term =
      b.start_date && b.end_date
        ? Math.max(
            1,
            (new Date(b.end_date).getTime() - new Date(b.start_date).getTime()) /
              (1000 * 3600 * 24),
          )
        : 0;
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
      totalProfit: `${totalProfit < 0 ? '-' : ''}${currencySymbol}${Math.abs(totalProfit).toLocaleString('en-IN')}`,
      grossRevenue: `${currencySymbol}${grossRevenue.toLocaleString('en-IN')}`,
      totalExpenses: `${currencySymbol}${totalExpenses.toLocaleString('en-IN')}`,
      avgUtil: `${avgUtil.toFixed(1)}%`,
      serviceTickets: `${serviceTickets} Active`,
      avgRentalTerm: `${avgRentalTerm.toFixed(1)} Days`,
      ytdRevenue: `YTD ${currencySymbol}${ytdRevenue.toLocaleString('en-IN')}`,
      avgMomGrowth: avgMomGrowthStr,
      trends,
    },
  };
}
