/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Asset, BookingStatus, MaintenanceLog } from '@/types';
import {
  getErrorMessage,
  type ApiAsset,
  type ApiBooking,
  type ApiBookingAsset,
  type ApiMaintenanceLog,
  type CreateMaintenancePayload,
} from '@/types/api';
import { getCurrencySymbol, isBookingCurrentlyActive, toLocalDateKey } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

interface AssetBookingSummary {
  id: string;
  customerName: string;
  assetName: string;
  assetId?: string;
  assetIds: string[];
  startDate: string;
  endDate: string;
  rawStartDate: string;
  rawEndDate: string;
  createdAt?: string;
  status: BookingStatus;
}
import {
  Wrench,
  CheckCircle,
  Clock,
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { PageHeader, Modal, Button, StatusBadge, SkeletonCard, Tabs } from '@/components/ui';
import { toast } from '@/hooks/useToast';

export default function AssetDetails() {
  const { assetId } = useParams<{ assetId: string }>();
  const navigate = useNavigate();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);

  const { data: asset, isLoading } = useQuery<Asset | null>({
    queryKey: ['asset', assetId],
    queryFn: async () => {
      if (!assetId) return null;
      const { data } = await api.get<ApiAsset>(`/assets/${assetId}`);
      return {
        id: data.id,
        name: data.name,
        category: data.categories?.name || 'Uncategorized',
        categoryId: data.category_id,
        sku: data.sku,
        image: data.image_url,
        rate: data.daily_rate,
        replacementValue: data.replacement_value,
        healthScore: data.health_score,
        status: data.status,
        utilization: 0,
      };
    },
    enabled: !!assetId,
  });

  const queryClient = useQueryClient();

  const { data: bookings = [] } = useQuery<ApiBooking[], Error, AssetBookingSummary[]>({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await api.get<ApiBooking[]>('/bookings');
      return data || [];
    },
    select: (data) =>
      data.map((b: ApiBooking) => ({
        id: b.id,
        customerName: b.customers?.name || 'Unknown',
        assetName: b.booking_assets?.[0]?.assets?.name || 'Multiple Items',
        assetId: b.booking_assets?.[0]?.assets?.id,
        assetIds:
          b.booking_assets
            ?.map((ba: ApiBookingAsset) => ba.assets?.id)
            .filter((id): id is string => Boolean(id)) || [],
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
        createdAt: b.created_at,
        status: b.status,
      })),
  });

  const { data: maintenanceLogs = [] } = useQuery<MaintenanceLog[]>({
    queryKey: ['maintenance_logs', assetId],
    queryFn: async () => {
      if (!assetId) return [];
      const { data } = await api.get<ApiMaintenanceLog[]>(`/maintenance?asset_id=${assetId}`);
      return data.map((log: ApiMaintenanceLog) => ({
        id: log.id,
        title: log.description || 'Maintenance Task',
        date: new Date(log.date).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        status: log.status,
        technician: log.technician || 'Unassigned',
        cost: log.cost || 0,
        description: log.description || '',
      }));
    },
    enabled: !!assetId,
  });

  const createMaintenanceMutation = useMutation({
    mutationFn: (newLog: CreateMaintenancePayload) => api.post('/maintenance', newLog),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance_logs', assetId] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to schedule maintenance.'));
    },
  });

  const completeMaintenanceMutation = useMutation({
    mutationFn: (logId: string) => api.put(`/maintenance/${logId}`, { status: 'Completed' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance_logs', assetId] });
      queryClient.invalidateQueries({ queryKey: ['asset', assetId] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Maintenance marked completed.');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update maintenance log.'));
    },
  });

  const updateAssetStatusMutation = useMutation({
    mutationFn: (status: 'Available' | 'Maintenance') =>
      api.put(`/assets/${assetId}`, { status }),
    onSuccess: (_res, status) => {
      queryClient.invalidateQueries({ queryKey: ['asset', assetId] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success(`Asset marked ${status}.`);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update asset status.'));
    },
  });

  const [activeTab, setActiveTab] = useState<'Overview' | 'Calendar' | 'Maintenance' | 'History'>(
    'Overview',
  );
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showAvailabilityModal, setShowAvailabilityModal] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [selectedDates, setSelectedDates] = useState<number[]>([]);
  const [calendarDate, setCalendarDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const assetImages = asset ? [asset.image] : [];

  if (isLoading) {
    return (
      <div className="animate-fadeIn space-y-6">
        <PageHeader title="Asset Details" backTo="/inventory" />
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Asset not found.</p>
        <button onClick={() => navigate('/inventory')} className="text-brand mt-4 underline">
          Go Back
        </button>
      </div>
    );
  }

  const assetBookings = bookings.filter(
    (b: AssetBookingSummary) =>
      (assetId ? b.assetIds.includes(assetId) || b.assetId === assetId : false) &&
      b.status !== 'Cancelled' &&
      b.status !== 'Draft',
  );

  const hasActiveRental = assetBookings.some((b) =>
    isBookingCurrentlyActive(b.status, b.rawStartDate),
  );
  const effectiveStatus =
    asset.status === 'Maintenance' ? 'Maintenance' : hasActiveRental ? 'Rented' : asset.status;

  const getDateStatus = (day: number) => {
    const checkDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), day);
    const checkKey = toLocalDateKey(checkDate);

    const maintenanceLog = maintenanceLogs.find(
      (log: MaintenanceLog) => toLocalDateKey(log.date) === checkKey && log.status !== 'Completed',
    );
    if (maintenanceLog) return 'Maintenance';

    for (const b of assetBookings) {
      if (b.status === 'Completed') continue;
      const startKey = toLocalDateKey(b.rawStartDate);
      const endKey = toLocalDateKey(b.rawEndDate);
      if (startKey && endKey && checkKey >= startKey && checkKey <= endKey) {
        return 'Rented';
      }
    }

    const todayKey = toLocalDateKey();
    if (checkKey < todayKey) return 'Past';
    return 'Available';
  };

  const handleDateClick = (date: number) => {
    if (getDateStatus(date) !== 'Available') return;

    if (selectedDates.length === 0 || selectedDates.length > 1) {
      setSelectedDates([date]);
    } else {
      const first = selectedDates[0];
      if (date === first) {
        setSelectedDates([]);
      } else {
        const start = Math.min(first, date);
        const end = Math.max(first, date);

        let hasUnavailable = false;
        for (let i = start; i <= end; i++) {
          if (getDateStatus(i) !== 'Available') {
            hasUnavailable = true;
            break;
          }
        }

        if (hasUnavailable) {
          setSelectedDates([date]);
        } else {
          const newRange = Array.from({ length: end - start + 1 }, (_, i) => start + i);
          setSelectedDates(newRange);
        }
      }
    }
  };

  const handleScheduleMaintenance = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!assetId) return;
    const data = new FormData(e.currentTarget);
    const serviceTitle = data.get('title') as string;
    const date = data.get('date') as string;
    const tech = data.get('technician') as string;
    const costRaw = data.get('cost') as string;
    const markMaintenance = data.get('markMaintenance') === 'on';
    const cost = costRaw ? Math.max(0, parseFloat(costRaw) || 0) : 0;

    try {
      await createMaintenanceMutation.mutateAsync({
        asset_id: assetId,
        description: serviceTitle,
        date,
        technician: tech,
        cost,
        status: 'Pending',
      });

      if (markMaintenance && asset.status !== 'Maintenance') {
        await updateAssetStatusMutation.mutateAsync('Maintenance');
      }

      toast.success('Maintenance scheduled');
      setShowScheduleModal(false);
    } catch {
      // Error toast handled by mutation onError
    }
  };

  const upcomingMaintenance = [...maintenanceLogs]
    .filter((l: MaintenanceLog) => new Date(l.date) > new Date())
    .sort(
      (a: MaintenanceLog, b: MaintenanceLog) =>
        new Date(a.date).getTime() - new Date(b.date).getTime(),
    );
  const nextServiceDate =
    upcomingMaintenance.length > 0 ? upcomingMaintenance[0].date : 'No upcoming service';

  // Calculate utilization (simplistic: days booked in current year vs 365)
  const currentYear = new Date().getFullYear();
  const daysInYear = 365;
  const bookedDaysThisYear = assetBookings.reduce((acc: number, b: AssetBookingSummary) => {
    const start = new Date(b.rawStartDate);
    const end = new Date(b.rawEndDate);
    if (start.getFullYear() === currentYear || end.getFullYear() === currentYear) {
      const duration = (end.getTime() - start.getTime()) / (1000 * 3600 * 24) + 1;
      return acc + duration;
    }
    return acc;
  }, 0);
  const calculatedUtilization = Math.min(100, Math.round((bookedDaysThisYear / daysInYear) * 100));

  return (
    <>
      <div className="animate-fadeIn space-y-4 pb-24 md:space-y-6">
        <PageHeader
          title={asset.name}
          subtitle={`${asset.category} · ${asset.sku}`}
          backTo="/inventory"
          actions={<StatusBadge status={effectiveStatus} type="asset" />}
        />
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-8">
          {/* Left column: Hero Image Section */}
          <div className="space-y-3 md:space-y-4">
            <section className="dark:bg-surface-muted border-edge group relative aspect-16/10 w-full overflow-hidden rounded-2xl border bg-gray-100 shadow-sm sm:aspect-4/3 md:aspect-square">
              <div
                className="flex h-full w-full cursor-zoom-in transition-transform duration-500 ease-in-out"
                style={{ transform: `translateX(-${currentImageIndex * 100}%)` }}
                onClick={() => setShowLightbox(true)}
              >
                {assetImages.map((img, idx) => (
                  <div key={idx} className="h-full w-full shrink-0">
                    <img
                      alt={`${asset.name} - view ${idx + 1}`}
                      className="h-full w-full object-cover"
                      src={img}
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ))}
              </div>

              {/* Navigation Arrows */}
              <button
                onClick={() => setCurrentImageIndex((prev) => Math.max(0, prev - 1))}
                className={`absolute top-1/2 left-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 shadow-md backdrop-blur transition-all duration-300 ${currentImageIndex === 0 ? 'pointer-events-none opacity-0' : 'text-[#111111] opacity-0 group-hover:opacity-100 hover:bg-white'}`}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                onClick={() =>
                  setCurrentImageIndex((prev) => Math.min(assetImages.length - 1, prev + 1))
                }
                className={`absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 shadow-md backdrop-blur transition-all duration-300 ${currentImageIndex === assetImages.length - 1 ? 'pointer-events-none opacity-0' : 'text-[#111111] opacity-0 group-hover:opacity-100 hover:bg-white'}`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              {/* Pagination Dots */}
              <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-2">
                {assetImages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentImageIndex(idx)}
                    className={`rounded-full transition-all duration-300 ${
                      currentImageIndex === idx
                        ? 'h-2 w-6 bg-white shadow-sm'
                        : 'h-2 w-2 bg-white/50 hover:bg-white/80'
                    }`}
                    aria-label={`Go to slide ${idx + 1}`}
                  />
                ))}
              </div>
            </section>

            {/* Product Header (Desktop only; mobile PageHeader already displays name, SKU, and status) */}
            <section className="hidden p-1 md:block" data-purpose="product-info">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-ink text-2xl font-bold">{asset.name}</h2>
                  <p className="text-ink-subtle mt-1 text-sm">
                    SKU: <span className="text-ink font-bold">{asset.sku}</span>
                  </p>
                </div>
                <div className="flex">
                  <StatusBadge status={effectiveStatus} type="asset" />
                </div>
              </div>
            </section>

            {/* Stats Cards */}
            <section className="grid grid-cols-3 gap-2.5 md:gap-3" data-purpose="stats-summary">
              <div className="bg-surface border-edge flex flex-col items-center justify-center rounded-xl border p-3 text-center shadow-sm md:p-4">
                <span className="text-brand text-xl font-bold tabular-nums md:text-2xl">
                  {currencySymbol}
                  {asset.rate}
                </span>
                <span className="text-ink-muted mt-1 text-[10px] font-bold tracking-wider uppercase">
                  Daily Rate
                </span>
              </div>
              <div className="bg-surface border-edge flex flex-col items-center justify-center rounded-xl border p-3 text-center shadow-sm md:p-4">
                <span className="text-ink text-xl font-bold tabular-nums md:text-2xl">
                  {calculatedUtilization}%
                </span>
                <span className="text-ink-muted mt-1 text-[10px] font-bold tracking-wider uppercase">
                  Utilization
                </span>
              </div>
              <div className="bg-surface border-edge flex flex-col items-center justify-center rounded-xl border p-3 text-center shadow-sm md:p-4">
                <span className="text-ink text-xl font-bold tabular-nums md:text-2xl">
                  {asset.healthScore}%
                </span>
                <span className="text-ink-muted mt-1 text-[10px] font-bold tracking-wider uppercase">
                  Health Score
                </span>
              </div>
            </section>
          </div>

          {/* Right column: Interactive Tabs & Details */}
          <div className="space-y-4 md:space-y-6">
            {/* Navigation Tabs */}
            <Tabs
              variant="underline"
              layoutId="assetDetailsTabUnderline"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: 'Overview', label: 'Overview' },
                { value: 'Calendar', label: 'Calendar' },
                { value: 'Maintenance', label: 'Maintenance', badge: maintenanceLogs.filter((l) => l.status !== 'Completed').length },
                { value: 'History', label: 'History', badge: assetBookings.length },
              ]}
            />

            {/* Tab Contents */}
            <div className="space-y-4 md:space-y-6">
              {activeTab === 'Maintenance' && (
                <div className="space-y-6">
                  {/* Maintenance Health Status Card */}
                  <section data-purpose="health-summary">
                    <div className="space-y-4 rounded-2xl border border-[#d0ddff] bg-[#e8eeff] p-5 dark:border-[#2d4375] dark:bg-[#162038]">
                      <div className="flex items-start gap-4">
                        <div className="flex items-center justify-center rounded-full bg-white p-3 text-[#1a43e5] shadow-sm dark:bg-[#1e2d4f] dark:text-[#7da2ff]">
                          <Wrench className="h-6 w-6 stroke-[1.5]" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-[#1a43e5] dark:text-[#7da2ff]">
                            Maintenance Health
                          </h3>
                          <p className="dark:text-ink-secondary mt-1 text-gray-800">
                            Next Service Due:{' '}
                            <span className="font-bold text-[#1a43e5] dark:text-[#7da2ff]">
                              {nextServiceDate}
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setShowScheduleModal(true)}
                        className="w-full cursor-pointer rounded-xl bg-[#1a43e5] py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#1231be] active:scale-95"
                      >
                        Schedule Maintenance
                      </button>
                    </div>
                  </section>

                  {/* Maintenance Logs */}
                  <section data-purpose="maintenance-history" className="space-y-4">
                    <h3 className="text-ink text-lg font-bold">Maintenance Logs</h3>
                    {maintenanceLogs.length === 0 ? (
                      <div className="bg-surface border-edge-strong text-ink-muted rounded-2xl border border-dashed p-6 text-center text-xs italic">
                        No maintenance logs recorded for this asset yet.
                      </div>
                    ) : (
                      <div className="border-edge relative ml-4 space-y-6 border-l-2 pl-6">
                        {maintenanceLogs.map((log: MaintenanceLog) => (
                        <div key={log.id} className="group relative">
                          {/* Bullet indicator */}
                          <div className="bg-canvas dark:border-surface absolute top-1 -left-7.75 rounded-full border-2 border-white p-1 text-green-600">
                            {log.status === 'Completed' ? (
                              <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                            ) : (
                              <Clock className="h-5 w-5 animate-pulse text-orange-500 dark:text-orange-400" />
                            )}
                          </div>

                          {/* Log card */}
                          <div className="bg-surface border-edge hover:border-edge-strong space-y-2 rounded-xl border p-4 shadow-sm transition-all">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="text-ink font-semibold">{log.title}</h4>
                                <span
                                  className={`mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                    log.status === 'Completed'
                                      ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300'
                                      : 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                                  }`}
                                >
                                  {log.status}
                                </span>
                              </div>
                              <span className="text-ink-muted font-mono text-[10px] font-bold whitespace-nowrap uppercase">
                                {log.date}
                              </span>
                            </div>
                            <p className="text-ink-subtle text-xs leading-relaxed">
                              {log.description}
                            </p>
                            <p className="text-ink-secondary pt-1 text-xs">
                              Technician:{' '}
                              <strong className="text-ink font-semibold">{log.technician}</strong> •
                              Cost:{' '}
                              <strong className="text-ink font-semibold">
                                {currencySymbol}
                                {Number(log.cost).toFixed(2)}
                              </strong>
                            </p>
                            {log.status !== 'Completed' && (
                              <div className="pt-2">
                                <button
                                  type="button"
                                  onClick={() => completeMaintenanceMutation.mutate(log.id)}
                                  disabled={completeMaintenanceMutation.isPending}
                                  className="bg-success cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1a4a20] disabled:opacity-50"
                                >
                                  Mark Completed
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {activeTab === 'Overview' && (
                <div className="space-y-6">
                  <div className="bg-surface border-edge text-ink-secondary space-y-4 rounded-2xl border p-6 text-sm shadow-sm">
                    <h3 className="text-ink border-edge border-b pb-2 text-base font-semibold">
                      Asset Overview
                    </h3>
                    <p>
                      The {asset.name} represents high-quality standards within the {asset.category}{' '}
                      category. It is highly demanded across high-end production environments,
                      retaining a continuous {asset.healthScore}% optimal metric index score.
                    </p>
                    <div className="grid grid-cols-2 gap-4 pt-2">
                      <div className="bg-surface-muted rounded-lg p-3">
                        <span className="text-ink-subtle block text-xs">Replacement Value</span>
                        <strong className="text-ink text-sm">
                          {currencySymbol}
                          {asset.replacementValue} {user?.currency || 'INR'}
                        </strong>
                      </div>
                      <div className="bg-surface-muted rounded-lg p-3">
                        <span className="text-ink-subtle block text-xs">Primary Category</span>
                        <strong className="text-ink text-sm">{asset.category}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="bg-surface border-edge text-ink-secondary space-y-4 rounded-2xl border p-6 text-sm shadow-sm">
                    <h3 className="text-ink border-edge border-b pb-2 text-base font-semibold">
                      Current Status
                    </h3>
                    <p className="text-ink-subtle text-xs">
                      Real-time tracking status for this specific unit.
                    </p>

                    <div className="space-y-3 pt-2">
                      {effectiveStatus === 'Available' && (
                        <div className="flex flex-col gap-3 rounded-xl border border-[#e2f0e3] bg-[#f8fdf8] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-green-900/50 dark:bg-green-950/40">
                          <div className="flex items-center gap-3.5">
                            <CheckCircle className="text-success h-7 w-7 shrink-0 dark:text-green-400" />
                            <div>
                              <strong className="block text-base text-[#1a4a20] md:text-lg dark:text-green-300">
                                Available
                              </strong>
                              <span className="text-success text-xs dark:text-green-400">
                                Ready for immediate rental booking.
                              </span>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => updateAssetStatusMutation.mutate('Maintenance')}
                            disabled={updateAssetStatusMutation.isPending}
                            className="w-full sm:w-auto"
                          >
                            Set Maintenance
                          </Button>
                        </div>
                      )}
                      {effectiveStatus === 'Rented' && (
                        <div className="flex items-center gap-3.5 rounded-xl border border-[#f3ead3] bg-[#fffbf2] p-4 dark:border-amber-900/50 dark:bg-amber-950/40">
                          <Clock className="text-warning h-7 w-7 shrink-0 dark:text-amber-400" />
                          <div>
                            <strong className="block text-base text-[#5c4007] md:text-lg dark:text-amber-300">
                              Rented
                            </strong>
                            <span className="text-warning text-xs dark:text-amber-400">
                              Currently in use by a customer.
                            </span>
                          </div>
                        </div>
                      )}
                      {effectiveStatus === 'Maintenance' && (
                        <div className="flex flex-col gap-3 rounded-xl border border-[#fbe0e0] bg-[#fff5f5] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-red-900/50 dark:bg-red-950/40">
                          <div className="flex items-center gap-3.5">
                            <Wrench className="h-7 w-7 shrink-0 text-[#912f2f] dark:text-red-400" />
                            <div>
                              <strong className="block text-base text-[#6b1e1e] md:text-lg dark:text-red-300">
                                In Maintenance
                              </strong>
                              <span className="text-xs text-[#912f2f] dark:text-red-400">
                                Unit is undergoing scheduled service or repairs.
                              </span>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => updateAssetStatusMutation.mutate('Available')}
                            disabled={updateAssetStatusMutation.isPending}
                            className="w-full sm:w-auto"
                          >
                            Mark Available
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'Calendar' && (
                <div className="bg-surface border-edge space-y-6 rounded-2xl border p-6 shadow-sm">
                  <div className="border-edge flex items-center justify-between border-b pb-4">
                    <h3 className="text-ink text-lg font-bold">
                      {calendarDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                    </h3>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          setCalendarDate(
                            new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1),
                          )
                        }
                        className="hover:bg-surface-muted text-ink-subtle dark:text-ink-secondary cursor-pointer rounded p-1.5 transition-colors"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() =>
                          setCalendarDate(
                            new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1),
                          )
                        }
                        className="hover:bg-surface-muted text-ink-subtle dark:text-ink-secondary cursor-pointer rounded p-1.5 transition-colors"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  {/* Calendar Legend */}
                  <div className="flex flex-wrap gap-4 text-xs font-medium">
                    <div className="flex items-center gap-1.5">
                      <span className="bg-surface dark:bg-surface-muted border-edge h-3.5 w-3.5 rounded-sm border"></span>{' '}
                      <span className="text-ink-subtle">Available</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3.5 w-3.5 rounded-sm border border-[#f3ead3] bg-[#fffbf2] dark:border-amber-800 dark:bg-amber-950/60"></span>{' '}
                      <span className="text-ink-subtle">Booked</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3.5 w-3.5 rounded-sm border border-[#fbe0e0] bg-[#fff5f5] dark:border-red-800 dark:bg-red-950/60"></span>{' '}
                      <span className="text-ink-subtle">Maintenance</span>
                    </div>
                  </div>

                  {/* Calendar Grid */}
                  <div>
                    <div className="mb-2 grid grid-cols-7 gap-1 text-center">
                      {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                        <div
                          key={day}
                          className="text-ink-muted py-1 text-xs font-semibold uppercase"
                        >
                          {day}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {/* Empty days for start of month */}
                      {Array.from({
                        length: new Date(
                          calendarDate.getFullYear(),
                          calendarDate.getMonth(),
                          1,
                        ).getDay(),
                      }).map((_, i) => (
                        <div key={`empty-${i}`} className="aspect-square"></div>
                      ))}

                      {Array.from(
                        {
                          length: new Date(
                            calendarDate.getFullYear(),
                            calendarDate.getMonth() + 1,
                            0,
                          ).getDate(),
                        },
                        (_, i) => i + 1,
                      ).map((date) => {
                        let statusClass =
                          'bg-surface dark:bg-surface-muted hover:border-edge-strong border border-edge text-ink';
                        let tooltip = 'Available';

                        const status = getDateStatus(date);
                        const isUnavailable = status !== 'Available';

                        if (status === 'Rented') {
                          statusClass =
                            'bg-[#fffbf2] dark:bg-amber-950/50 border-[#f3ead3] dark:border-amber-800 text-warning dark:text-amber-300 font-bold';
                          tooltip = 'Rented';
                        } else if (status === 'Maintenance') {
                          statusClass =
                            'bg-[#fff5f5] dark:bg-red-950/50 border-[#fbe0e0] dark:border-red-800 text-[#912f2f] dark:text-red-300 font-bold';
                          tooltip = 'Maintenance';
                        } else if (status === 'Past') {
                          statusClass =
                            'bg-[#fcfbf9] dark:bg-surface-alt border-edge dark:border-[#22211d] text-[#c5c1b7] dark:text-[#4a473f] pointer-events-none';
                          tooltip = 'Past Date';
                        }

                        const isSelected = selectedDates.includes(date);
                        if (isSelected) {
                          statusClass =
                            'bg-brand border-brand text-brand-contrast font-bold shadow-md transform scale-[1.02] z-10';
                          tooltip = 'Selected for booking';
                        }

                        return (
                          <div
                            key={date}
                            onClick={() => handleDateClick(date)}
                            className={`flex aspect-square items-center justify-center rounded-lg text-sm transition-all ${!isUnavailable ? 'hover:bg-surface-muted dark:hover:bg-surface-subtle cursor-pointer' : ''} ${statusClass}`}
                            title={tooltip}
                          >
                            {date}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-xl border border-[#e2f0e3] bg-[#f8fdf8] p-4 text-sm dark:border-green-900/50 dark:bg-green-950/40">
                    <CheckCircle className="text-success mt-0.5 h-5 w-5 shrink-0 dark:text-green-400" />
                    <p className="text-success leading-relaxed dark:text-green-300">
                      <strong className="font-semibold">Tip:</strong> You can select multiple
                      consecutive available dates to create a booking cycle directly from this view.
                    </p>
                  </div>

                  {selectedDates.length > 0 && (
                    <div className="border-edge animate-slideUp border-t pt-4">
                      <div className="bg-surface-muted border-edge-strong flex items-center justify-between rounded-xl border p-4">
                        <div>
                          <span className="text-ink-subtle block text-xs font-semibold tracking-wider uppercase">
                            Selected Duration
                          </span>
                          <strong className="text-ink">
                            {selectedDates.length} {selectedDates.length === 1 ? 'Day' : 'Days'}
                          </strong>
                        </div>
                        <button
                          onClick={() => {
                            const sorted = [...selectedDates].sort((a, b) => a - b);
                            const startObj = new Date(
                              calendarDate.getFullYear(),
                              calendarDate.getMonth(),
                              sorted[0],
                            );
                            const endObj = new Date(
                              calendarDate.getFullYear(),
                              calendarDate.getMonth(),
                              sorted[sorted.length - 1],
                            );
                            navigate(
                              `/bookings?openWizard=true&prefillAssetId=${asset.id}&startDate=${encodeURIComponent(toLocalDateKey(startObj))}&endDate=${encodeURIComponent(toLocalDateKey(endObj))}`,
                            );
                            setSelectedDates([]);
                          }}
                          className="dark:bg-brand dark:hover:bg-brand-hover text-brand-contrast cursor-pointer rounded-xl bg-[#111111] px-6 py-2.5 text-sm font-bold shadow-sm transition-all hover:bg-black active:scale-95"
                        >
                          Book Selected
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'History' && (
                <div className="bg-surface border-edge space-y-4 rounded-2xl border p-5 text-sm shadow-sm md:p-6">
                  <h3 className="text-ink border-edge border-b pb-2 font-bold">
                    Rental Cycle History
                  </h3>
                  <ul className="divide-edge divide-y">
                    {assetBookings.length === 0 ? (
                      <li className="dark:text-ink-muted py-4 text-center text-xs text-gray-500 italic">
                        No bookings found for this asset.
                      </li>
                    ) : (
                      [...assetBookings]
                        .sort(
                          (a: AssetBookingSummary, b: AssetBookingSummary) =>
                            new Date(b.rawStartDate).getTime() - new Date(a.rawStartDate).getTime(),
                        )
                        .map((b: AssetBookingSummary) => (
                          <li
                            key={b.id}
                            onClick={() => navigate(`/bookings?bookingId=${b.id}`)}
                            className="hover:bg-surface-muted/60 -mx-2 flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-3 text-xs transition-colors"
                          >
                            <div className="min-w-0">
                              <span className="text-ink block truncate font-semibold">
                                {b.customerName}
                              </span>
                              <span className="text-ink-subtle block">
                                {b.startDate} – {b.endDate}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <StatusBadge status={b.status} type="booking" />
                              <ChevronRight className="text-ink-muted h-3.5 w-3.5" />
                            </div>
                          </li>
                        ))
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Actions Fixed Footer */}
      <footer className="border-edge-strong/60 bg-surface/85 fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-2.5 rounded-2xl border p-2.5 shadow-xl backdrop-blur-xl md:inset-x-auto md:right-8 md:bottom-6 md:w-96 md:gap-3 md:p-3.5">
        <Button
          variant="primary"
          size="md"
          disabled={effectiveStatus === 'Maintenance'}
          onClick={() => navigate(`/bookings?openWizard=true&prefillAssetId=${asset.id}`)}
          icon={<CalendarIcon className="h-4.5 w-4.5" />}
          className="flex-1"
        >
          {effectiveStatus === 'Maintenance' ? 'Maintenance' : 'Book Now'}
        </Button>
        <Button
          variant="secondary"
          size="md"
          onClick={() => setShowAvailabilityModal(true)}
          icon={<CalendarDays className="h-4.5 w-4.5" />}
          className="flex-1"
        >
          Availability
        </Button>
      </footer>

      {/* Interactive Schedule Maintenance Modal */}
      <Modal
        isOpen={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        title="Schedule Maintenance Task"
        size="md"
      >
        <form onSubmit={handleScheduleMaintenance} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-ink-muted block text-[11px] font-bold tracking-wider uppercase">
              Service / Task Title
            </label>
            <input
              name="title"
              required
              placeholder="e.g. Laser Alignment, Shutter Tuning"
              className="bg-surface-field text-ink border-edge focus:ring-brand-accent/30 focus:border-brand-accent w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-ink-muted block text-[11px] font-bold tracking-wider uppercase">
              Technician
            </label>
            <input
              name="technician"
              placeholder="e.g. Alex Rivera"
              className="bg-surface-field text-ink border-edge focus:ring-brand-accent/30 focus:border-brand-accent w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-ink-muted block text-[11px] font-bold tracking-wider uppercase">
                Target Date
              </label>
              <input
                name="date"
                type="date"
                required
                className="bg-surface-field text-ink border-edge focus:ring-brand-accent/30 focus:border-brand-accent w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-ink-muted block text-[11px] font-bold tracking-wider uppercase">
                Est. Cost ({currencySymbol})
              </label>
              <input
                name="cost"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                className="bg-surface-field text-ink border-edge focus:ring-brand-accent/30 focus:border-brand-accent w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2"
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium">
            <input
              type="checkbox"
              name="markMaintenance"
              className="accent-brand h-4 w-4 rounded"
            />
            <span className="text-ink-secondary">
              Mark asset as under Maintenance immediately
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowScheduleModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={createMaintenanceMutation.isPending}
            >
              Confirm Schedule
            </Button>
          </div>
        </form>
      </Modal>

      {/* Availability Checking Modal */}
      <Modal
        isOpen={showAvailabilityModal}
        onClose={() => setShowAvailabilityModal(false)}
        title="Availability Schedule"
        size="md"
        footer={
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => setShowAvailabilityModal(false)}
          >
            Close
          </Button>
        }
      >
        <div className="space-y-6">
          {effectiveStatus === 'Available' ? (
            <div className="rounded-xl border border-[#e2f0e3] bg-[#f8fdf8] p-4 dark:border-green-900/50 dark:bg-green-950/40">
              <h4 className="flex items-center gap-1.5 font-semibold text-[#1a4a20] dark:text-green-300">
                <CheckCircle className="h-4 w-4" /> Currently Available
              </h4>
              <p className="text-success mt-1 text-sm dark:text-green-400">
                {asset.name} is ready for immediate rental booking.
              </p>
            </div>
          ) : effectiveStatus === 'Rented' ? (
            <div className="rounded-xl border border-[#f3ead3] bg-[#fffbf2] p-4 dark:border-amber-900/50 dark:bg-amber-950/40">
              <h4 className="flex items-center gap-1.5 font-semibold text-[#5c4007] dark:text-amber-300">
                <Clock className="h-4 w-4" /> Currently Rented
              </h4>
              <p className="text-warning mt-1 text-sm dark:text-amber-400">
                {asset.name} is currently out on an active rental.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#fbe0e0] bg-[#fff5f5] p-4 dark:border-red-900/50 dark:bg-red-950/40">
              <h4 className="flex items-center gap-1.5 font-semibold text-[#6b1e1e] dark:text-red-300">
                <Wrench className="h-4 w-4" /> Under Maintenance
              </h4>
              <p className="mt-1 text-sm text-[#912f2f] dark:text-red-400">
                {asset.name} is temporarily unavailable due to scheduled maintenance.
              </p>
            </div>
          )}

          <div>
            <h4 className="text-ink mb-3 text-sm font-bold">Upcoming Scheduled Bookings</h4>
            <div className="space-y-0">
              {assetBookings.filter(
                (b: AssetBookingSummary) => !['Completed', 'Cancelled'].includes(b.status),
              ).length === 0 ? (
                <p className="dark:text-ink-muted py-3 text-sm text-gray-500">
                  No upcoming bookings scheduled for this asset.
                </p>
              ) : (
                assetBookings
                  .filter(
                    (b: AssetBookingSummary) => !['Completed', 'Cancelled'].includes(b.status),
                  )
                  .sort(
                    (a: AssetBookingSummary, b: AssetBookingSummary) =>
                      new Date(a.rawEndDate).getTime() - new Date(b.rawEndDate).getTime(),
                  )
                  .slice(0, 5)
                  .map((b: AssetBookingSummary) => (
                    <div
                      key={b.id}
                      className="border-edge flex items-center justify-between border-b py-3 text-sm last:border-b-0"
                    >
                      <div>
                        <span className="text-ink block font-semibold">{b.customerName}</span>
                        <span className="text-ink-subtle text-xs">
                          {b.startDate} → {b.endDate}
                        </span>
                      </div>
                      <StatusBadge status={b.status} type="booking" />
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      </Modal>

      {/* Fullscreen Image Lightbox */}
      <Modal
        isOpen={showLightbox}
        onClose={() => setShowLightbox(false)}
        title={asset.name}
        subtitle={asset.sku}
        size="xl"
      >
        <div className="bg-surface-alt flex max-h-[70vh] items-center justify-center overflow-hidden rounded-xl">
          <img
            src={assetImages[currentImageIndex] || asset.image}
            alt={asset.name}
            className="h-full max-h-[68vh] w-full object-contain"
            referrerPolicy="no-referrer"
          />
        </div>
      </Modal>
    </>
  );
}
