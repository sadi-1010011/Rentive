/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Percent,
  CheckCircle2,
} from 'lucide-react';
import { PageHeader, Button, SkeletonMetric, SkeletonCard } from '@/components/ui';
import { toast } from '@/hooks/useToast';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAppStore } from '@/store/useAppStore';
import { getCurrencySymbol } from '@/lib/utils';
import type {
  AnalyticsCategoryAllocation,
  AnalyticsMomRevenueItem,
  AnalyticsPaymentMethodItem,
  AnalyticsReportDto,
  AnalyticsRevenuePoint,
  AnalyticsTopAsset,
} from '@/types/api';

export default function Analytics() {
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | 'ytd'>('30d');
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);

  const { data, isLoading } = useQuery<AnalyticsReportDto>({
    queryKey: ['analytics', timeframe],
    queryFn: async () => {
      const response = await api.get<AnalyticsReportDto>('/analytics', { params: { timeframe } });
      return response.data;
    },
  });

  const handleExport = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Net Profit', data?.summary?.totalProfit || '0'],
      ['Gross Revenue', data?.summary?.grossRevenue || data?.summary?.totalProfit || '0'],
      ['Maintenance Expenses', data?.summary?.totalExpenses || '0'],
      ['Avg Utilization', data?.summary?.avgUtil || '0%'],
      ['Service Tickets', data?.summary?.serviceTickets || '0 Active'],
      ['Avg Rental Term', data?.summary?.avgRentalTerm || '0 Days'],
      ['YTD Revenue', data?.summary?.ytdRevenue || '0'],
      [],
      ['Month', 'Revenue'],
      ...revenueData.map((r: AnalyticsRevenuePoint) => [r.month, String(r.value)]),
      [],
      ['Top Asset', 'ID', 'Utilization', 'Earnings'],
      ...topYieldingAssetsData.map((a: AnalyticsTopAsset) => [
        a.name,
        a.id,
        a.utilization,
        a.earnings,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c: string) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rentive-analytics-${timeframe}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setDownloadSuccess(true);
    toast.success(`Analytics report (${timeframe.toUpperCase()}) exported!`);
    setTimeout(() => setDownloadSuccess(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="animate-fadeIn space-y-6">
        <PageHeader
          title="Analytics"
          subtitle="Deep insights into revenue performance and asset yield ratios."
          hideTitleOnMobile
        />
        <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
          <SkeletonMetric />
          <SkeletonMetric />
          <SkeletonMetric />
          <SkeletonMetric />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  // Fallback to empty arrays if data is somehow undefined
  const revenueData = data?.revenueData || [];
  const categoryUtilization = data?.categoryUtilization || [];
  const paymentMethodsData = data?.paymentMethodsData || [];
  const momRevenueData = data?.momRevenueData || [];
  const topYieldingAssetsData = data?.topYieldingAssetsData || [];

  const maxRevenue =
    revenueData.length > 0
      ? Math.max(...revenueData.map((d: AnalyticsRevenuePoint) => d.value))
      : 0;

  const xStep = revenueData.length > 1 ? 500 / (revenueData.length - 1) : 0;
  const points = revenueData.map((d: AnalyticsRevenuePoint, i: number) => {
    const y = maxRevenue > 0 ? 200 - (d.value / maxRevenue) * 160 : 200;
    return `${i * xStep} ${y}`;
  });

  const areaPath =
    points.length > 0
      ? `M 0 200 ${points.map((p: string) => `L ${p}`).join(' ')} L 500 200 Z`
      : 'M 0 200 L 500 200 Z';

  const linePath =
    points.length > 0
      ? `M ${points[0]} ${points
          .slice(1)
          .map((p: string) => `L ${p}`)
          .join(' ')}`
      : 'M 0 200 L 500 200';

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Deep insights into revenue performance and asset yield ratios."
        hideTitleOnMobile
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              size="md"
              onClick={handleExport}
              icon={
                downloadSuccess ? (
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                ) : (
                  <Download className="h-4 w-4" />
                )
              }
            >
              {downloadSuccess ? 'Exported CSV!' : 'Export Reports'}
            </Button>
            <select
              value={timeframe}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setTimeframe(e.target.value as '7d' | '30d' | 'ytd')
              }
              className="border-edge-strong bg-surface text-ink focus:border-brand h-10 rounded-xl border px-3.5 text-xs font-bold outline-none"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="ytd">Year To Date</option>
            </select>
          </div>
        }
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
        <div className="bg-surface border-edge space-y-2 rounded-2xl border p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="dark:text-ink-muted text-xs font-bold tracking-wider text-gray-400 capitalize">
              Net Profit
            </span>
            {data?.summary?.trends?.profit && (
              <span
                className={`flex items-center rounded px-2 py-0.5 text-[10px] font-bold ${
                  ['0%', 'Stable', 'New'].includes(data.summary.trends.profit.value)
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                    : data.summary.trends.profit.positive
                      ? 'bg-green-50 text-green-600 dark:bg-green-950/60 dark:text-green-400'
                      : 'text-danger bg-red-50 dark:bg-red-950/60 dark:text-red-400'
                }`}
              >
                {['0%', 'Stable', 'New'].includes(data.summary.trends.profit.value) ? null : data
                    .summary.trends.profit.positive ? (
                  <ArrowUpRight className="mr-0.5 h-3 w-3" />
                ) : (
                  <ArrowDownRight className="mr-0.5 h-3 w-3" />
                )}
                {data.summary.trends.profit.value}
              </span>
            )}
          </div>
          <p className="text-ink text-2xl font-bold tracking-tight tabular-nums md:text-3xl">
            {data?.summary?.totalProfit || `${currencySymbol}0`}
          </p>
          <span className="dark:text-ink-muted block text-[10px] font-semibold text-gray-400 uppercase">
            {data?.summary?.grossRevenue
              ? `Gross ${data.summary.grossRevenue} − ${data.summary.totalExpenses || `${currencySymbol}0`} maint.`
              : 'Net revenue margin'}
          </span>
        </div>

        <div className="bg-surface border-edge space-y-2 rounded-2xl border p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="dark:text-ink-muted text-xs font-bold tracking-wider text-gray-400 capitalize">
              Avg. Util
            </span>
            {data?.summary?.trends?.utilization && (
              <span
                className={`flex items-center rounded px-2 py-0.5 text-[10px] font-bold ${
                  ['0%', 'Stable', 'New'].includes(data.summary.trends.utilization.value)
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                    : data.summary.trends.utilization.positive
                      ? 'bg-green-50 text-green-600 dark:bg-green-950/60 dark:text-green-400'
                      : 'text-danger bg-red-50 dark:bg-red-950/60 dark:text-red-400'
                }`}
              >
                {['0%', 'Stable', 'New'].includes(data.summary.trends.utilization.value) ? null : data
                    .summary.trends.utilization.positive ? (
                  <ArrowUpRight className="mr-0.5 h-3 w-3" />
                ) : (
                  <ArrowDownRight className="mr-0.5 h-3 w-3" />
                )}
                {data.summary.trends.utilization.value}
              </span>
            )}
          </div>
          <p className="text-brand text-2xl font-bold tracking-tight tabular-nums md:text-3xl">
            {data?.summary?.avgUtil || '0%'}
          </p>
          <span className="dark:text-ink-muted block text-[10px] font-semibold text-gray-400 uppercase">
            Active tracking fleet
          </span>
        </div>

        <div className="bg-surface border-edge space-y-2 rounded-2xl border p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="dark:text-ink-muted text-xs font-bold tracking-wider text-gray-400 capitalize">
              Service Tickets
            </span>
            {data?.summary?.trends?.serviceTickets && (
              <span
                className={`flex items-center rounded px-2 py-0.5 text-[10px] font-bold ${data.summary.trends.serviceTickets.positive ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' : 'text-danger bg-red-50 dark:bg-red-950/60 dark:text-red-400'}`}
              >
                {data.summary.trends.serviceTickets.value}
              </span>
            )}
          </div>
          <p className="text-ink text-2xl font-bold tracking-tight tabular-nums md:text-3xl">
            {data?.summary?.serviceTickets || '0 Active'}
          </p>
          <span className="dark:text-ink-muted block text-[10px] font-semibold text-gray-400 uppercase">
            Under maintenance
          </span>
        </div>

        <div className="bg-surface border-edge space-y-2 rounded-2xl border p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="dark:text-ink-muted text-xs font-bold tracking-wider text-gray-400 capitalize">
              Avg. Rental Term
            </span>
            {data?.summary?.trends?.avgRentalTerm && (
              <span
                className={`flex items-center rounded px-2 py-0.5 text-[10px] font-bold ${data.summary.trends.avgRentalTerm.positive ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' : 'text-danger bg-red-50 dark:bg-red-950/60 dark:text-red-400'}`}
              >
                {['0%', 'Stable', 'New'].includes(data.summary.trends.avgRentalTerm.value) ? null : data
                    .summary.trends.avgRentalTerm.positive ? (
                  <ArrowUpRight className="mr-0.5 h-3 w-3" />
                ) : (
                  <ArrowDownRight className="mr-0.5 h-3 w-3" />
                )}
                {data.summary.trends.avgRentalTerm.value}
              </span>
            )}
          </div>
          <p className="text-ink text-2xl font-bold tracking-tight tabular-nums md:text-3xl">
            {data?.summary?.avgRentalTerm || '0 Days'}
          </p>
          <span className="dark:text-ink-muted block text-[10px] font-semibold text-gray-400 uppercase">
            Average loop cycle
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Revenue Timeline Area Chart */}
        <div className="bg-surface border-edge space-y-6 rounded-2xl border p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-ink text-lg font-bold">Revenue Stream Index</h3>
              <p className="text-ink-subtle mt-0.5 text-xs">Gross collections monthly timeline</p>
            </div>
            <span className="bg-brand-tint text-brand border-brand/10 dark:border-brand-accent/30 rounded-full border px-3 py-1 text-xs font-bold">
              {data?.summary?.ytdRevenue || `YTD ${currencySymbol}0`}
            </span>
          </div>

          {/* Render Premium Vector Line Chart */}
          <div className="relative h-64 w-full pt-4">
            <svg viewBox="0 0 500 200" className="h-full w-full overflow-visible">
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#735c00" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#735c00" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal helper lines */}
              <line
                x1="0"
                y1="50"
                x2="500"
                y2="50"
                stroke="currentColor"
                className="text-edge"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1="0"
                y1="100"
                x2="500"
                y2="100"
                stroke="currentColor"
                className="text-edge"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1="0"
                y1="150"
                x2="500"
                y2="150"
                stroke="currentColor"
                className="text-edge"
                strokeWidth="1"
                strokeDasharray="3 3"
              />

              {/* Plot area path */}
              <path d={areaPath} fill="url(#areaGrad)" />

              {/* Plot line path */}
              <motion.path
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.85, ease: EASE_OUT_EXPO }}
                d={linePath}
                fill="none"
                stroke="#735c00"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive data point circles */}
              {points.map((pt: string, idx: number) => {
                const [cx, cy] = pt.split(' ');
                const isLast = idx === points.length - 1;
                const isHovered = hoveredPointIdx === idx;
                return (
                  <g key={idx}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 6 : isLast ? 5 : 3.5}
                      fill={isHovered || isLast ? '#735c00' : '#d4af37'}
                      stroke="white"
                      strokeWidth="2"
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setHoveredPointIdx(idx)}
                      onMouseLeave={() => setHoveredPointIdx(null)}
                      onClick={() => setHoveredPointIdx(hoveredPointIdx === idx ? null : idx)}
                    />
                  </g>
                );
              })}
            </svg>
            <div className="text-ink-secondary dark:text-ink bg-surface-field border-edge absolute top-2 left-2 rounded-lg border px-2.5 py-1 text-[10px] font-bold tabular-nums shadow-xs">
              {hoveredPointIdx !== null && revenueData[hoveredPointIdx]
                ? `${revenueData[hoveredPointIdx].month}: ${currencySymbol}${Number(revenueData[hoveredPointIdx].value).toLocaleString('en-IN')}`
                : `Peak: ${currencySymbol}${maxRevenue.toLocaleString('en-IN')}`}
            </div>
          </div>

          {/* Timeline months */}
          <div className="dark:text-ink-muted flex justify-between px-1 text-[10px] font-bold tracking-wider text-gray-400 uppercase">
            {revenueData.map((d: AnalyticsRevenuePoint, i: number) => (
              <span key={i}>{d.month}</span>
            ))}
          </div>
        </div>

        {/* Category Utilization Progress */}
        <div className="bg-surface border-edge space-y-6 rounded-2xl border p-6 shadow-sm">
          <div>
            <h3 className="text-ink text-lg font-bold">Asset Class Allocation</h3>
            <p className="text-ink-subtle mt-0.5 text-xs">Fleet distribution yield indicators</p>
          </div>

          <div className="space-y-4">
            {categoryUtilization.length === 0 ? (
              <p className="border-edge bg-surface-muted/60 text-ink-muted rounded-xl border border-dashed p-4 text-center text-xs italic">
                No asset categories available yet.
              </p>
            ) : (
              categoryUtilization.map((cat: AnalyticsCategoryAllocation, idx: number) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-secondary font-bold">{cat.name}</span>
                    <span className="text-brand font-bold">{cat.percentage}%</span>
                  </div>
                  <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${cat.percentage}%` }}
                      transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                      className={`h-2 rounded-full ${cat.color}`}
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-brand-tint dark:bg-brand-accent/12 border-brand/10 dark:border-brand-accent/25 flex items-start gap-3 rounded-xl border p-4 text-xs">
            <Percent className="text-brand mt-0.5 h-5 w-5 shrink-0" />
            <p className="leading-relaxed text-[#5c4300] dark:text-[#e8d9a8]">
              <strong>{data?.optimizationInsight?.split(':')[0]}:</strong>{' '}
              {data?.optimizationInsight?.split(':')[1]}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Payment Methods Breakdown */}
        <div className="bg-surface border-edge flex h-full flex-col rounded-2xl border p-6 shadow-sm transition-shadow hover:shadow-md">
          <div>
            <h3 className="text-ink text-lg font-bold">Payment Methods</h3>
            <p className="text-ink-subtle mt-0.5 text-xs">Revenue distribution by channel</p>
          </div>
          <div className="mt-8 flex flex-1 flex-col justify-center space-y-6">
            {paymentMethodsData.length === 0 ? (
              <p className="border-edge bg-surface-muted/60 text-ink-muted rounded-xl border border-dashed p-6 text-center text-xs italic">
                No payment channel data recorded in this period.
              </p>
            ) : (
              paymentMethodsData.map((pm: AnalyticsPaymentMethodItem, idx: number) => (
                <div key={idx} className="group cursor-default space-y-2">
                  <div className="flex items-end justify-between text-sm">
                    <span className="text-ink flex items-center gap-2 font-semibold">
                      <span className={`h-2.5 w-2.5 rounded-full shadow-sm ${pm.color}`}></span>
                      {pm.method}
                    </span>
                    <div className="flex items-baseline gap-3 text-right">
                      <span className="text-ink font-bold tabular-nums">{pm.amount}</span>
                      <span className="dark:text-ink-muted inline-block w-8 text-right text-[11px] font-bold text-gray-400">
                        {pm.percentage}%
                      </span>
                    </div>
                  </div>
                  <div className="bg-surface-muted dark:bg-surface-subtle h-2 w-full overflow-hidden rounded-full shadow-inner">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pm.percentage}%` }}
                      transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
                      className={`h-full rounded-full ${pm.color} shadow-sm`}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* MoM Revenue Representation */}
        <div className="bg-surface border-edge flex h-full flex-col rounded-2xl border p-6 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-ink text-lg font-bold">Period over Period</h3>
              <p className="text-ink-subtle mt-0.5 text-xs">Month-over-month revenue growth</p>
            </div>
            <div
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-sm ${
                data?.summary?.avgMomGrowth?.includes('-')
                  ? 'text-danger border-danger/20 bg-red-50 dark:bg-red-950/60 dark:text-red-400'
                  : 'bg-brand-tint text-brand border-brand/20 dark:border-brand-accent/30'
              }`}
            >
              <TrendingUp
                className={`h-3.5 w-3.5 ${data?.summary?.avgMomGrowth?.includes('-') ? 'rotate-180' : ''}`}
              />{' '}
              {data?.summary?.avgMomGrowth || '0% Avg'}
            </div>
          </div>

          <div className="mt-8 flex h-44 items-end justify-between gap-3">
            {momRevenueData.map(
              (data: AnalyticsMomRevenueItem, idx: number, arr: AnalyticsMomRevenueItem[]) => {
                const max = Math.max(...arr.map((d: AnalyticsMomRevenueItem) => d.revenue));
                const height = max > 0 ? (data.revenue / max) * 100 : 0;
                const isCurrent = idx === arr.length - 1;
                return (
                  <div
                    key={idx}
                    className="group relative flex h-full flex-1 cursor-default flex-col items-center justify-end"
                  >
                    {/* Tooltip style label */}
                    <div className="pointer-events-none absolute top-0 z-10 mb-2 rounded bg-[#111111] px-2 py-1 text-[10px] font-bold whitespace-nowrap text-white opacity-0 shadow-md transition-opacity duration-300 group-hover:opacity-100">
                      {currencySymbol}
                      {data.label}
                    </div>

                    {/* Bar container */}
                    <div className="dark:bg-surface-muted border-edge group-hover:bg-surface-muted dark:group-hover:bg-surface-subtle relative flex h-[85%] w-full max-w-12 items-end justify-center overflow-hidden rounded-t-xl border-b-2 bg-[#f9f8f6] transition-colors">
                      <div
                        className={`w-full rounded-t-xl shadow-sm transition-all duration-1000 ease-out group-hover:opacity-90 ${isCurrent ? 'bg-brand' : 'dark:bg-edge-strong group-hover:bg-brand-accent bg-[#e4e2e1]'}`}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <span
                      className={`mt-3 text-[10px] font-bold tracking-widest uppercase ${isCurrent ? 'text-brand' : 'dark:text-ink-muted text-gray-400'}`}
                    >
                      {data.month}
                    </span>
                  </div>
                );
              },
            )}
          </div>
        </div>
      </div>

      {/* Top Yield Leaderboard */}
      <div className="bg-surface border-edge overflow-hidden rounded-2xl border shadow-sm">
        <div className="border-edge border-b p-6">
          <h3 className="text-ink text-lg font-bold">Top Yielding Asset Fleet</h3>
          <p className="text-ink-subtle mt-0.5 text-xs">Highest financial earning equipment</p>
        </div>
        {/* Mobile Stacked Cards */}
        <div className="divide-edge divide-y md:hidden">
          {topYieldingAssetsData.length === 0 ? (
            <p className="text-ink-muted p-6 text-center text-xs italic">
              No asset earnings recorded in this period yet.
            </p>
          ) : (
            topYieldingAssetsData.map((asset: AnalyticsTopAsset, idx: number) => (
              <div key={idx} className="flex items-center gap-3.5 p-4">
                <div className="dark:bg-surface-muted border-edge h-12 w-12 shrink-0 overflow-hidden rounded-xl border bg-gray-50">
                  <img src={asset.image} alt={asset.name} className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <strong className="text-ink block truncate text-sm font-bold">{asset.name}</strong>
                  <span className="text-ink-muted block font-mono text-[11px]">{asset.id}</span>
                  <span className="text-[11px] font-semibold text-green-700 dark:text-green-400">
                    {asset.insurance}
                  </span>
                </div>
                <div className="shrink-0 text-right">
                  <strong className="text-brand block text-sm font-bold tabular-nums">
                    {asset.earnings}
                  </strong>
                  <span className="text-ink-subtle text-[11px] font-semibold">
                    Util: {asset.utilization}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto pb-2 md:block">
          {topYieldingAssetsData.length === 0 ? (
            <p className="text-ink-muted p-8 text-center text-xs italic">
              No asset earnings recorded in this period yet.
            </p>
          ) : (
            <table className="w-full min-w-150 border-collapse text-left text-xs whitespace-nowrap">
              <thead>
                <tr className="bg-surface-field text-ink-subtle border-edge border-b font-bold tracking-wider uppercase">
                  <th className="p-4 pl-6">Equipment</th>
                  <th className="p-4">Util. Rate</th>
                  <th className="p-4">Repl. Insurance</th>
                  <th className="p-4 pr-6 text-right">Earning YTD</th>
                </tr>
              </thead>
              <tbody className="divide-edge text-ink divide-y">
                {topYieldingAssetsData.map((asset: AnalyticsTopAsset, idx: number) => (
                  <tr key={idx}>
                    <td className="flex items-center gap-3 p-4 pl-6">
                      <div className="dark:bg-surface-muted h-10 w-10 overflow-hidden rounded-lg bg-gray-50">
                        <img
                          src={asset.image}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div>
                        <strong className="font-bold">{asset.name}</strong>
                        <span className="dark:text-ink-muted block text-[10px] text-gray-400">
                          {asset.id}
                        </span>
                      </div>
                    </td>
                    <td className="p-4 font-semibold">{asset.utilization}</td>
                    <td className="p-4 font-semibold text-green-700 dark:text-green-400">
                      {asset.insurance}
                    </td>
                    <td className="text-brand p-4 pr-6 text-right font-bold">{asset.earnings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
