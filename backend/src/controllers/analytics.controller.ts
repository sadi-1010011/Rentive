import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';

export const getAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getAdminClient();
    const timeframe = (req.query.timeframe as string) || '30d';

    // Fetch tenant currency preference
    const { data: profile } = await supabase
      .from('profiles')
      .select('currency')
      .eq('id', tenantId)
      .single();

    const currencyMap: Record<string, string> = { INR: '₹', EUR: '€', GBP: '£', USD: '$' };
    const currencySymbol = currencyMap[profile?.currency || 'INR'] || '₹';
    
    // 1. Fetch all bookings for the tenant
    const { data: bookings, error: bookingsError } = await supabase
      .from('bookings')
      .select('*')
      .eq('tenant_id', tenantId);

    if (bookingsError) throw bookingsError;

    // 2. Fetch all assets with categories
    const { data: assets, error: assetsError } = await supabase
      .from('assets')
      .select('*, categories(name)')
      .eq('tenant_id', tenantId);

    if (assetsError) throw assetsError;

    // Reconcile currently active bookings with asset statuses for accurate utilization
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    const { data: activeAssetLinks } = await supabase
      .from('booking_assets')
      .select('asset_id, bookings!inner(status, start_date, tenant_id)')
      .in('bookings.status', ['Active', 'Out for Delivery'])
      .eq('bookings.tenant_id', tenantId);

    const activeRentedAssetIds = new Set(
      (activeAssetLinks || [])
        .filter((link: any) => new Date(link.bookings.start_date) <= todayEnd)
        .map((link: any) => link.asset_id),
    );

    const reconciledAssets = (assets || []).map((a) => {
      if (a.status === 'Maintenance') return a;
      if (activeRentedAssetIds.has(a.id)) return { ...a, status: 'Rented' };
      return a;
    });

    // Fetch maintenance logs for the tenant's assets to calculate expenses
    const assetIds = reconciledAssets.map((a) => a.id);
    let maintenanceLogs: Array<{ cost: number | null; date: string; status: string | null }> = [];
    if (assetIds.length > 0) {
      const { data: logs } = await supabase
        .from('maintenance_logs')
        .select('cost, date, status')
        .in('asset_id', assetIds);
      maintenanceLogs = logs || [];
    }

    // Filter bookings by timeframe for period-scoped metrics
    const nowDate = new Date();
    let timeframeStart = new Date(nowDate.getTime() - 30 * 24 * 60 * 60 * 1000);
    if (timeframe === '7d') {
      timeframeStart = new Date(nowDate.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeframe === 'ytd') {
      timeframeStart = new Date(nowDate.getFullYear(), 0, 1);
    }

    const scopedBookings = bookings.filter(b => new Date(b.created_at) >= timeframeStart);

    // --- Process Data ---

    const getRealizedRevenue = (b: {
      status: string;
      total_amount?: number | null;
      advance_paid?: number | null;
    }): number => {
      if (['Completed', 'Active', 'Out for Delivery'].includes(b.status)) {
        return b.total_amount || 0;
      }
      if (b.status !== 'Cancelled' && b.status !== 'Draft') {
        return b.advance_paid || 0;
      }
      return 0;
    };

    // Revenue Data (last 6 months keyed by YYYY-MM to avoid cross-year collisions)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const revenueByMonth: Record<string, { label: string; value: number }> = {};

    for (let i = 5; i >= 0; i--) {
      const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      revenueByMonth[key] = { label: monthNames[d.getMonth()], value: 0 };
    }

    bookings.forEach(b => {
      const d = new Date(b.start_date || b.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (revenueByMonth[key] !== undefined) {
        revenueByMonth[key].value += getRealizedRevenue(b);
      }
    });

    const revenueData = Object.values(revenueByMonth).map(entry => ({
      month: entry.label,
      value: entry.value
    }));

    const momRevenueData = Object.values(revenueByMonth).map(entry => ({
      month: entry.label,
      revenue: entry.value,
      label: `${Math.round(entry.value / 1000)}K`
    }));

    // Category Utilization
    const categoryStats: Record<string, { total: number, rented: number }> = {};
    reconciledAssets.forEach(a => {
      const catName = (a.categories as any)?.name || 'Uncategorized';
      if (!categoryStats[catName]) categoryStats[catName] = { total: 0, rented: 0 };
      categoryStats[catName].total += 1;
      if (a.status === 'Rented') categoryStats[catName].rented += 1;
    });

    const colors = ['bg-[#735c00]', 'bg-[#d4af37]', 'bg-[#e4e2e1]', 'bg-stone-400', 'bg-[#111111]'];
    const categoryUtilization = Object.keys(categoryStats).map((cat, idx) => ({
      name: cat,
      percentage: categoryStats[cat].total > 0 ? Math.round((categoryStats[cat].rented / categoryStats[cat].total) * 100) : 0,
      color: colors[idx % colors.length]
    })).sort((a, b) => b.percentage - a.percentage);

    // Top Yielding Assets (prorated across assets in multi-asset bookings)
    const bookingIds = scopedBookings.map(b => b.id);
    let bookingAssets: any[] | null = [];
    if (bookingIds.length > 0) {
      const res = await supabase
        .from('booking_assets')
        .select('*, bookings(total_amount, advance_paid, status)')
        .in('booking_id', bookingIds);
      bookingAssets = res.data;
    }

    const bookingAssetCounts: Record<string, number> = {};
    (bookingAssets || []).forEach(ba => {
      bookingAssetCounts[ba.booking_id] = (bookingAssetCounts[ba.booking_id] || 0) + 1;
    });

    const assetEarnings: Record<string, number> = {};
    (bookingAssets || []).forEach(ba => {
       const b = ba.bookings;
       if (!b) return;
       const realizedRevenue = getRealizedRevenue(b);
       const shareCount = bookingAssetCounts[ba.booking_id] || 1;
       if (!assetEarnings[ba.asset_id]) assetEarnings[ba.asset_id] = 0;
       assetEarnings[ba.asset_id] += realizedRevenue / shareCount;
    });

    const topYieldingAssetsData = reconciledAssets
      .map(a => ({
        name: a.name,
        id: a.sku || a.id,
        image: a.image_url || '/placeholder.png',
        utilization: a.status === 'Rented' ? '100%' : '0%',
        insurance: `Verified (${currencySymbol}${a.replacement_value || 0})`,
        earnings: `${currencySymbol}${Math.round(assetEarnings[a.id] || 0).toLocaleString('en-IN')}`
      }))
      .sort((a, b) => parseInt(b.earnings.replace(/[^0-9]/g, '')) - parseInt(a.earnings.replace(/[^0-9]/g, '')))
      .slice(0, 3);

    // Payment Methods Data
    const paymentMethodsStats: Record<string, number> = {};
    let totalRealizedForMethods = 0;
    
    scopedBookings.forEach(b => {
      const realizedRevenue = getRealizedRevenue(b);

      if (realizedRevenue > 0) {
        const method = b.payment_method || 'Other';
        if (!paymentMethodsStats[method]) paymentMethodsStats[method] = 0;
        paymentMethodsStats[method] += realizedRevenue;
        totalRealizedForMethods += realizedRevenue;
      }
    });

    const paymentColors = ['bg-[#111111]', 'bg-[#735c00]', 'bg-[#d4af37]', 'bg-stone-400', 'bg-[#e4e2e1]'];
    const paymentMethodsData = Object.keys(paymentMethodsStats).map((method, idx) => {
      const amount = paymentMethodsStats[method];
      const percentage = totalRealizedForMethods > 0 ? Math.round((amount / totalRealizedForMethods) * 100) : 0;
      return {
        method: method,
        percentage,
        amount: `${currencySymbol}${amount.toLocaleString('en-IN')}`,
        color: paymentColors[idx % paymentColors.length]
      };
    }).sort((a, b) => b.percentage - a.percentage);

    // Summary Stats: distinguish Gross Revenue from Net Profit (Revenue - Maintenance Costs)
    const grossRevenue = scopedBookings.reduce((acc, b) => acc + getRealizedRevenue(b), 0);

    const totalExpenses = maintenanceLogs
      .filter((log) => log.status === 'Completed' && new Date(log.date) >= timeframeStart)
      .reduce((sum, log) => sum + (log.cost || 0), 0);

    const totalProfit = grossRevenue - totalExpenses;

    let totalAssetsCount = 0;
    let rentedAssetsCount = 0;
    let serviceTickets = 0;
    reconciledAssets.forEach(a => {
      totalAssetsCount++;
      if (a.status === 'Rented') rentedAssetsCount++;
      if (a.status === 'Maintenance') serviceTickets++;
    });
    const avgUtil = totalAssetsCount > 0 ? (rentedAssetsCount / totalAssetsCount) * 100 : 0;
    
    let totalRentalDays = 0;
    let totalBookings = 0;
    scopedBookings.forEach(b => {
      if (b.start_date && b.end_date) {
         const diff = new Date(b.end_date).getTime() - new Date(b.start_date).getTime();
         totalRentalDays += Math.max(1, diff / (1000 * 3600 * 24));
         totalBookings++;
      }
    });
    const avgRentalTerm = totalBookings > 0 ? totalRentalDays / totalBookings : 0;

    // Real YTD Revenue
    const currentYear = new Date().getFullYear();
    let ytdRevenue = 0;
    bookings.forEach(b => {
      const d = new Date(b.start_date || b.created_at);
      if (d.getFullYear() === currentYear) {
        ytdRevenue += getRealizedRevenue(b);
      }
    });

    // MoM Avg Growth (exclude zero-baseline jumps from inflating average)
    const revenueValues = Object.values(revenueByMonth).map(e => e.value);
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
    const avgMomGrowth = growthMonths > 0 ? (totalGrowthPct / growthMonths) : 0;
    const avgMomGrowthStr = growthMonths > 0
      ? `${avgMomGrowth > 0 ? '+' : ''}${avgMomGrowth.toFixed(1)}% Avg`
      : '0% Avg';

    // Metrics Trends (handle zero baselines without artificial +100% badges)
    const currentMonthIdx = revenueValues.length - 1;
    const prevMonthIdx = currentMonthIdx - 1;
    const currProfit = revenueValues[currentMonthIdx] || 0;
    const prevProfit = prevMonthIdx >= 0 ? revenueValues[prevMonthIdx] : 0;

    const formatTrendPair = (curr: number, prev: number) => {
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
    };

    const now = new Date().getTime();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
    const sixtyDaysAgo = thirtyDaysAgo - 30 * 24 * 60 * 60 * 1000;

    let currUtilBookings = 0;
    let prevUtilBookings = 0;
    let currTermDays = 0;
    let prevTermDays = 0;

    bookings.forEach(b => {
      if (b.status === 'Cancelled' || b.status === 'Draft') return;
      const d = new Date(b.created_at).getTime();
      const term = b.start_date && b.end_date ? Math.max(1, (new Date(b.end_date).getTime() - new Date(b.start_date).getTime()) / (1000 * 3600 * 24)) : 0;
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
    });

    const currAvgTerm = totalBookings > 0 && currTermDays > 0 ? currTermDays / Math.max(1, scopedBookings.length) : 0;
    const prevAvgTerm = prevUtilBookings > 0 ? prevTermDays / prevUtilBookings : 0;

    const utilTrend = avgUtil === 0 && currUtilBookings === 0
      ? { value: '0%', positive: true }
      : formatTrendPair(currUtilBookings, prevUtilBookings);

    const trends = {
      profit: formatTrendPair(currProfit, prevProfit),
      utilization: avgUtil === 0 ? { value: '0%', positive: true } : utilTrend,
      serviceTickets: { value: 'Stable', positive: true },
      avgRentalTerm: formatTrendPair(currAvgTerm, prevAvgTerm),
    };

    // Optimization Insight gated behind real utilization thresholds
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

    res.json({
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
        trends
      }
    });

  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
