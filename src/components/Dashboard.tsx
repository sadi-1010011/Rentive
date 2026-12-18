/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { Bell, Plus, Search, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BookingDetailsModal } from '@/components/shared';
import { Button, PageHeader, SkeletonCard, SkeletonMetric } from '@/components/ui';
import { ROUTES } from '@/constants';
import {
  useAssetsQuery,
  useBookingsQuery,
  useUnreadNotificationCountQuery,
  useUpdateBookingMutation,
} from '@/hooks/queries';
import { buildTodayAgendaItems, reconcileEffectiveAssets, type AgendaItem } from '@/lib/domain';
import { calculateSafeGrowth, getCurrencySymbol } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { Booking } from '@/types';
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
  const { data: assets = [], isLoading: isLoadingAssets } = useAssetsQuery();
  const { data: bookings = [], isLoading: isLoadingBookings } = useBookingsQuery();
  const updateBookingMutation = useUpdateBookingMutation();

  const [showQRScanner, setShowQRScanner] = useState(false);
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>('week');
  const [viewingBooking, setViewingBooking] = useState<Booking | null>(null);
  const [completedAgendaItems, setCompletedAgendaItems] = useState<Set<string>>(new Set());

  const revenueData = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    const weekAgo = today - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()).getTime();
    const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()).getTime();

    const yesterday = today - 24 * 60 * 60 * 1000;
    const twoWeeksAgo = weekAgo - 7 * 24 * 60 * 60 * 1000;
    const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, now.getDate()).getTime();
    const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate()).getTime();

    const totals = {
      today: { curr: 0, prev: 0 },
      week: { curr: 0, prev: 0 },
      month: { curr: 0, prev: 0 },
      year: { curr: 0, prev: 0 },
    };

    for (const b of bookings) {
      const createdTime = new Date(b.createdAt || b.rawStartDate || b.startDate).getTime();
      if (isNaN(createdTime)) continue;

      let realizedRevenue = 0;
      if (['Completed', 'Active', 'Out for Delivery'].includes(b.status)) {
        realizedRevenue = b.total;
      } else if (b.status !== 'Cancelled' && b.status !== 'Draft') {
        realizedRevenue = b.advancePaid || 0;
      }

      if (createdTime >= today) totals.today.curr += realizedRevenue;
      else if (createdTime >= yesterday) totals.today.prev += realizedRevenue;

      if (createdTime >= weekAgo) totals.week.curr += realizedRevenue;
      else if (createdTime >= twoWeeksAgo) totals.week.prev += realizedRevenue;

      if (createdTime >= monthAgo) totals.month.curr += realizedRevenue;
      else if (createdTime >= twoMonthsAgo) totals.month.prev += realizedRevenue;

      if (createdTime >= yearAgo) totals.year.curr += realizedRevenue;
      else if (createdTime >= twoYearsAgo) totals.year.prev += realizedRevenue;
    }

    const currencyCode = user?.currency || 'INR';
    const locale = currencyCode === 'INR' ? 'en-IN' : 'en-US';
    const formatMoney = (val: number) =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currencyCode,
        maximumFractionDigits: 0,
      }).format(val);

    return {
      today: {
        amount: formatMoney(totals.today.curr),
        ...calculateSafeGrowth(totals.today.curr, totals.today.prev),
      },
      week: {
        amount: formatMoney(totals.week.curr),
        ...calculateSafeGrowth(totals.week.curr, totals.week.prev),
      },
      month: {
        amount: formatMoney(totals.month.curr),
        ...calculateSafeGrowth(totals.month.curr, totals.month.prev),
      },
      year: {
        amount: formatMoney(totals.year.curr),
        ...calculateSafeGrowth(totals.year.curr, totals.year.prev),
      },
    };
  }, [bookings, user?.currency]);

  const dynamicAgendaItems = useMemo(
    () => buildTodayAgendaItems(bookings, completedAgendaItems),
    [bookings, completedAgendaItems],
  );

  const effectiveAssets = useMemo(
    () => reconcileEffectiveAssets(assets, bookings),
    [assets, bookings],
  );

  const totalAssets = effectiveAssets.length || 1;
  const availableCount = effectiveAssets.filter((a) => a.status === 'Available').length;
  const rentedCount = effectiveAssets.filter((a) => a.status === 'Rented').length;
  const maintenanceCount = effectiveAssets.filter((a) => a.status === 'Maintenance').length;

  const availablePct =
    effectiveAssets.length > 0 ? Math.round((availableCount / totalAssets) * 100) : 0;
  const rentedPct = effectiveAssets.length > 0 ? Math.round((rentedCount / totalAssets) * 100) : 0;
  const maintenancePct =
    effectiveAssets.length > 0 ? Math.round((maintenanceCount / totalAssets) * 100) : 0;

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
    const nextStatus =
      item.actionType === 'start'
        ? item.deliveryType === 'Delivery'
          ? 'Out for Delivery'
          : 'Active'
        : 'Completed';

    setCompletedAgendaItems((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });

    updateBookingMutation.mutate(
      { id: item.bookingId, updates: { status: nextStatus } },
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

  const handleViewDetails = (item: AgendaItem) => {
    const matchedBooking = bookings.find((b) => b.id === item.bookingId);
    if (matchedBooking) {
      setViewingBooking(matchedBooking);
    }
  };

  if (isLoadingAssets || isLoadingBookings) {
    return (
      <div className="space-y-6">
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

  if (assets.length === 0 && bookings.length === 0) {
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
        />
        <UtilizationCard
          rentedPct={rentedPct}
          rentedCount={rentedCount}
          totalAssetsCount={assets.length}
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
      />

      <QRScannerModal
        isOpen={showQRScanner}
        onClose={() => setShowQRScanner(false)}
        assets={assets}
      />

      <BookingDetailsModal
        booking={viewingBooking}
        currencySymbol={currencySymbol}
        onClose={() => setViewingBooking(null)}
      />
    </div>
  );
}
