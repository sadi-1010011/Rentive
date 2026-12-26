import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { QueryErrorState, ServerWakeBanner } from '@/components/shared';
import { Button, PageHeader, SkeletonCard, SkeletonMetric } from '@/components/ui';
import { useAnalyticsReportQuery } from '@/hooks/queries';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { toast } from '@/hooks/useToast';
import { buildAnalyticsCsv, triggerCsvDownload } from '@/lib/domain';
import { getCurrencySymbol } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { AnalyticsKpiGrid } from './analytics/AnalyticsKpiGrid';
import { CategoryAllocationCard } from './analytics/CategoryAllocationCard';
import { MomGrowthBarChart } from './analytics/MomGrowthBarChart';
import { PaymentMethodsCard } from './analytics/PaymentMethodsCard';
import { RevenueLineChart } from './analytics/RevenueLineChart';
import { TopYieldLeaderboard } from './analytics/TopYieldLeaderboard';

export default function Analytics() {
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | 'ytd'>('30d');
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const downloadTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current);
    };
  }, []);

  const analyticsQuery = useAnalyticsReportQuery(timeframe);
  const { data, isLoading, isError, isFetching, failureCount, refetch } = analyticsQuery;
  const isSlow = useSlowLoading(isLoading, { isRetrying: failureCount > 0 });

  const revenueData = data?.revenueData || [];
  const categoryUtilization = data?.categoryUtilization || [];
  const paymentMethodsData = data?.paymentMethodsData || [];
  const momRevenueData = data?.momRevenueData || [];
  const topYieldingAssetsData = data?.topYieldingAssetsData || [];

  const handleExport = () => {
    const csv = buildAnalyticsCsv(data, revenueData, topYieldingAssetsData);
    triggerCsvDownload(csv, `rentive-analytics-${timeframe}.csv`);
    setDownloadSuccess(true);
    toast.success(`Analytics report (${timeframe.toUpperCase()}) exported!`);
    if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current);
    downloadTimerRef.current = setTimeout(() => setDownloadSuccess(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="animate-fadeIn space-y-6">
        <PageHeader
          title="Analytics"
          subtitle="Deep insights into revenue performance and asset yield ratios."
          hideTitleOnMobile
        />
        {isSlow && <ServerWakeBanner retryCount={failureCount} />}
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

  if (isError || !data) {
    return (
      <div className="animate-fadeIn space-y-6">
        <PageHeader
          title="Analytics"
          subtitle="Deep insights into revenue performance and asset yield ratios."
          hideTitleOnMobile
          actions={
            <select
              aria-label="Analytics timeframe"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as '7d' | '30d' | 'ytd')}
              className="border-edge-strong bg-surface text-ink focus:border-brand h-10 rounded-xl border px-3.5 text-xs font-bold outline-none"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="ytd">Year To Date</option>
            </select>
          }
        />
        <QueryErrorState
          title="Could not load analytics"
          description="We ran into a problem fetching your analytics report. Please try again."
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Deep insights into revenue performance and asset yield ratios."
        hideTitleOnMobile
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              variant="secondary"
              size="md"
              onClick={handleExport}
              className="whitespace-nowrap"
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
              aria-label="Analytics timeframe"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as '7d' | '30d' | 'ytd')}
              className="border-edge-strong bg-surface text-ink focus:border-brand h-10 rounded-xl border px-3.5 text-xs font-bold outline-none"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="ytd">Year To Date</option>
            </select>
          </div>
        }
      />

      <AnalyticsKpiGrid summary={data?.summary} currencySymbol={currencySymbol} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <RevenueLineChart
          revenueData={revenueData}
          ytdRevenue={data?.summary?.ytdRevenue}
          currencySymbol={currencySymbol}
        />
        <CategoryAllocationCard
          categoryUtilization={categoryUtilization}
          optimizationInsight={data?.optimizationInsight}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PaymentMethodsCard paymentMethodsData={paymentMethodsData} />
        <MomGrowthBarChart
          momRevenueData={momRevenueData}
          avgMomGrowth={data?.summary?.avgMomGrowth}
          currencySymbol={currencySymbol}
        />
      </div>

      <TopYieldLeaderboard topYieldingAssetsData={topYieldingAssetsData} timeframe={timeframe} />
    </div>
  );
}
