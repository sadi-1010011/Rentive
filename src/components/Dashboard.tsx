/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader, Modal, StatusBadge, Button } from '@/components/ui';
import { SPRING_SNAPPY, EASE_OUT_EXPO } from '@/lib/motion';
import {
  calculateSafeGrowth,
  getCurrencySymbol,
  isBookingCurrentlyActive,
  toLocalDateKey,
} from '@/lib/utils';
import {
  TrendingUp,
  Plus,
  QrCode,
  UserPlus,
  Bell,
  Search,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  FileSearch,
  CalendarDays,
  Store,
  Truck,
  Shield,
} from 'lucide-react';
import type { Asset, Booking } from '@/types';
import type {
  ApiAsset,
  ApiBooking,
  ApiBookingAsset,
  ApiNotification,
  UpdateBookingPayload,
} from '@/types/api';

interface DashboardBooking extends Booking {
  rawStartDate: string;
  rawEndDate: string;
  createdAt: string;
}

interface DashboardAgendaItem {
  id: string;
  bookingId: string;
  actionType: 'start' | 'end';
  deliveryType: 'Delivery' | 'Pickup';
  time: string;
  date: string;
  type: string;
  assetName: string;
  renter: string;
  status: string;
  statusColor: string;
  actionText: string;
  actionCompletedText: string;
  isCompleted: boolean;
}

type RevenuePeriod = 'today' | 'week' | 'month' | 'year';

const periodLabels: Record<RevenuePeriod, string> = {
  today: 'Today',
  week: 'Week',
  month: 'Month',
  year: 'Year',
};

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);
  const queryClient = useQueryClient();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unreadCount'],
    queryFn: async () => {
      const { data } = await api.get<ApiNotification[]>('/notifications');
      return Array.isArray(data) ? data.filter((n: ApiNotification) => !n.is_read).length : 0;
    },
  });

  const { data: assets = [] } = useQuery<Asset[]>({
    queryKey: ['assets'],
    queryFn: async () => {
      const { data } = await api.get<ApiAsset[]>('/assets');
      return data.map((a: ApiAsset) => ({
        id: a.id,
        name: a.name,
        category: a.categories?.name || 'Uncategorized',
        categoryId: a.category_id,
        sku: a.sku,
        image: a.image_url,
        rate: a.daily_rate,
        replacementValue: a.replacement_value,
        healthScore: a.health_score,
        status: a.status,
        utilization: 0,
      }));
    },
  });

  const { data: bookings = [] } = useQuery<ApiBooking[], Error, DashboardBooking[]>({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await api.get<ApiBooking[]>('/bookings');
      return data || [];
    },
    select: (data) =>
      data.map((b: ApiBooking) => ({
        id: b.id,
        customerName: b.customers?.name || 'Unknown',
        customerEmail: b.customers?.email || '',
        customerAvatar: b.customers?.avatar_url || '',
        customerTier: b.customers?.tier || 'Standard',
        assetName: b.booking_assets?.[0]?.assets?.name || 'Multiple Items',
        startDate: new Date(b.start_date).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        endDate: new Date(b.end_date).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        rawStartDate: b.start_date,
        rawEndDate: b.end_date,
        createdAt: b.created_at || b.start_date,
        status: b.status,
        details: b.notes || '',
        total: b.total_amount || 0,
        subtotal: b.subtotal,
        discount: b.discount || 0,
        advancePaid: b.advance_paid || 0,
        securityDeposit: b.security_deposit || 0,
        deliveryType: b.delivery_type || 'Pickup',
        insuranceType: b.insurance_type || 'None',
        rentedAssets:
          b.booking_assets?.map((ba: ApiBookingAsset) => ({
            id: ba.assets?.id,
            name: ba.assets?.name || 'Asset',
            rate: ba.assets?.daily_rate || 0,
          })) || [],
      })),
  });

  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: UpdateBookingPayload }) => {
      return api.put(`/bookings/${id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const [showQRScanner, setShowQRScanner] = useState(false);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>('week');
  const [viewingBooking, setViewingBooking] = useState<DashboardBooking | null>(null);
  const [completedAgendaItems, setCompletedAgendaItems] = useState<Set<string>>(new Set());

  // Dynamic Revenue Data Calculation
  const revenueData = React.useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    // Current periods
    const weekAgo = today - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()).getTime();
    const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()).getTime();

    // Previous periods
    const yesterday = today - 24 * 60 * 60 * 1000;
    const twoWeeksAgo = weekAgo - 7 * 24 * 60 * 60 * 1000;
    const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, now.getDate()).getTime();
    const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate()).getTime();

    const data = {
      today: { curr: 0, prev: 0 },
      week: { curr: 0, prev: 0 },
      month: { curr: 0, prev: 0 },
      year: { curr: 0, prev: 0 },
    };

    bookings.forEach((b) => {
      const createdTime = new Date(b.createdAt).getTime();

      let realizedRevenue = 0;
      if (['Completed', 'Active', 'Out for Delivery'].includes(b.status)) {
        realizedRevenue = b.total;
      } else if (b.status !== 'Cancelled' && b.status !== 'Draft') {
        realizedRevenue = b.advancePaid || 0;
      }

      if (createdTime >= today) data.today.curr += realizedRevenue;
      else if (createdTime >= yesterday) data.today.prev += realizedRevenue;

      if (createdTime >= weekAgo) data.week.curr += realizedRevenue;
      else if (createdTime >= twoWeeksAgo) data.week.prev += realizedRevenue;

      if (createdTime >= monthAgo) data.month.curr += realizedRevenue;
      else if (createdTime >= twoMonthsAgo) data.month.prev += realizedRevenue;

      if (createdTime >= yearAgo) data.year.curr += realizedRevenue;
      else if (createdTime >= twoYearsAgo) data.year.prev += realizedRevenue;
    });

    const currencyCode = user?.currency || 'INR';
    const formatMoney = (val: number) =>
      new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currencyCode,
        maximumFractionDigits: 0,
      }).format(val);

    const calculateGrowth = (curr: number, prev: number) => calculateSafeGrowth(curr, prev);

    return {
      today: {
        amount: formatMoney(data.today.curr),
        ...calculateGrowth(data.today.curr, data.today.prev),
      },
      week: {
        amount: formatMoney(data.week.curr),
        ...calculateGrowth(data.week.curr, data.week.prev),
      },
      month: {
        amount: formatMoney(data.month.curr),
        ...calculateGrowth(data.month.curr, data.month.prev),
      },
      year: {
        amount: formatMoney(data.year.curr),
        ...calculateGrowth(data.year.curr, data.year.prev),
      },
    } as Record<RevenuePeriod, { amount: string; growth: string; positive: boolean }>;
  }, [bookings, user?.currency]);

  // Dynamic Agenda Generation
  const dynamicAgendaItems = React.useMemo(() => {
    const todayStr = toLocalDateKey();
    const items: DashboardAgendaItem[] = [];

    bookings.forEach((b) => {
      const startStr = b.rawStartDate ? toLocalDateKey(b.rawStartDate) : '';
      const endStr = b.rawEndDate ? toLocalDateKey(b.rawEndDate) : '';

      if (startStr === todayStr) {
        items.push({
          id: `start-${b.id}`,
          bookingId: b.id,
          actionType: 'start',
          deliveryType: b.deliveryType,
          time: '10:00 AM',
          date: todayStr,
          type: b.deliveryType === 'Delivery' ? 'DELIVERY' : 'SELF PICKUP',
          assetName: b.assetName,
          renter: b.customerName,
          status: 'Ready',
          statusColor: 'bg-green-100 text-green-800',
          actionText: 'Complete Handover',
          actionCompletedText: 'Handover Completed',
          isCompleted:
            completedAgendaItems.has(`start-${b.id}`) ||
            ['Active', 'Out for Delivery', 'Completed', 'Cancelled'].includes(b.status),
        });
      }

      if (endStr === todayStr && startStr !== todayStr) {
        items.push({
          id: `end-${b.id}`,
          bookingId: b.id,
          actionType: 'end',
          deliveryType: b.deliveryType,
          time: '04:00 PM',
          date: todayStr,
          type: 'RETURN',
          assetName: b.assetName,
          renter: b.customerName,
          status: 'In Transit',
          statusColor: 'bg-purple-100 text-purple-800',
          actionText: 'Inspect Return',
          actionCompletedText: 'Return Inspected',
          isCompleted:
            completedAgendaItems.has(`end-${b.id}`) ||
            ['Completed', 'Cancelled'].includes(b.status),
        });
      }
    });

    return items;
  }, [bookings, completedAgendaItems]);

  const handleAgendaAction = (
    itemId: string,
    bookingId: string,
    actionType: 'start' | 'end',
    deliveryType: string,
  ) => {
    // If it's starting today, we issue the item (change status to 'Active' or 'Out for Delivery')
    if (actionType === 'start') {
      const nextStatus = deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';
      updateBookingMutation.mutate({ id: bookingId, updates: { status: nextStatus } });
    } else {
      // Return inspected -> Completed
      updateBookingMutation.mutate({ id: bookingId, updates: { status: 'Completed' } });
    }

    setCompletedAgendaItems((prev) => {
      const next = new Set(prev);
      if (!next.has(itemId)) next.add(itemId);
      return next;
    });
  };

  const handleViewDetails = (item: DashboardAgendaItem) => {
    const matchedBooking = bookings.find(
      (b: DashboardBooking) => `start-${b.id}` === item.id || `end-${b.id}` === item.id,
    );
    if (matchedBooking) {
      setViewingBooking(matchedBooking);
    }
  };

  const handleQRScanSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const sku = data.get('sku') as string;

    // Check if asset exists
    const match = assets.find(
      (a: Asset) =>
        a.sku.toLowerCase() === sku.toLowerCase() || a.id.toLowerCase() === sku.toLowerCase(),
    );
    if (match) {
      setScannedResult(`Found Asset: ${match.name} (${match.id})`);
      setTimeout(() => {
        setShowQRScanner(false);
        setScannedResult(null);
        navigate(`/inventory/asset/${match.id}`);
      }, 1500);
    } else {
      setScannedResult('No asset found with that SKU or Serial Number.');
    }
  };

  // Reconcile asset availability against currently active bookings
  const effectiveAssets = React.useMemo(() => {
    const activeRentedAssetIds = new Set<string>();
    bookings.forEach((b) => {
      if (!isBookingCurrentlyActive(b.status, b.rawStartDate)) return;
      if (b.assetId) activeRentedAssetIds.add(b.assetId);
      b.rentedAssets?.forEach((ra) => {
        if (ra.id) activeRentedAssetIds.add(ra.id);
      });
    });

    return assets.map((a) => {
      if (a.status === 'Maintenance') return a;
      if (activeRentedAssetIds.has(a.id)) return { ...a, status: 'Rented' as const };
      return a;
    });
  }, [assets, bookings]);

  // Calculate stats for Inventory Health
  const totalAssets = effectiveAssets.length || 1;
  const rawAvailable = effectiveAssets.filter((a: Asset) => a.status === 'Available').length;
  const rawRented = effectiveAssets.filter((a: Asset) => a.status === 'Rented').length;
  const rawMaintenance = effectiveAssets.filter((a: Asset) => a.status === 'Maintenance').length;

  // Real calculations
  const availableCount = rawAvailable;
  const rentedCount = rawRented;
  const maintenanceCount = rawMaintenance;

  const availablePct = effectiveAssets.length > 0 ? Math.round((availableCount / totalAssets) * 100) : 0;
  const rentedPct = effectiveAssets.length > 0 ? Math.round((rentedCount / totalAssets) * 100) : 0;
  const maintenancePct = effectiveAssets.length > 0 ? Math.round((maintenanceCount / totalAssets) * 100) : 0;

  const utilizationTrend = React.useMemo(() => {
    if (rentedCount === 0) {
      return { growth: '0%', positive: true };
    }

    const now = new Date().getTime();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const twoWeeksAgo = weekAgo - 7 * 24 * 60 * 60 * 1000;

    let currWeek = 0;
    let prevWeek = 0;

    bookings.forEach((b) => {
      if (b.status === 'Cancelled' || b.status === 'Draft') return;
      const createdTime = new Date(b.createdAt).getTime();
      if (createdTime >= weekAgo) currWeek++;
      else if (createdTime >= twoWeeksAgo) prevWeek++;
    });

    return calculateSafeGrowth(currWeek, prevWeek);
  }, [bookings, rentedCount]);

  return (
    <>
      {assets.length === 0 && bookings.length === 0 ? (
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
            <button
              onClick={() => navigate('/inventory')}
              className="dark:bg-brand text-brand-contrast dark:hover:bg-brand-hover flex cursor-pointer items-center gap-2 rounded-xl bg-[#111111] px-6 py-3 font-bold shadow-md transition-colors hover:bg-[#222222]"
            >
              <Plus className="h-5 w-5" /> Add First Asset
            </button>
          </div>
        </div>
      ) : (
        <div className="animate-fadeIn space-y-6">
          <PageHeader
            title={`Welcome, ${user?.name || 'User'}`}
            subtitle="Here's what's happening with your assets today."
            hideTitleOnMobile
            className="hidden md:flex"
            actions={
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => navigate('/inventory')}
                  className="bg-surface border-edge hover:bg-surface-muted text-ink flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border shadow-sm transition-all"
                  title="Search Inventory"
                >
                  <Search className="h-4.5 w-4.5" />
                </button>
                <button
                  onClick={() => navigate('/notifications')}
                  className="bg-surface hover:bg-surface-muted border-edge text-brand relative hidden h-10 w-10 cursor-pointer items-center justify-center rounded-xl border shadow-sm transition-all md:flex"
                  title="Notifications"
                >
                  <Bell className="h-4.5 w-4.5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-2 right-2 h-2 w-2 rounded-full border border-white bg-red-600" />
                  )}
                </button>
              </div>
            }
          />

          {/* Metrics Bento Grid */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Revenue Card */}
            <div className="group hover:border-brand-accent/30 relative flex min-h-44 flex-col justify-between overflow-hidden rounded-3xl border border-[#2a2a2a] bg-linear-to-br from-[#111111] to-[#1a1a1a] p-6 text-white shadow-xl transition-all duration-500">
              {/* Subtle background effects */}
              <div className="from-brand-accent/10 group-hover:from-brand-accent/20 pointer-events-none absolute top-0 right-0 h-64 w-64 translate-x-1/3 -translate-y-1/3 transform rounded-full bg-linear-to-bl to-transparent blur-3xl transition-all duration-500" />
              <div className="from-brand-accent/5 group-hover:from-brand-accent/10 pointer-events-none absolute bottom-0 left-0 h-48 w-48 -translate-x-1/3 translate-y-1/3 transform rounded-full bg-linear-to-tr to-transparent blur-2xl transition-all duration-500" />

              <div className="z-10 flex items-start justify-between">
                <div className="relative">
                  <div className="flex gap-1 rounded-full border border-[#2a2a2a] bg-[#111111]/80 p-1 shadow-inner backdrop-blur-md">
                    {(Object.keys(periodLabels) as RevenuePeriod[]).map((key) => {
                      const isActive = revenuePeriod === key;
                      return (
                        <button
                          key={key}
                          onClick={() => setRevenuePeriod(key)}
                          className={`relative cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-bold tracking-wider transition-colors ${
                            isActive ? 'text-[#111111]' : 'text-gray-400 hover:text-gray-200'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="dashboardRevenuePeriod"
                              transition={SPRING_SNAPPY}
                              className="from-brand-accent absolute inset-0 rounded-full bg-linear-to-r to-[#b3932e] shadow-md"
                            />
                          )}
                          <span className="relative z-10">{periodLabels[key]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="z-10 mt-6 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium tracking-wide text-gray-400">Total Revenue</p>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <motion.p
                    key={revenuePeriod}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                    className="bg-linear-to-r from-white to-gray-300 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent tabular-nums drop-shadow-sm md:text-5xl"
                  >
                    {revenueData[revenuePeriod].amount}
                  </motion.p>
                  <div
                    className={`${revenueData[revenuePeriod].positive ? 'border border-[#00e676]/20 bg-[#004d25]/80 text-[#00e676]' : 'border border-[#ff5252]/20 bg-[#4d0000]/80 text-[#ff5252]'} flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-sm transition-all duration-300`}
                  >
                    <TrendingUp
                      className={`h-3.5 w-3.5 ${!revenueData[revenuePeriod].positive && 'rotate-180'}`}
                    />
                    {revenueData[revenuePeriod].growth}
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Compact Fleet Utilization Card */}
            <div className="text-ink flex items-center justify-between gap-4 rounded-2xl border border-[#a8c1ff]/50 bg-linear-to-br from-[#e8eeff] to-[#d6e2ff] p-4 shadow-sm md:hidden dark:border-[#2d4375] dark:from-[#162038] dark:to-[#11192d] dark:text-[#e8eeff]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[#1a43e5] shadow-xs dark:bg-[#1e2d4f] dark:text-[#7da2ff]">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold tracking-widest text-[#1a43e5]/80 uppercase dark:text-[#9cb8ff]">
                    Fleet Utilization
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-[#1a43e5] tabular-nums dark:text-[#7da2ff]">
                      {rentedPct}%
                    </span>
                    <span className="text-xs font-semibold text-[#1a43e5]/80 dark:text-[#9cb8ff]">
                      {utilizationTrend.growth}
                    </span>
                  </div>
                </div>
              </div>
              <div className="w-24">
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/60 dark:bg-white/10">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${rentedPct}%` }}
                    transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
                    className="h-full rounded-full bg-[#1a43e5] dark:bg-[#7da2ff]"
                  />
                </div>
                <p className="mt-1 text-right text-[10px] font-semibold text-[#1a43e5]/80 dark:text-[#9cb8ff]">
                  {rentedCount}/{assets.length} rented
                </p>
              </div>
            </div>

            {/* Utilization Card */}
            <div className="text-ink group relative hidden h-full cursor-default flex-col justify-between overflow-hidden rounded-3xl border border-[#a8c1ff]/50 bg-linear-to-br from-[#e8eeff] to-[#c2d3ff] p-6 shadow-sm transition-all duration-500 hover:-translate-y-1 hover:shadow-md md:flex dark:border-[#2d4375] dark:from-[#162038] dark:to-[#11192d] dark:text-[#e8eeff]">
              {/* Decorative background glow */}
              <div className="absolute -top-8 -right-8 h-40 w-40 rounded-full bg-white/50 blur-3xl transition-transform duration-700 ease-in-out group-hover:scale-150 dark:bg-[#7da2ff]/10"></div>

              <div className="relative z-10 flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/60 bg-white/80 text-[#1a43e5] shadow-xs backdrop-blur-sm transition-transform duration-300 group-hover:scale-110 dark:border-[#2d4375] dark:bg-[#1e2d4f] dark:text-[#7da2ff]">
                  <TrendingUp className="h-6 w-6 transition-transform duration-300 group-hover:-translate-y-0.5" />
                </div>
                <div className="flex items-center gap-1.5 rounded-full border border-white/50 bg-white/60 px-3 py-1.5 text-xs font-bold text-[#1a43e5] shadow-xs backdrop-blur-md dark:border-[#2d4375] dark:bg-[#1e2d4f]/80 dark:text-[#7da2ff]">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1a43e5] opacity-75 dark:bg-[#7da2ff]"></span>
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1a43e5] dark:bg-[#7da2ff]"></span>
                  </span>
                  Optimal
                </div>
              </div>
              <div className="relative z-10 mt-6 flex flex-col gap-3">
                <div>
                  <p className="mb-1 text-xs font-bold tracking-widest text-[#1a43e5]/80 uppercase dark:text-[#9cb8ff]">
                    Fleet Utilization
                  </p>
                  <div className="flex items-baseline gap-2">
                    <p className="text-4xl font-extrabold tracking-tight text-[#1a43e5] md:text-5xl dark:text-[#7da2ff]">
                      {rentedPct}%
                    </p>
                    <span className="flex items-center text-sm font-semibold text-[#1a43e5]/70 dark:text-[#9cb8ff]">
                      <TrendingUp
                        className={`mr-0.5 h-3 w-3 ${!utilizationTrend.positive && 'rotate-180'}`}
                      />{' '}
                      {utilizationTrend.growth}
                    </span>
                  </div>
                </div>
                {/* Progress bar */}
                <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/60 bg-white/50 dark:border-white/10 dark:bg-white/10">
                  <div
                    className="relative h-full overflow-hidden rounded-full bg-[#1a43e5] shadow-sm transition-colors duration-500 group-hover:bg-[#1536b8] dark:bg-[#7da2ff]"
                    style={{ width: `${rentedPct}%` }}
                  >
                    <div className="absolute inset-0 h-full w-full -translate-x-full bg-linear-to-r from-transparent via-white/40 to-transparent transition-transform duration-1000 ease-in-out group-hover:translate-x-full"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4 md:gap-4">
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => navigate('/bookings?openWizard=true')}
                className="bg-surface group border-edge flex min-h-28 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border p-5 shadow-sm transition-shadow hover:shadow-md md:p-6"
              >
                <div className="bg-brand-tint text-brand group-hover:bg-brand flex h-12 w-12 items-center justify-center rounded-full transition-colors group-hover:text-white dark:group-hover:text-[#111111]">
                  <Plus className="h-6 w-6" />
                </div>
                <span className="text-ink text-center text-sm font-bold">Add Booking</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowQRScanner(true)}
                className="bg-surface group border-edge flex min-h-28 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border p-5 shadow-sm transition-shadow hover:shadow-md md:p-6"
              >
                <div className="bg-brand-tint text-brand group-hover:bg-brand flex h-12 w-12 items-center justify-center rounded-full transition-colors group-hover:text-white dark:group-hover:text-[#111111]">
                  <QrCode className="h-6 w-6" />
                </div>
                <span className="text-ink text-center text-sm font-bold">Scan QR</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => navigate('/bookings?openCustomerForm=true')}
                className="bg-surface group border-edge flex min-h-28 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border p-5 shadow-sm transition-shadow hover:shadow-md md:p-6"
              >
                <div className="bg-brand-tint text-brand group-hover:bg-brand flex h-12 w-12 items-center justify-center rounded-full transition-colors group-hover:text-white dark:group-hover:text-[#111111]">
                  <UserPlus className="h-6 w-6" />
                </div>
                <span className="text-ink text-center text-sm font-bold">Register Client</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => navigate('/inventory?statusFilter=Available&checkAvailability=true')}
                className="bg-surface group border-edge flex min-h-28 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border p-5 shadow-sm transition-shadow hover:shadow-md md:p-6"
              >
                <div className="bg-brand-tint text-brand group-hover:bg-brand flex h-12 w-12 items-center justify-center rounded-full transition-colors group-hover:text-white dark:group-hover:text-[#111111]">
                  <FileSearch className="h-6 w-6" />
                </div>
                <span className="text-ink text-center text-sm font-bold">Check Availability</span>
              </motion.button>
            </div>
          </div>

          {/* Today's Agenda */}
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-ink-secondary dark:text-ink-muted text-xs font-bold tracking-widest uppercase">
                Today's Agenda
              </h3>
              <button
                onClick={() => navigate('/calendar')}
                className="text-brand hover:text-brand-accent flex cursor-pointer items-center gap-1 text-xs font-bold transition-colors"
              >
                View Calendar <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="bg-surface border-edge divide-edge divide-y rounded-2xl border shadow-sm">
              {dynamicAgendaItems.map((item) => (
                <div
                  key={item.id}
                  className={`dark:hover:bg-surface-muted flex flex-col justify-between gap-4 p-4 transition-all hover:bg-[#fcfbf9] md:flex-row md:items-center ${item.isCompleted ? 'bg-surface-alt opacity-60' : ''}`}
                >
                  <div className="flex w-full items-start gap-4">
                    {/* Time and Status Indicator */}
                    <div className="flex min-w-18.75 shrink-0 flex-col items-center pt-0.5">
                      <span className="text-ink text-sm font-extrabold">
                        {item.time.split(' ')[0]}
                      </span>
                      <span className="text-ink-muted text-[10px] font-bold">
                        {item.time.split(' ')[1]}
                      </span>
                      <span
                        className={`mt-1.5 rounded-sm px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase ${item.isCompleted ? 'bg-gray-100 text-gray-500 dark:bg-stone-800 dark:text-stone-400' : item.statusColor}`}
                      >
                        {item.isCompleted ? 'Done' : item.status}
                      </span>
                    </div>

                    {/* Info and Actions Container */}
                    <div className="flex w-full flex-col justify-between gap-3 md:flex-row md:items-center md:gap-4">
                      {/* Info */}
                      <div>
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <h4 className="text-ink text-sm font-bold">{item.assetName}</h4>
                          <span className="text-brand bg-brand-tint border-edge-strong/30 dark:border-brand-accent/30 hidden rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-widest whitespace-nowrap uppercase md:block">
                            {item.type}
                          </span>
                        </div>
                        <p className="text-ink-secondary text-xs font-medium">
                          Renter: <span className="text-ink font-semibold">{item.renter}</span>
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="mt-1 flex w-full items-center gap-2 md:mt-0 md:w-auto">
                        <button
                          onClick={() => handleViewDetails(item)}
                          className="border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle hover:border-edge-strong text-ink group shrink-0 cursor-pointer rounded-lg border p-2 transition-all"
                          title="View Details"
                        >
                          <ExternalLink className="text-ink-muted group-hover:text-ink h-4 w-4" />
                        </button>
                        <button
                          disabled={item.isCompleted || updateBookingMutation.isPending}
                          onClick={() =>
                            handleAgendaAction(
                              item.id,
                              item.bookingId,
                              item.actionType,
                              item.deliveryType,
                            )
                          }
                          className={`flex flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all md:flex-none ${
                            item.isCompleted
                              ? 'bg-surface-subtle text-ink-subtle cursor-default'
                              : item.id === 'agenda-3'
                                ? 'cursor-pointer bg-[#e65100] text-white shadow-sm hover:bg-[#bf360c]'
                                : 'dark:bg-brand dark:hover:bg-brand-hover text-brand-contrast cursor-pointer bg-[#111111] shadow-sm hover:bg-[#222222]'
                          }`}
                        >
                          {item.isCompleted ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                          {item.isCompleted ? item.actionCompletedText : item.actionText}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {dynamicAgendaItems.length === 0 && (
                <div className="text-ink-muted p-8 text-center text-sm italic">
                  No items on the agenda for today.
                </div>
              )}
            </div>
          </div>

          {/* Inventory Health */}
          <div className="bg-surface border-edge relative flex h-full flex-col overflow-hidden rounded-2xl border p-6 shadow-sm">
            <div className="flex-1">
              <h4 className="text-ink mb-1 text-lg font-bold">Inventory Status</h4>
              <p className="text-ink-secondary dark:text-ink-muted mb-6 text-sm">
                Real-time status of your assets.
              </p>

              <div className="mb-6 space-y-4">
                {/* Available */}
                <div>
                  <div className="mb-1.5 flex justify-between text-xs font-semibold">
                    <span className="text-ink-secondary">Available</span>
                    <span className="text-ink">{availablePct}%</span>
                  </div>
                  <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full bg-[#00e676] transition-all duration-500"
                      style={{ width: `${availablePct}%` }}
                    ></div>
                  </div>
                </div>

                {/* Rented Out */}
                <div>
                  <div className="mb-1.5 flex justify-between text-xs font-semibold">
                    <span className="text-ink-secondary">Rented Out</span>
                    <span className="text-ink">{rentedPct}%</span>
                  </div>
                  <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full bg-[#2979ff] transition-all duration-500"
                      style={{ width: `${rentedPct}%` }}
                    ></div>
                  </div>
                </div>

                {/* Maintenance */}
                <div>
                  <div className="mb-1.5 flex justify-between text-xs font-semibold">
                    <span className="text-ink-secondary">Maintenance</span>
                    <span className="text-ink">{maintenancePct}%</span>
                  </div>
                  <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full bg-[#ff1744] transition-all duration-500"
                      style={{ width: `${maintenancePct}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => navigate('/inventory')}
              className="dark:bg-brand dark:hover:bg-brand-hover text-brand-contrast mt-auto min-h-12 w-full cursor-pointer rounded-xl bg-[#111111] py-3.5 text-sm font-bold transition-colors hover:bg-[#222222]"
            >
              Manage Inventory
            </button>
          </div>

          {/* Interactive QR Scanner Modal */}
          <Modal
            isOpen={showQRScanner}
            onClose={() => {
              setShowQRScanner(false);
              setScannedResult(null);
            }}
            title="QR Code Scanner Simulator"
            size="md"
          >
            <div className="space-y-6">
              <div className="border-edge-strong bg-surface-field relative flex min-h-40 flex-col items-center justify-center overflow-hidden rounded-xl border-4 border-dashed p-8 text-center">
                <QrCode className="text-brand/60 dark:text-brand-accent/70 mb-2 h-16 w-16 animate-pulse" />
                <p className="text-ink-muted text-xs font-medium">
                  Position asset code inside framework
                </p>
                <div className="border-brand absolute top-0 left-0 h-4 w-4 border-t-4 border-l-4" />
                <div className="border-brand absolute top-0 right-0 h-4 w-4 border-t-4 border-r-4" />
                <div className="border-brand absolute bottom-0 left-0 h-4 w-4 border-b-4 border-l-4" />
                <div className="border-brand absolute right-0 bottom-0 h-4 w-4 border-r-4 border-b-4" />
              </div>

              <form onSubmit={handleQRScanSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-ink-muted block text-[11px] font-bold tracking-wider uppercase">
                    Simulate scan by entering Asset SKU / ID:
                  </label>
                  <input
                    name="sku"
                    required
                    placeholder="e.g. CAM-7829 or CAM-A74-001"
                    className="bg-surface-field text-ink border-edge focus:ring-brand-accent/30 focus:border-brand-accent w-full rounded-xl border px-4 py-2.5 text-sm transition-all outline-none focus:ring-2"
                  />
                </div>
                {scannedResult && (
                  <div
                    className={`flex items-center gap-2 rounded-xl p-3 text-xs font-semibold ${
                      scannedResult.startsWith('Found')
                        ? 'bg-green-50 text-green-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {scannedResult.startsWith('Found') ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    {scannedResult}
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setShowQRScanner(false);
                      setScannedResult(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    Simulate Scan
                  </Button>
                </div>
              </form>
            </div>
          </Modal>

          {/* Booking Details Modal */}
          <Modal
            isOpen={Boolean(viewingBooking)}
            onClose={() => setViewingBooking(null)}
            title="Booking Details"
            subtitle={viewingBooking?.id}
            size="lg"
            footer={
              <Button variant="secondary" onClick={() => setViewingBooking(null)}>
                Close
              </Button>
            }
          >
            {viewingBooking && (
              <div className="space-y-6">
                {/* Customer Info */}
                <div className="bg-surface-field border-edge flex items-center gap-4 rounded-2xl border p-4">
                  {viewingBooking.customerAvatar ? (
                    <img
                      src={viewingBooking.customerAvatar}
                      alt={viewingBooking.customerName}
                      className="h-12 w-12 rounded-full object-cover shadow-sm"
                    />
                  ) : (
                    <div className="bg-edge-strong flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-white">
                      {viewingBooking.customerName.charAt(0)}
                    </div>
                  )}
                  <div>
                    <h4 className="text-ink font-bold">{viewingBooking.customerName}</h4>
                    <p className="text-ink-subtle text-xs">{viewingBooking.customerEmail}</p>
                  </div>
                  <div className="ml-auto">
                    <StatusBadge status={viewingBooking.status} type="booking" />
                  </div>
                </div>

                {/* Asset & Dates */}
                <div className="space-y-4">
                  <div>
                    <label className="dark:text-ink-muted mb-2 block text-xs font-bold tracking-widest text-gray-400 uppercase">
                      {viewingBooking.rentedAssets && viewingBooking.rentedAssets.length > 1
                        ? 'Assets Reserved'
                        : 'Asset Reserved'}
                    </label>
                    {viewingBooking.rentedAssets && viewingBooking.rentedAssets.length > 0 ? (
                      <div className="space-y-1">
                        {viewingBooking.rentedAssets.map((asset, idx: number) => (
                          <div key={idx} className="flex items-center justify-between text-sm">
                            <span className="text-ink font-semibold">{asset.name}</span>
                            <span className="text-ink-subtle text-xs">
                              {currencySymbol}
                              {asset.rate}/day
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-ink font-semibold">{viewingBooking.assetName}</p>
                    )}
                  </div>

                  <div className="bg-brand-tint border-brand/20 dark:border-brand-accent/30 grid grid-cols-2 gap-4 rounded-xl border p-4">
                    <div>
                      <label className="text-brand mb-1 block text-[10px] font-bold tracking-widest uppercase">
                        Start Date
                      </label>
                      <div className="text-ink flex items-center gap-1.5 text-sm font-bold">
                        <CalendarDays className="text-brand h-4 w-4" /> {viewingBooking.startDate}
                      </div>
                    </div>
                    <div>
                      <label className="text-brand mb-1 block text-[10px] font-bold tracking-widest uppercase">
                        End Date
                      </label>
                      <div className="text-ink flex items-center gap-1.5 text-sm font-bold">
                        <CalendarDays className="text-brand h-4 w-4" /> {viewingBooking.endDate}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Extras */}
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="dark:text-ink-muted mb-1 block text-xs font-bold tracking-widest text-gray-400 uppercase">
                      Fulfillment
                    </label>
                    <p className="text-ink flex items-center gap-2 font-semibold">
                      {viewingBooking.deliveryType === 'Delivery' ? (
                        <Truck className="h-4 w-4" />
                      ) : (
                        <Store className="h-4 w-4" />
                      )}
                      {viewingBooking.deliveryType}
                    </p>
                  </div>
                  <div>
                    <label className="dark:text-ink-muted mb-1 block text-xs font-bold tracking-widest text-gray-400 uppercase">
                      Insurance
                    </label>
                    <p className="text-ink flex items-center gap-2 font-semibold">
                      <Shield className="h-4 w-4" /> {viewingBooking.insuranceType}
                    </p>
                  </div>
                </div>

                {/* Financials */}
                <div className="bg-surface dark:bg-surface-muted border-edge mt-2 rounded-xl border p-5 shadow-sm">
                  <h4 className="text-brand border-edge mb-3 border-b pb-2 text-xs font-bold tracking-widest uppercase">
                    Payment Summary
                  </h4>
                  <div className="space-y-2.5 text-sm">
                    {viewingBooking.subtotal !== undefined && (
                      <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                        <span>Rental Subtotal</span>
                        <span>
                          {currencySymbol}
                          {viewingBooking.subtotal.toFixed(2)}
                        </span>
                      </div>
                    )}
                    {viewingBooking.deliveryType === 'Delivery' && (
                      <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                        <span>Delivery Fee</span>
                        <span>{currencySymbol}50.00</span>
                      </div>
                    )}
                    {viewingBooking.insuranceType !== 'None' && (
                      <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                        <span>Insurance ({viewingBooking.insuranceType})</span>
                        <span>
                          {currencySymbol}
                          {(() => {
                            const s = new Date(
                              viewingBooking.rawStartDate || viewingBooking.startDate,
                            ).getTime();
                            const e = new Date(
                              viewingBooking.rawEndDate || viewingBooking.endDate,
                            ).getTime();
                            const days =
                              !isNaN(s) && !isNaN(e)
                                ? Math.max(1, Math.round((e - s) / 86400000) + 1)
                                : 1;
                            const count = viewingBooking.rentedAssets?.length || 1;
                            return (
                              viewingBooking.insuranceType === 'Premium'
                                ? 25 * days * count
                                : 10 * days * count
                            ).toFixed(2);
                          })()}
                        </span>
                      </div>
                    )}
                    {(viewingBooking.discount || 0) > 0 && (
                      <div className="flex items-center justify-between font-semibold text-[#25D366]">
                        <span>Discount Applied</span>
                        <span>
                          -{currencySymbol}
                          {viewingBooking.discount?.toFixed(2)}
                        </span>
                      </div>
                    )}

                    <div className="text-ink border-edge-strong flex items-center justify-between border-t border-dashed pt-2 font-bold">
                      <span>Total Rent</span>
                      <span className="text-brand text-lg">
                        {currencySymbol}
                        {viewingBooking.total.toFixed(2)}
                      </span>
                    </div>

                    {(viewingBooking.advancePaid !== undefined ||
                      viewingBooking.securityDeposit !== undefined) && (
                      <div className="border-edge mt-2 space-y-2 border-t pt-2">
                        {(viewingBooking.advancePaid || 0) > 0 && (
                          <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                            <span>Advance Paid Upfront</span>
                            <span>
                              -{currencySymbol}
                              {viewingBooking.advancePaid?.toFixed(2)}
                            </span>
                          </div>
                        )}
                        {(viewingBooking.securityDeposit || 0) > 0 && (
                          <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                            <span>Refundable Security Deposit</span>
                            <span>
                              {currencySymbol}
                              {viewingBooking.securityDeposit?.toFixed(2)}
                            </span>
                          </div>
                        )}
                        <div className="border-edge-strong flex items-center justify-between border-t border-dashed pt-2 font-bold text-[#93000a] dark:text-red-400">
                          <span>Balance Rent Pending</span>
                          <span>
                            {currencySymbol}
                            {Math.max(
                              0,
                              viewingBooking.total - (viewingBooking.advancePaid || 0),
                            ).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Modal>
        </div>
      )}
    </>
  );
}
