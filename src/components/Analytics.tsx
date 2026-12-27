import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2 } from 'lucide-react';
import { QueryErrorState, ServerWakeBanner } from '@/components/shared';
import { Button, PageHeader, Skeleton, SkeletonCard, SkeletonMetric } from '@/components/ui';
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
  const { data, isLoading, isError, isFetching, isPlaceholderData, failureCount, refetch } =
    analyticsQuery;
  const isPeriodSwitching = isPlaceholderData && isFetching;
  const isSlow = useSlowLoading(isLoading || isPeriodSwitching, { isRetrying: failureCount > 0 });

  const revenueData = data?.revenueData || [];
  const categoryUtilization = data?.categoryUtilization || [];
  const paymentMethodsData = data?.paymentMethodsData || [];
  const momRevenueData = data?.momRevenueData || [];
  const topYieldingAssetsData = data?.topYieldingAssetsData || [];

  const handleExport = () => {
    if (!data) return;
    const csv = buildAnalyticsCsv(data, revenueData, topYieldingAssetsData);
    triggerCsvDownload(csv, `rentive-analytics-${timeframe}.csv`);
    setDownloadSuccess(true);
    toast.success(`Analytics report (${timeframe.toUpperCase()}) exported!`);
    if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current);
    downloadTimerRef.current = setTimeout(() => setDownloadSuccess(false), 2000);
  };

  const headerActions = (
    <div className="flex flex-wrap items-center justify-end gap-2.5">
      <Button
        variant="secondary"
        size="md"
        disabled={!data || isLoading}
        onClick={handleExport}
        className="whitespace-nowrap"
        icon={
          downloadSuccess ? (
            <CheckCircle2 className="text-success h-4 w-4" />
          ) : (
            <Download className="h-4 w-4" />
          )
        }
      >
        {downloadSuccess ? 'Exported CSV!' : 'Export Reports'}
      </Button>
      <div className="relative flex items-center">
        {isPeriodSwitching && (
          <Loader2
            aria-label="Updating timeframe"
            className="text-brand-text pointer-events-none absolute left-2.5 h-3.5 w-3.5 animate-spin"
          />
        )}
        <select
          aria-label="Analytics timeframe"
          value={timeframe}
          onChange={(e) => setTimeframe(e.target.value as '7d' | '30d' | 'ytd')}
          className={`border-edge-strong bg-surface text-ink focus:border-brand focus:ring-focus h-10 rounded-xl border pr-3.5 text-xs font-bold outline-none focus:ring-2 ${
            isPeriodSwitching ? 'pl-8' : 'pl-3.5'
          }`}
        >
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="ytd">Year To Date</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Deep insights into revenue performance and asset yield ratios."
        hideTitleOnMobile
        actions={headerActions}
      />

      {isSlow && <ServerWakeBanner retryCount={failureCount} />}

      {isLoading && !data ? (
        <div className="space-y-6" role="status" aria-label="Loading analytics">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:gap-3.5 lg:grid-cols-4 lg:gap-4">
            <SkeletonMetric />
            <SkeletonMetric />
            <SkeletonMetric />
            <SkeletonMetric />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="bg-surface border-edge space-y-4 rounded-2xl border p-6 shadow-sm lg:col-span-2">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="aspect-[5/2] w-full" />
            </div>
            <SkeletonCard className="h-full" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SkeletonCard className="h-64" />
            <SkeletonCard className="h-64" />
          </div>
          <SkeletonCard className="h-56" />
        </div>
      ) : isError || !data ? (
        <QueryErrorState
          title="Could not load analytics"
          description="We ran into a problem fetching your analytics report. Please try again."
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <div
          aria-busy={isPeriodSwitching}
          className={`space-y-6 transition-opacity duration-150 ${
            isPeriodSwitching ? 'opacity-60' : 'opacity-100'
          }`}
        >
          <AnalyticsKpiGrid summary={data.summary} currencySymbol={currencySymbol} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <RevenueLineChart
              revenueData={revenueData}
              ytdRevenue={data.summary?.ytdRevenue}
              currencySymbol={currencySymbol}
            />
            <CategoryAllocationCard
              categoryUtilization={categoryUtilization}
              optimizationInsight={data.optimizationInsight}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <PaymentMethodsCard paymentMethodsData={paymentMethodsData} />
            <MomGrowthBarChart
              momRevenueData={momRevenueData}
              avgMomGrowth={data.summary?.avgMomGrowth}
              currencySymbol={currencySymbol}
            />
          </div>

          <TopYieldLeaderboard
            topYieldingAssetsData={topYieldingAssetsData}
            timeframe={timeframe}
          />
        </div>
      )}
    </div>
  );
}
