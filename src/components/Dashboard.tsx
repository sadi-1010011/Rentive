/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { Bell, Plus, Search, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  BookingDetailsModal,
  QueryErrorState,
  ReturnBookingModal,
  ServerWakeBanner,
} from '@/components/shared';
import { Button, PageHeader, SkeletonCard, SkeletonMetric } from '@/components/ui';
import { ROUTES } from '@/constants';
import {
  useAssetsQuery,
  useBookingsQuery,
  useDashboardMetricsQuery,
  useReturnBookingMutation,
  useUnreadNotificationCountQuery,
  useUpdateBookingMutation,
} from '@/hooks/queries';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { toast } from '@/hooks/useToast';
import {
  buildTodayAgendaItems,
  computeDashboardFleetAvailability,
  type AgendaItem,
} from '@/lib/domain';
import { calculateSafeGrowth, formatCurrency, getCurrencySymbol } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { Booking } from '@/types';
import type { ReturnBookingPayload } from '@/types/api';
import { InventoryStatusCard } from './dashboard/InventoryStatusCard';
import { QRScannerModal } from './dashboard/QRScannerModal';
import { QuickActionsGrid } from './dashboard/QuickActionsGrid';
import { RevenueMetricCard, type RevenuePeriod } from './dashboard/RevenueMetricCard';
import { TodayAgendaList } from './dashboard/TodayAgendaList';
import { UtilizationCard } from './dashboard/UtilizationCard';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);

  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery();
  const assetsQuery = useAssetsQuery();
  const bookingsQuery = useBookingsQuery();
  const dashboardMetricsQuery = useDashboardMetricsQuery();

  const { data: assets = [] } = assetsQuery;
  const { data: bookings = [] } = bookingsQuery;
  const { data: dashboardMetrics } = dashboardMetricsQuery;

  const isLoadingCore = assetsQuery.isLoading || bookingsQuery.isLoading;
  const isErrorCore = assetsQuery.isError || bookingsQuery.isError;
  const coreRetryCount = Math.max(assetsQuery.failureCount, bookingsQuery.failureCount);
  const isCoreSlow = useSlowLoading(isLoadingCore, { isRetrying: coreRetryCount > 0 });
  const isMetricsLoading = dashboardMetricsQuery.isLoading || (!dashboardMetrics && dashboardMetricsQuery.isFetching);
  const isMetricsSlow = useSlowLoading(isMetricsLoading, {
    isRetrying: dashboardMetricsQuery.failureCount > 0,
  });

  const updateBookingMutation = useUpdateBookingMutation();
  const returnBookingMutation = useReturnBookingMutation();

  const [showQRScanner, setShowQRScanner] = useState(false);
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>('week');
  const [viewingBooking, setViewingBooking] = useState<Booking | null>(null);
  const [returningBooking, setReturningBooking] = useState<Booking | null>(null);
  const activeViewingBooking = useMemo(
    () =>
      viewingBooking
        ? (bookings.find((b) => b.id === viewingBooking.id) ?? viewingBooking)
        : null,
    [viewingBooking, bookings],
  );
  const [completedAgendaItems, setCompletedAgendaItems] = useState<Set<string>>(new Set());

  const { revenueData, receivablesFormatted, depositsHeldFormatted, openBalancesCount } =
    useMemo(() => {
      const formatMoney = (val: number) => formatCurrency(Math.round(val), currencySymbol);

      const collections = dashboardMetrics?.collections;
      const toPeriod = (p?: { current: number; growth: string; positive: boolean }) => ({
        amount: formatMoney(p?.current ?? 0),
        growth: p?.growth ?? '0%',
        positive: p?.positive ?? true,
      });

      return {
        revenueData: {
          today: toPeriod(collections?.today),
          week: toPeriod(collections?.week),
          month: toPeriod(collections?.month),
          year: toPeriod(collections?.year),
        },
        receivablesFormatted: formatMoney(dashboardMetrics?.receivables ?? 0),
        depositsHeldFormatted: formatMoney(dashboardMetrics?.depositsHeld ?? 0),
        openBalancesCount: dashboardMetrics?.openBalancesCount ?? 0,
      };
    }, [dashboardMetrics, currencySymbol]);

  const dynamicAgendaItems = useMemo(
    () => buildTodayAgendaItems(bookings, completedAgendaItems),
    [bookings, completedAgendaItems],
  );

  const fleetAvailability = useMemo(
    () => computeDashboardFleetAvailability(assets, bookings),
    [assets, bookings],
  );
  const {
    totalAssetsCount,
    availablePct,
    bookedPct: rentedPct,
    bookedTodayCount: rentedCount,
    reservedTodayCount,
    maintenancePct,
  } = fleetAvailability;

  const utilizationTrend = useMemo(() => {
    if (rentedCount === 0) {
      return { growth: '0%', positive: true };
    }

    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const twoWeeksAgo = weekAgo - 7 * 24 * 60 * 60 * 1000;

    let currWeek = 0;
    let prevWeek = 0;

    for (const b of bookings) {
      if (b.status === 'Cancelled' || b.status === 'Draft') continue;
      const createdTime = new Date(b.createdAt || b.rawStartDate || b.startDate).getTime();
      if (createdTime >= weekAgo) currWeek++;
      else if (createdTime >= twoWeeksAgo) prevWeek++;
    }

    return calculateSafeGrowth(currWeek, prevWeek);
  }, [bookings, rentedCount]);

  const handleAgendaAction = (item: AgendaItem) => {
    if (item.isDisabled) return;

    if (item.actionType === 'end') {
      const matched = bookings.find((b) => b.id === item.bookingId);
      if (matched) setReturningBooking(matched);
      return;
    }

    const nextStatus = item.deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';

    setCompletedAgendaItems((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });

    updateBookingMutation.mutate(
      {
        id: item.bookingId,
        updates: { status: nextStatus, actual_handover_at: new Date().toISOString() },
      },
      {
        onError: () => {
          setCompletedAgendaItems((prev) => {
            const next = new Set(prev);
            next.delete(item.id);
            return next;
          });
        },
      },
    );
  };

  const handleConfirmReturn = (payload: ReturnBookingPayload) => {
    if (!returningBooking) return;
    const agendaId = `end-${returningBooking.id}`;
    returnBookingMutation.mutate(
      { id: returningBooking.id, payload },
      {
        onSuccess: (res) => {
          setCompletedAgendaItems((prev) => {
            const next = new Set(prev);
            next.add(agendaId);
            return next;
          });
          if (res.lateFeeApplied > 0) {
            toast.success(
              `Marked returned · ${currencySymbol}${res.lateFeeApplied.toLocaleString('en-IN')} late fee added.`,
            );
          } else if (res.lateFeeWaived) {
            toast.success('Marked returned · late fee waived.');
          } else {
            toast.success('Item marked returned and inventory released.');
          }
          setReturningBooking(null);
        },
      },
    );
  };

  const handleViewDetails = (item: AgendaItem) => {
    const matchedBooking = bookings.find((b) => b.id === item.bookingId);
    if (matchedBooking) {
      setViewingBooking(matchedBooking);
    }
  };

  if (isLoadingCore) {
    return (
      <div className="space-y-6">
        {isCoreSlow && <ServerWakeBanner retryCount={coreRetryCount} />}
        <div className="grid grid-cols-1 gap-6 md:gap-5 lg:grid-cols-2">
          <SkeletonMetric />
          <SkeletonMetric />
        </div>
        <div className="grid grid-cols-1 gap-6 md:gap-5 lg:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (isErrorCore) {
    return (
      <div className="animate-fadeIn space-y-6">
        <QueryErrorState
          title="Could not load dashboard"
          description="We ran into a problem reaching the server to load your dashboard. Please retry."
          isRetrying={assetsQuery.isFetching || bookingsQuery.isFetching}
          onRetry={() => {
            if (assetsQuery.isError) void assetsQuery.refetch();
            if (bookingsQuery.isError) void bookingsQuery.refetch();
            if (dashboardMetricsQuery.isError) void dashboardMetricsQuery.refetch();
          }}
        />
      </div>
    );
  }

  if (
    assetsQuery.isSuccess &&
    bookingsQuery.isSuccess &&
    assets.length === 0 &&
    bookings.length === 0
  ) {
    return (
      <div className="animate-fadeIn flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
        <div className="bg-brand-tint text-brand border-edge mb-6 flex h-24 w-24 items-center justify-center rounded-full border shadow-sm">
          <Store className="h-12 w-12" />
        </div>
        <h2 className="text-ink mb-2 text-2xl font-bold">Welcome to Rentive!</h2>
        <p className="text-ink-secondary mb-8 max-w-md">
          It looks like you haven't added any assets or bookings yet. Let's get started by setting
          up your inventory.
        </p>
        <div className="flex gap-4">
          <Button
            variant="primary"
            size="lg"
            onClick={() => navigate(ROUTES.INVENTORY)}
            icon={<Plus className="h-5 w-5" />}
            className="dark:bg-brand dark:hover:bg-brand-hover bg-[#111111] hover:bg-[#222222]"
          >
            Add First Asset
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name || 'User'}`}
        subtitle="Here's what's happening with your assets today."
        hideTitleOnMobile
        className="hidden md:flex"
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(ROUTES.INVENTORY)}
              className="bg-surface border-edge hover:bg-surface-muted text-ink flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border shadow-sm transition-all"
              title="Search Inventory"
              aria-label="Search Inventory"
            >
              <Search className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate(ROUTES.NOTIFICATIONS)}
              className="bg-surface hover:bg-surface-muted border-edge text-brand relative hidden h-10 w-10 cursor-pointer items-center justify-center rounded-xl border shadow-sm transition-all md:flex"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="h-4.5 w-4.5" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 h-2 w-2 rounded-full border border-white bg-red-600" />
              )}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 md:gap-5 lg:grid-cols-2">
        <RevenueMetricCard
          period={revenuePeriod}
          onPeriodChange={setRevenuePeriod}
          data={revenueData}
          receivablesAmount={receivablesFormatted}
          openBalancesCount={openBalancesCount}
          depositsHeldAmount={depositsHeldFormatted}
          isLoading={isMetricsLoading}
          isSlow={isMetricsSlow}
          retryCount={dashboardMetricsQuery.failureCount}
          isError={dashboardMetricsQuery.isError}
          onRetry={() => void dashboardMetricsQuery.refetch()}
          onClickReceivables={() => navigate(ROUTES.BOOKINGS)}
        />
        <UtilizationCard
          rentedPct={rentedPct}
          rentedCount={rentedCount}
          totalAssetsCount={totalAssetsCount}
          trend={utilizationTrend}
        />
      </div>

      <QuickActionsGrid onOpenQRScanner={() => setShowQRScanner(true)} />

      <TodayAgendaList
        items={dynamicAgendaItems}
        isUpdating={updateBookingMutation.isPending}
        onViewDetails={handleViewDetails}
        onTriggerAction={handleAgendaAction}
      />

      <InventoryStatusCard
        availablePct={availablePct}
        rentedPct={rentedPct}
        maintenancePct={maintenancePct}
        bookedLabel={reservedTodayCount > 0 ? 'Rented / Booked Today' : 'Rented Out'}
      />

      <QRScannerModal
        isOpen={showQRScanner}
        onClose={() => setShowQRScanner(false)}
        assets={assets}
      />

      <BookingDetailsModal
        booking={activeViewingBooking}
        currencySymbol={currencySymbol}
        onClose={() => setViewingBooking(null)}
      />

      <ReturnBookingModal
        booking={returningBooking}
        currencySymbol={currencySymbol}
        onClose={() => setReturningBooking(null)}
        onConfirm={handleConfirmReturn}
        isPending={returnBookingMutation.isPending}
      />
    </div>
  );
}
