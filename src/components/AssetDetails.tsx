/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar as CalendarIcon, CalendarDays, QrCode, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { ServerWakeBanner } from '@/components/shared';
import {
  Button,
  LoadMoreFooter,
  Modal,
  PageHeader,
  SkeletonCard,
  StatusBadge,
  Tabs,
} from '@/components/ui';
import { ROUTES } from '@/constants';
import {
  useAssetQuery,
  useBookingsQuery,
  useClearAssetQuarantineMutation,
  useCompleteMaintenanceMutation,
  useCreateMaintenanceMutation,
  useDeleteAssetMutation,
  useInfiniteMaintenanceLogsQuery,
  useUpdateAssetMutation,
} from '@/hooks/queries';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { toast } from '@/hooks/useToast';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { getCurrencySymbol, isBookingCurrentlyActive, parseLocalDate } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { getAssetDeleteBlockedError } from '@/types/api';
import { AssetDeleteDialog } from './inventory/AssetDeleteDialog';
import { AssetAvailabilityCalendar } from './inventory/AssetDetails/AssetAvailabilityCalendar';
import { AssetHeroGallery } from './inventory/AssetDetails/AssetHeroGallery';
import { AssetHistoryTab } from './inventory/AssetDetails/AssetHistoryTab';
import { AssetMaintenanceTab } from './inventory/AssetDetails/AssetMaintenanceTab';
import { AssetOverviewTab } from './inventory/AssetDetails/AssetOverviewTab';
import { AssetQrLabelModal } from './inventory/AssetDetails/AssetQrLabelModal';
import { AvailabilityModal } from './inventory/AssetDetails/AvailabilityModal';
import { ScheduleMaintenanceModal } from './inventory/AssetDetails/ScheduleMaintenanceModal';

export default function AssetDetails() {
  const { assetId } = useParams<{ assetId: string }>();
  const navigate = useNavigate();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);

  const assetQuery = useAssetQuery(assetId);
  const { data: asset, isLoading } = assetQuery;
  const isSlow = useSlowLoading(isLoading, { isRetrying: assetQuery.failureCount > 0 });
  const { data: bookings = [] } = useBookingsQuery();
  const maintenanceQuery = useInfiniteMaintenanceLogsQuery(assetId, 20);
  const maintenanceLogs = useMemo(
    () => maintenanceQuery.data?.items ?? [],
    [maintenanceQuery.data?.items],
  );

  const createMaintenanceMutation = useCreateMaintenanceMutation(assetId);
  const completeMaintenanceMutation = useCompleteMaintenanceMutation(assetId);
  const updateAssetMutation = useUpdateAssetMutation(assetId);
  const clearQuarantineMutation = useClearAssetQuarantineMutation(assetId);
  const deleteAssetMutation = useDeleteAssetMutation();

  const [activeTab, setActiveTab] = useState<'Overview' | 'Calendar' | 'Maintenance' | 'History'>(
    'Overview',
  );
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showAvailabilityModal, setShowAvailabilityModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const assetBookings = useMemo(() => {
    if (!assetId) return [];
    return bookings.filter(
      (b) =>
        (b.assetId === assetId || b.rentedAssets?.some((ra) => ra.id === assetId)) &&
        b.status !== 'Cancelled' &&
        b.status !== 'Draft',
    );
  }, [bookings, assetId]);

  const effectiveStatus = useMemo(() => {
    if (!asset) return 'Available' as const;
    if (asset.status === 'Maintenance') return 'Maintenance' as const;
    if (asset.status === 'Archived') return 'Archived' as const;
    const hasActiveRental = assetBookings.some((b) =>
      isBookingCurrentlyActive(b.status, b.rawStartDate),
    );
    return hasActiveRental ? ('Rented' as const) : asset.status;
  }, [asset, assetBookings]);

  const nextServiceDate = useMemo(() => {
    const now = new Date();
    const upcoming = [...maintenanceLogs]
      .filter((l) => parseLocalDate(l.rawDate || l.date) > now)
      .sort(
        (a, b) =>
          parseLocalDate(a.rawDate || a.date).getTime() -
          parseLocalDate(b.rawDate || b.date).getTime(),
      );
    return upcoming.length > 0 ? upcoming[0].date : 'No upcoming service';
  }, [maintenanceLogs]);

  const calculatedUtilization = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const yearStart = new Date(currentYear, 0, 1);
    const yearEnd = new Date(currentYear, 11, 31);
    const daysInYear = 365;

    const bookedDaysThisYear = assetBookings.reduce((acc, b) => {
      const start = parseLocalDate(b.rawStartDate || b.startDate);
      const end = parseLocalDate(b.rawEndDate || b.endDate);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) return acc;
      if (end < yearStart || start > yearEnd) return acc;

      const clampedStart = start < yearStart ? yearStart : start;
      const clampedEnd = end > yearEnd ? yearEnd : end;
      const duration =
        Math.round((clampedEnd.getTime() - clampedStart.getTime()) / (1000 * 3600 * 24)) + 1;
      return acc + Math.max(0, duration);
    }, 0);

    return Math.min(100, Math.round((bookedDaysThisYear / daysInYear) * 100));
  }, [assetBookings]);

  const handleUpdateAssetStatus = (status: 'Available' | 'Maintenance' | 'Archived') => {
    if (!assetId) return;
    updateAssetMutation.mutate(
      { id: assetId, status },
      {
        onSuccess: () => {
          toast.success(
            status === 'Archived' ? 'Asset archived.' : `Asset marked ${status}.`,
          );
        },
      },
    );
  };

  const handleScheduleMaintenance = async (values: {
    title: string;
    date: string;
    technician: string;
    cost: number;
    markMaintenance: boolean;
  }) => {
    if (!assetId || !asset) return;
    try {
      await createMaintenanceMutation.mutateAsync({
        asset_id: assetId,
        description: values.title,
        date: values.date,
        technician: values.technician,
        cost: values.cost,
        status: 'Pending',
      });

      if (values.markMaintenance && asset.status !== 'Maintenance') {
        await updateAssetMutation.mutateAsync({ id: assetId, status: 'Maintenance' });
      }

      toast.success('Maintenance scheduled');
      setShowScheduleModal(false);
    } catch {
      // Error toast handled by mutation onError
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Asset Details" backTo={ROUTES.INVENTORY} />
        {isSlow && <ServerWakeBanner retryCount={assetQuery.failureCount} />}
        <div className="grid grid-cols-1 gap-8 md:gap-6 lg:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="text-ink-muted p-8 text-center">
        <p>Asset not found.</p>
        <button
          type="button"
          onClick={() => navigate(ROUTES.INVENTORY)}
          className="text-brand mt-4 cursor-pointer underline"
        >
          Go Back
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="animate-fadeIn space-y-4 pb-32 md:space-y-6 md:pb-28">
        <PageHeader
          title={asset.name}
          subtitle={`${asset.category} · ${asset.sku}`}
          backTo={ROUTES.INVENTORY}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<QrCode className="h-4 w-4" />}
                onClick={() => setShowQrModal(true)}
                aria-label="Printable QR label"
              >
                <span className="hidden sm:inline">QR Label</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Trash2 className="text-danger h-4 w-4" />}
                onClick={() => setShowDeleteDialog(true)}
                aria-label="Delete asset"
              >
                <span className="hidden sm:inline">Delete</span>
              </Button>
              <StatusBadge status={effectiveStatus} type="asset" />
            </div>
          }
        />

        <div className="grid grid-cols-1 items-start gap-5 md:gap-6 lg:grid-cols-2 lg:gap-7">
          <AssetHeroGallery
            asset={asset}
            effectiveStatus={effectiveStatus}
            calculatedUtilization={calculatedUtilization}
            currencySymbol={currencySymbol}
            onOpenLightbox={() => setShowLightbox(true)}
          />

          <div className="space-y-4 md:space-y-6">
            <Tabs
              variant="underline"
              layoutId="assetDetailsTabUnderline"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: 'Overview', label: 'Overview' },
                { value: 'Calendar', label: 'Calendar' },
                {
                  value: 'Maintenance',
                  label: 'Maintenance',
                  badge: maintenanceLogs.filter((l) => l.status !== 'Completed').length,
                },
                { value: 'History', label: 'History', badge: assetBookings.length },
              ]}
            />

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                className="space-y-4 md:space-y-6"
              >
                {activeTab === 'Overview' && (
                <AssetOverviewTab
                  asset={asset}
                  effectiveStatus={effectiveStatus}
                  currencySymbol={currencySymbol}
                  currencyCode={user?.currency || 'INR'}
                  isUpdatingStatus={updateAssetMutation.isPending}
                  isClearingQuarantine={clearQuarantineMutation.isPending}
                  onUpdateStatus={handleUpdateAssetStatus}
                  onClearQuarantine={() => {
                    if (assetId) clearQuarantineMutation.mutate(assetId);
                  }}
                />
              )}

              {activeTab === 'Calendar' && (
                <AssetAvailabilityCalendar
                  assetBookings={assetBookings}
                  maintenanceLogs={maintenanceLogs}
                  onBookSelectedRange={(startKey, endKey) =>
                    navigate(
                      `${ROUTES.BOOKINGS}?openWizard=true&prefillAssetId=${asset.id}&startDate=${encodeURIComponent(startKey)}&endDate=${encodeURIComponent(endKey)}`,
                    )
                  }
                />
              )}

              {activeTab === 'Maintenance' && (
                <div className="space-y-4">
                  {maintenanceQuery.isError ? (
                    <div className="bg-surface border-edge-strong space-y-3 rounded-2xl border border-dashed p-6 text-center">
                      <p className="text-ink text-sm font-semibold">
                        Could not load maintenance logs
                      </p>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void maintenanceQuery.refetch()}
                      >
                        Retry
                      </Button>
                    </div>
                  ) : (
                    <>
                      <AssetMaintenanceTab
                        maintenanceLogs={maintenanceLogs}
                        nextServiceDate={nextServiceDate}
                        currencySymbol={currencySymbol}
                        isCompleting={completeMaintenanceMutation.isPending}
                        onOpenScheduleModal={() => setShowScheduleModal(true)}
                        onCompleteLog={(logId) => completeMaintenanceMutation.mutate(logId)}
                      />
                      <LoadMoreFooter
                        loadedCount={maintenanceLogs.length}
                        total={maintenanceQuery.data?.total ?? 0}
                        hasMore={Boolean(maintenanceQuery.data?.hasMore)}
                        isLoadingMore={maintenanceQuery.isFetchingNextPage}
                        onLoadMore={() => maintenanceQuery.fetchNextPage()}
                        label="logs"
                      />
                    </>
                  )}
                </div>
              )}

              {activeTab === 'History' && (
                <AssetHistoryTab
                  assetId={assetId}
                  bookings={assetBookings}
                  onSelectBooking={(bookingId) =>
                    navigate(`${ROUTES.BOOKINGS}?bookingId=${bookingId}`)
                  }
                />
              )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <footer className="border-edge-strong/60 bg-surface/85 fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md flex-col gap-1.5 rounded-2xl border p-2.5 shadow-xl backdrop-blur-xl md:inset-x-auto md:right-8 md:bottom-6 md:w-96 md:p-3.5">
        <div className="flex items-center gap-2.5 md:gap-3">
          <Button
            variant="primary"
            size="md"
            disabled={effectiveStatus === 'Maintenance' || effectiveStatus === 'Archived'}
            aria-describedby={
              effectiveStatus === 'Maintenance' || effectiveStatus === 'Archived'
                ? 'asset-book-disabled-reason'
                : undefined
            }
            onClick={() => navigate(`${ROUTES.BOOKINGS}?openWizard=true&prefillAssetId=${asset.id}`)}
            icon={<CalendarIcon className="h-4.5 w-4.5" />}
            className="flex-1"
          >
            {effectiveStatus === 'Maintenance'
              ? 'Maintenance'
              : effectiveStatus === 'Archived'
                ? 'Archived'
                : 'Book Now'}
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
        </div>
        {(effectiveStatus === 'Maintenance' || effectiveStatus === 'Archived') && (
          <p id="asset-book-disabled-reason" className="text-ink-muted text-center text-[11px]">
            {effectiveStatus === 'Maintenance'
              ? 'Complete maintenance before creating a new booking.'
              : 'Restore this archived asset before creating a new booking.'}
          </p>
        )}
      </footer>

      <ScheduleMaintenanceModal
        isOpen={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        currencySymbol={currencySymbol}
        isSubmitting={createMaintenanceMutation.isPending}
        onSchedule={handleScheduleMaintenance}
      />

      <AvailabilityModal
        isOpen={showAvailabilityModal}
        onClose={() => setShowAvailabilityModal(false)}
        assetName={asset.name}
        effectiveStatus={effectiveStatus}
        assetBookings={assetBookings}
      />

      <AssetQrLabelModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        asset={asset}
        businessName={user?.businessName || 'Rentive'}
        currencySymbol={currencySymbol}
      />

      <Modal
        isOpen={showLightbox}
        onClose={() => setShowLightbox(false)}
        title={asset.name}
        subtitle={asset.sku}
        size="xl"
      >
        <div className="bg-surface-alt flex max-h-[70vh] items-center justify-center overflow-hidden rounded-xl">
          <img
            src={asset.image}
            alt={asset.name}
            className="h-full max-h-[68vh] w-full object-contain"
            referrerPolicy="no-referrer"
          />
        </div>
      </Modal>

      <AssetDeleteDialog
        asset={showDeleteDialog ? asset : null}
        onClose={() => setShowDeleteDialog(false)}
        isDeleting={deleteAssetMutation.isPending}
        isArchiving={updateAssetMutation.isPending}
        onConfirmDelete={(target, onBlocked) => {
          deleteAssetMutation.mutate(target.id, {
            onSuccess: () => {
              toast.success('Asset deleted from inventory');
              setShowDeleteDialog(false);
              navigate(ROUTES.INVENTORY);
            },
            onError: (err) => {
              const blocked = getAssetDeleteBlockedError(err);
              if (blocked) {
                onBlocked({
                  message: blocked.error,
                  canArchive: blocked.canArchive,
                  blockingBookings: blocked.blockingBookings,
                  blockingMaintenance: blocked.blockingMaintenance,
                });
              }
            },
          });
        }}
        onArchive={(target) => {
          updateAssetMutation.mutate(
            { id: target.id, status: 'Archived' },
            {
              onSuccess: () => {
                toast.success('Asset archived.');
                setShowDeleteDialog(false);
              },
            },
          );
        }}
      />
    </>
  );
}
