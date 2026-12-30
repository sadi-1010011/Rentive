import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  Wrench,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ServerWakeBanner } from '@/components/shared';
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  LoadMoreFooter,
  Modal,
  PageHeader,
  PaginationBar,
  SearchInput,
  SelectInput,
  SkeletonCard,
  Tabs,
} from '@/components/ui';
import { DEFAULT_ASSET_IMAGE, getAssetDetailsRoute } from '@/constants';
import { useIsMobileViewport } from '@/hooks/useIsMobileViewport';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { EASE_OUT_EXPO } from '@/lib/motion';
import {
  MAINTENANCE_PAGE_SIZE,
  useAssetsQuery,
  useCompleteMaintenanceMutation,
  useCreateMaintenanceMutation,
  useMaintenanceSummaryQuery,
  useUpdateAssetMutation,
} from '@/hooks/queries';
import { maintenanceApi } from '@/api';
import { mapApiMaintenanceLog } from '@/api/mappers';
import { toast } from '@/hooks/useToast';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, scopeQueryKey, useWorkspaceScope } from '@/hooks/queries/queryKeys';
import { getCurrencySymbol, parseLocalDate } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { AssetStatus } from '@/types';

type QueueFilter = 'All' | 'Pending' | 'Completed';

export default function Maintenance() {
  const navigate = useNavigate();
  const { user } = useAppStore();
  const scope = useWorkspaceScope();
  const currencySymbol = getCurrencySymbol(user?.currency);
  const isMobile = useIsMobileViewport();

  const [statusFilter, setStatusFilter] = useState<QueueFilter>('Pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [mobileItems, setMobileItems] = useState<
    Array<
      ReturnType<typeof mapApiMaintenanceLog> & {
        asset: { id: string; name: string; sku: string; image: string; status: AssetStatus } | null;
      }
    >
  >([]);
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  // Schedule form state
  const [formAssetId, setFormAssetId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formTech, setFormTech] = useState('');
  const [formCost, setFormCost] = useState('');
  const [formMarkMaintenance, setFormMarkMaintenance] = useState(true);

  const { data: assets = [] } = useAssetsQuery();
  const summaryQuery = useMaintenanceSummaryQuery();
  const { data: summary } = summaryQuery;
  const createMutation = useCreateMaintenanceMutation(formAssetId || undefined);
  const completeMutation = useCompleteMaintenanceMutation();
  const updateAssetMutation = useUpdateAssetMutation();

  useEffect(() => {
    setPage(1);
    setMobileItems([]);
  }, [statusFilter, searchQuery]);

  const queueQuery = useQuery({
    queryKey: scopeQueryKey(
      [
        ...queryKeys.maintenanceQueue,
        { status: statusFilter, search: searchQuery.trim(), page, limit: MAINTENANCE_PAGE_SIZE },
      ],
      scope,
    ),
    queryFn: async () => {
      const res = await maintenanceApi.listAllPaginated({
        page,
        limit: MAINTENANCE_PAGE_SIZE,
        status: statusFilter,
        search: searchQuery.trim() || undefined,
      });
      return {
        items: res.data.map((row) => ({
          ...mapApiMaintenanceLog(row),
          asset: row.assets
            ? {
                id: row.assets.id,
                name: row.assets.name,
                sku: row.assets.sku,
                image: row.assets.image_url || DEFAULT_ASSET_IMAGE,
                status: row.assets.status,
              }
            : null,
        })),
        meta: res.meta,
      };
    },
  });

  const isQueueSlow = useSlowLoading(queueQuery.isLoading && page === 1, {
    isRetrying: queueQuery.failureCount > 0,
  });

  useEffect(() => {
    if (!isMobile || !queueQuery.data) return;
    if (page === 1) {
      setMobileItems(queueQuery.data.items);
    } else {
      setMobileItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const next = queueQuery.data.items.filter((i) => !seen.has(i.id));
        return next.length > 0 ? [...prev, ...next] : prev;
      });
    }
  }, [isMobile, page, queueQuery.data]);

  const displayedItems = isMobile
    ? page === 1 && mobileItems.length === 0
      ? (queueQuery.data?.items ?? [])
      : mobileItems
    : (queueQuery.data?.items ?? []);

  const meta = queueQuery.data?.meta;

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const handleOpenSchedule = () => {
    if (!formAssetId && assets.length > 0) {
      setFormAssetId(assets[0].id);
    }
    setShowScheduleModal(true);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formAssetId || !formTitle.trim()) {
      toast.error('Please select an asset and enter a service description.');
      return;
    }

    try {
      await createMutation.mutateAsync({
        asset_id: formAssetId,
        description: formTitle.trim(),
        date: formDate,
        technician: formTech.trim() || undefined,
        cost: Number(formCost) > 0 ? Number(formCost) : 0,
        status: 'Pending',
      });

      const targetAsset = assets.find((a) => a.id === formAssetId);
      if (formMarkMaintenance && targetAsset && targetAsset.status !== 'Maintenance') {
        await updateAssetMutation.mutateAsync({ id: formAssetId, status: 'Maintenance' });
      }

      toast.success('Maintenance ticket scheduled');
      setShowScheduleModal(false);
      setFormTitle('');
      setFormTech('');
      setFormCost('');
      setPage(1);
      setMobileItems([]);
      void queueQuery.refetch();
    } catch {
      // Handled by mutation onError
    }
  };

  const handleComplete = (logId: string) => {
    completeMutation.mutate(logId, {
      onSuccess: () => {
        void queueQuery.refetch();
      },
    });
  };

  return (
    <div className="animate-fadeIn space-y-4 pb-20 md:space-y-6 md:pb-8">
      <PageHeader
        title="Maintenance Queue"
        subtitle="Track service tickets, overdue repairs, and fleet maintenance spend."
        hideTitleOnMobile
        actions={
          <Button
            variant="primary"
            size="md"
            icon={<Plus className="h-4 w-4" />}
            onClick={handleOpenSchedule}
            className="shrink-0"
          >
            Schedule Service
          </Button>
        }
      />

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Card>
          <CardContent className="p-3.5 md:p-4">
            <div className="text-ink-muted flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase">
              <Clock className="text-warning h-3.5 w-3.5" />
              Pending
            </div>
            <p className="text-ink mt-1.5 text-2xl font-bold tabular-nums">
              {summary?.pendingCount ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 md:p-4">
            <div className="text-ink-muted flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase">
              <AlertTriangle className="text-danger h-3.5 w-3.5" />
              Overdue
            </div>
            <p className="text-danger mt-1.5 text-2xl font-bold tabular-nums">
              {summary?.overdueCount ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 md:p-4">
            <div className="text-ink-muted flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase">
              <CheckCircle2 className="text-success h-3.5 w-3.5" />
              Completed
            </div>
            <p className="text-success mt-1.5 text-2xl font-bold tabular-nums">
              {summary?.completedCount ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-w-0 p-3.5 md:p-4">
            <div className="text-ink-muted flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase">
              <Wrench className="text-brand h-3.5 w-3.5 shrink-0" />
              Total Spend
            </div>
            <p className="text-ink mt-1.5 text-xl font-bold break-words tabular-nums sm:text-2xl">
              {currencySymbol}
              {(summary?.totalSpend ?? 0).toLocaleString('en-IN')}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs
          layoutId="maintenanceQueueTabs"
          value={statusFilter}
          onChange={(val) => setStatusFilter(val as QueueFilter)}
          options={[
            { value: 'Pending', label: 'Pending', badge: summary?.pendingCount ?? 0 },
            { value: 'Completed', label: 'Completed' },
            { value: 'All', label: 'All Tickets' },
          ]}
        />
        <SearchInput
          value={searchQuery}
          onSearch={setSearchQuery}
          placeholder="Search asset, SKU, technician..."
          className="md:w-72"
        />
      </div>

      {/* Queue List */}
      <motion.div
        key={statusFilter}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
        className="space-y-4"
      >
      {queueQuery.isLoading && page === 1 ? (
        <div className="space-y-3" data-testid="maintenance-loading">
          {isQueueSlow && <ServerWakeBanner retryCount={queueQuery.failureCount} />}
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : queueQuery.isError ? (
        <EmptyState
          icon={AlertTriangle}
          title="Could not load maintenance logs"
          description="We ran into a problem fetching your maintenance queue. Please try again."
          actionLabel={queueQuery.isFetching ? 'Retrying...' : 'Retry'}
          onAction={() => {
            void queueQuery.refetch();
            void summaryQuery.refetch();
          }}
          className="bg-surface border-edge-strong rounded-2xl border border-dashed"
        />
      ) : displayedItems.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title={
            statusFilter === 'Pending'
              ? 'No pending maintenance tickets'
              : 'No maintenance tickets found'
          }
          description={
            searchQuery
              ? 'No service logs match your current search.'
              : statusFilter === 'Pending' && (summary?.completedCount ?? 0) > 0
                ? `There are ${summary?.completedCount ?? 0} completed ticket(s) in your history.`
                : statusFilter === 'Pending'
                  ? 'Every piece of equipment is clear with zero pending service tickets.'
                  : 'Schedule a service log whenever an asset needs inspection or repair.'
          }
          actionLabel={
            !searchQuery && statusFilter === 'Pending' && (summary?.completedCount ?? 0) > 0
              ? 'View All Tickets'
              : 'Schedule Service'
          }
          onAction={
            !searchQuery && statusFilter === 'Pending' && (summary?.completedCount ?? 0) > 0
              ? () => setStatusFilter('All')
              : handleOpenSchedule
          }
          className="bg-surface border-edge-strong rounded-2xl border border-dashed"
        />
      ) : (
        <div className="space-y-3">
          {displayedItems.map((log) => {
            const parsedDate = parseLocalDate(log.rawDate || log.date);
            const isOverdue =
              log.status !== 'Completed' && !isNaN(parsedDate.getTime()) && parsedDate < todayStart;

            return (
              <Card key={log.id} className="transition-colors">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    {log.asset ? (
                      <img
                        src={log.asset.image || DEFAULT_ASSET_IMAGE}
                        alt={log.asset.name}
                        loading="lazy"
                        decoding="async"
                        className="border-edge h-12 w-12 shrink-0 rounded-xl border object-cover"
                      />
                    ) : (
                      <div className="bg-surface-subtle text-brand flex h-12 w-12 shrink-0 items-center justify-center rounded-xl">
                        <Wrench className="h-5 w-5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-ink truncate text-sm font-bold">{log.title}</h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            log.status === 'Completed'
                              ? 'bg-success-tint text-success border-success-border'
                              : isOverdue
                                ? 'bg-danger-tint text-danger border-danger-border'
                                : 'bg-warning-tint text-warning border-warning-border'
                          }`}
                        >
                          {log.status === 'Completed'
                            ? 'Completed'
                            : isOverdue
                              ? 'Overdue'
                              : 'Pending'}
                        </span>
                      </div>

                      <div className="text-ink-muted flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        {log.asset && (
                          <button
                            type="button"
                            onClick={() => navigate(getAssetDetailsRoute(log.asset!.id))}
                            className="text-brand inline-flex max-w-full cursor-pointer flex-wrap items-center gap-1 text-left font-semibold hover:underline"
                          >
                            {log.asset.name}
                            <span className="text-ink-muted font-mono text-[10.5px]">
                              ({log.asset.sku})
                            </span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </button>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {log.date}
                        </span>
                        {log.technician && <span>Tech: {log.technician}</span>}
                        <span className="text-ink font-semibold tabular-nums">
                          {currencySymbol}
                          {Number(log.cost || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {log.status !== 'Completed' && (
                    <div className="flex shrink-0 items-center justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={completeMutation.isPending}
                        icon={<CheckCircle2 className="text-success h-4 w-4" />}
                        onClick={() => handleComplete(log.id)}
                      >
                        Mark Completed
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {meta && meta.total > 0 && (
        isMobile ? (
          <LoadMoreFooter
            loadedCount={displayedItems.length}
            total={meta.total}
            hasMore={Boolean(meta?.hasMore)}
            isLoadingMore={queueQuery.isFetching && page > 1}
            onLoadMore={() => setPage((p) => p + 1)}
            autoLoad
            label="tickets"
          />
        ) : (
          <PaginationBar
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            limit={meta.limit}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )
      )}
      </motion.div>

      <Modal
        isOpen={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        title="Schedule Maintenance"
        subtitle="Create a service ticket for any item in your fleet."
        size="md"
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-4">
          <SelectInput
            label="Asset"
            required
            value={formAssetId}
            onChange={(e) => setFormAssetId(e.target.value)}
            options={[
              { value: '', label: 'Select an asset' },
              ...assets.map((asset) => ({
                value: asset.id,
                label: `${asset.name} (${asset.sku})`,
              })),
            ]}
          />

          <Input
            label="Service Description"
            required
            placeholder="e.g. Sensor cleaning, brake pad replacement"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Scheduled Date"
              type="date"
              required
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
            />
            <Input
              label={`Estimated Cost (${currencySymbol})`}
              type="number"
              min="0"
              step="any"
              placeholder="0"
              value={formCost}
              onChange={(e) => setFormCost(e.target.value)}
            />
          </div>

          <Input
            label="Technician / Vendor (Optional)"
            placeholder="e.g. Authorized Service Center"
            value={formTech}
            onChange={(e) => setFormTech(e.target.value)}
          />

          <label className="bg-surface-field border-edge flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold">
            <input
              type="checkbox"
              checked={formMarkMaintenance}
              onChange={(e) => setFormMarkMaintenance(e.target.checked)}
              className="accent-brand h-4 w-4 rounded"
            />
            Set asset status to Maintenance (blocks new bookings until completed)
          </label>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowScheduleModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={createMutation.isPending || updateAssetMutation.isPending}
            >
              Schedule Ticket
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
