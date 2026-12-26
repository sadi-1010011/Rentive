/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Archive,
  ArchiveRestore,
  Calendar,
  CalendarCheck2,
  CheckCircle,
  Edit3,
  FolderPlus,
  Info,
  Plus,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ActionSheetModal, QueryErrorState, ServerWakeBanner } from '@/components/shared';
import {
  Button,
  EmptyState,
  LoadMoreFooter,
  PageHeader,
  PaginationBar,
  SearchInput,
  SkeletonCard,
} from '@/components/ui';
import { DEFAULT_PAGE_SIZE, getAssetDetailsRoute, ROUTES } from '@/constants';
import { useIsMobileViewport } from '@/hooks/useIsMobileViewport';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import {
  useAssetsQuery,
  useBookingsQuery,
  useCategoriesQuery,
  useCreateAssetMutation,
  useDeleteAssetMutation,
  useUpdateAssetMutation,
} from '@/hooks/queries';
import { toast } from '@/hooks/useToast';
import { getConflictingAssetIds, reconcileEffectiveAssets } from '@/lib/domain';
import { getCurrencySymbol } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { Asset } from '@/types';
import { getAssetDeleteBlockedError, type CreateAssetPayload } from '@/types/api';
import { AssetCard } from './inventory/AssetCard';
import { AssetDeleteDialog } from './inventory/AssetDeleteDialog';
import { AssetForm } from './inventory/AssetForm';
import { AvailabilityFilterPanel } from './inventory/AvailabilityFilterPanel';
import { CsvImportModal } from './inventory/CsvImportModal';
import { FleetStatusStrip } from './inventory/FleetStatusStrip';

export default function Inventory() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);

  const { data: categories = [] } = useCategoriesQuery();
  const bookingsQuery = useBookingsQuery();
  const assetsQuery = useAssetsQuery();
  const { data: bookings = [] } = bookingsQuery;
  const { data: assets = [] } = assetsQuery;
  const isLoadingAssets = assetsQuery.isLoading;
  const isFetchingAssets = assetsQuery.isFetching;
  const isAssetsSlow = useSlowLoading(isLoadingAssets, {
    isRetrying: assetsQuery.failureCount > 0,
  });
  const [isSearchPending, setIsSearchPending] = useState(false);

  const createAssetMutation = useCreateAssetMutation();
  const updateAssetMutation = useUpdateAssetMutation();
  const deleteAssetMutation = useDeleteAssetMutation();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get('category') || 'All Items',
  );
  const [showAddForm, setShowAddForm] = useState(searchParams.get('openAddForm') === 'true');
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [deletingAsset, setDeletingAsset] = useState<Asset | null>(null);
  const [actionAsset, setActionAsset] = useState<Asset | null>(null);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('statusFilter') || 'All');
  const [showAvailabilityCheck, setShowAvailabilityCheck] = useState(
    searchParams.get('checkAvailability') === 'true',
  );
  const [availabilityFrom, setAvailabilityFrom] = useState('');
  const [availabilityTo, setAvailabilityTo] = useState('');
  const isMobile = useIsMobileViewport();
  const [page, setPage] = useState(1);
  const [mobileVisibleCount, setMobileVisibleCount] = useState(DEFAULT_PAGE_SIZE);

  useEffect(() => {
    setPage(1);
    setMobileVisibleCount(DEFAULT_PAGE_SIZE);
  }, [searchQuery, selectedCategory, statusFilter, availabilityFrom, availabilityTo]);

  const availabilityRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchParams.get('openAddForm') === 'true') {
      setShowAddForm(true);
    }
    if (searchParams.get('checkAvailability') === 'true') {
      setShowAvailabilityCheck(true);
    }
    const filterParam = searchParams.get('statusFilter');
    if (filterParam) {
      setStatusFilter(filterParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!showAvailabilityCheck || !availabilityRef.current) return;
    const timer = setTimeout(() => {
      availabilityRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => clearTimeout(timer);
  }, [showAvailabilityCheck]);

  const conflictingAssetIds = useMemo(() => {
    if (!availabilityFrom || !availabilityTo) return new Set<string>();
    return getConflictingAssetIds(bookings, availabilityFrom, availabilityTo);
  }, [availabilityFrom, availabilityTo, bookings]);

  const effectiveAssets = useMemo(
    () => reconcileEffectiveAssets(assets, bookings),
    [assets, bookings],
  );

  const unitCountsMap = useMemo(() => {
    const map = new Map<string, { total: number; available: number }>();
    for (const asset of effectiveAssets) {
      if (asset.status === 'Archived') continue;
      const entry = map.get(asset.name) || { total: 0, available: 0 };
      entry.total += 1;
      if (asset.status === 'Available') entry.available += 1;
      map.set(asset.name, entry);
    }
    return map;
  }, [effectiveAssets]);

  const filteredAssets = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return effectiveAssets.filter((asset) => {
      const matchesSearch =
        asset.name.toLowerCase().includes(query) ||
        asset.sku.toLowerCase().includes(query) ||
        asset.id.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === 'All'
          ? asset.status !== 'Archived'
          : asset.status === statusFilter;
      const matchesCategory =
        selectedCategory === 'All Items' ? true : asset.category === selectedCategory;
      const isAvailableByDate =
        conflictingAssetIds.size === 0 || !conflictingAssetIds.has(asset.id);

      return matchesSearch && matchesStatus && matchesCategory && isAvailableByDate;
    });
  }, [effectiveAssets, searchQuery, statusFilter, selectedCategory, conflictingAssetIds]);

  const existingSkus = useMemo(
    () => new Set(assets.map((a) => a.sku.toLowerCase())),
    [assets],
  );

  const fleetCounts = useMemo(() => {
    let available = 0;
    let rented = 0;
    let maintenance = 0;
    let archived = 0;
    for (const a of effectiveAssets) {
      if (a.status === 'Available') available++;
      else if (a.status === 'Rented') rented++;
      else if (a.status === 'Maintenance') maintenance++;
      else if (a.status === 'Archived') archived++;
    }
    return {
      all: effectiveAssets.length - archived,
      available,
      rented,
      maintenance,
      archived,
    };
  }, [effectiveAssets]);

  const resetForm = () => {
    setEditingAsset(null);
    setShowAddForm(false);
    if (searchParams.get('openAddForm')) {
      const next = new URLSearchParams(searchParams);
      next.delete('openAddForm');
      setSearchParams(next, { replace: true });
    }
  };

  const handleSubmitPayload = (payload: CreateAssetPayload) => {
    if (editingAsset) {
      updateAssetMutation.mutate(
        { id: editingAsset.id, ...payload },
        {
          onSuccess: () => {
            toast.success('Asset updated');
            resetForm();
          },
        },
      );
    } else {
      createAssetMutation.mutate(payload, {
        onSuccess: () => {
          toast.success('Asset added to inventory');
          resetForm();
        },
      });
    }
  };

  return (
    <>
      <div className="animate-fadeIn space-y-4 md:space-y-6">
        {!showAddForm ? (
          <>
            <PageHeader
              title="Inventory"
              subtitle="Manage and track your full rental equipment."
              hideTitleOnMobile
              actions={
                <div className="hidden shrink-0 items-center gap-2 md:flex">
                  <Button
                    variant="secondary"
                    size="md"
                    icon={<Upload className="h-4 w-4" />}
                    onClick={() => setShowCsvImport(true)}
                  >
                    Import CSV
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    icon={<Plus className="h-4 w-4" />}
                    onClick={() => setShowAddForm(true)}
                  >
                    Add Asset
                  </Button>
                </div>
              }
            />

            <AnimatePresence>
              {showAvailabilityCheck && (
                <AvailabilityFilterPanel
                  ref={availabilityRef}
                  from={availabilityFrom}
                  to={availabilityTo}
                  onFromChange={setAvailabilityFrom}
                  onToChange={setAvailabilityTo}
                  onClose={() => {
                    setShowAvailabilityCheck(false);
                    setAvailabilityFrom('');
                    setAvailabilityTo('');
                  }}
                />
              )}
            </AnimatePresence>

            <div className="flex w-full items-center gap-2.5">
              <SearchInput
                value={searchQuery}
                onSearch={setSearchQuery}
                onPendingChange={setIsSearchPending}
                placeholder="Search equipment, IDs, SKUs..."
                className="min-w-0 flex-1"
              />
              <button
                type="button"
                onClick={() => setShowAvailabilityCheck((prev) => !prev)}
                className={`relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border shadow-xs transition-colors ${
                  showAvailabilityCheck || (availabilityFrom && availabilityTo)
                    ? 'bg-brand-tint border-brand/40 text-brand'
                    : 'bg-surface border-edge-strong dark:border-edge text-ink hover:bg-surface-muted'
                }`}
                title="Check Availability by Dates"
                aria-label="Check Availability by Dates"
              >
                <Calendar className="h-5 w-5" />
                {availabilityFrom && availabilityTo && (
                  <span className="bg-brand absolute top-2 right-2 h-2 w-2 rounded-full" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowCsvImport(true)}
                className="bg-surface border-edge-strong dark:border-edge text-ink hover:bg-surface-muted flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border shadow-xs transition-colors md:hidden"
                title="Import Assets from CSV"
                aria-label="Import Assets from CSV"
              >
                <Upload className="h-4.5 w-4.5" />
              </button>
            </div>

            <FleetStatusStrip
              statusFilter={statusFilter}
              counts={fleetCounts}
              isLoading={isLoadingAssets}
              isError={assetsQuery.isError}
              onChange={setStatusFilter}
            />

            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 pb-0.5 md:mx-0 md:px-0">
              <div className="flex w-max items-center gap-1.5">
                {['All Items', ...categories.map((c) => c.title)].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`h-8.5 cursor-pointer rounded-full px-3.5 text-xs font-semibold tracking-wide whitespace-nowrap transition-all ${
                      selectedCategory === cat
                        ? 'bg-brand text-brand-contrast shadow-xs'
                        : 'bg-surface border-edge text-ink-secondary hover:bg-surface-muted border'
                    }`}
                  >
                    {cat === 'All Items' ? 'All' : cat}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.CATEGORIES)}
                  title="Manage Categories"
                  aria-label="Manage Categories"
                  className="bg-surface-subtle text-ink-secondary hover:bg-edge flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Manage</span>
                </button>
              </div>
            </div>

            {!isLoadingAssets && !assetsQuery.isError && bookingsQuery.isError && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <span>Live booking availability could not be verified. Showing saved asset statuses.</span>
                <button
                  type="button"
                  onClick={() => void bookingsQuery.refetch()}
                  className="cursor-pointer font-bold underline"
                >
                  Retry
                </button>
              </div>
            )}

            {isLoadingAssets || isSearchPending || (isFetchingAssets && filteredAssets.length === 0) ? (
              <div className="space-y-4">
                {isLoadingAssets && isAssetsSlow && (
                  <ServerWakeBanner retryCount={assetsQuery.failureCount} />
                )}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                  <div className="hidden 2xl:block">
                    <SkeletonCard />
                  </div>
                </div>
              </div>
            ) : assetsQuery.isError ? (
              <QueryErrorState
                title="Could not load inventory"
                description="We ran into a problem fetching your rental equipment. Please try again."
                isRetrying={isFetchingAssets}
                onRetry={() => void assetsQuery.refetch()}
              />
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
                {filteredAssets.length === 0 ? (
                  <EmptyState
                    icon={Info}
                    title="No equipment found"
                    description="No equipment found matching those filters."
                    actionLabel="Clear all filters"
                    onAction={() => {
                      setSearchQuery('');
                      setSelectedCategory('All Items');
                      setStatusFilter('All');
                      setAvailabilityFrom('');
                      setAvailabilityTo('');
                    }}
                    className="bg-surface border-edge-strong col-span-full rounded-2xl border border-dashed"
                  />
                ) : (
                  (isMobile
                    ? filteredAssets.slice(0, mobileVisibleCount)
                    : filteredAssets.slice(
                        (page - 1) * DEFAULT_PAGE_SIZE,
                        page * DEFAULT_PAGE_SIZE,
                      )
                  ).map((asset) => {
                    const counts = unitCountsMap.get(asset.name) || { total: 1, available: 0 };
                    return (
                      <AssetCard
                        key={asset.id}
                        asset={asset}
                        totalUnits={counts.total}
                        availableUnits={counts.available}
                        currencySymbol={currencySymbol}
                        onSelect={(id) => navigate(getAssetDetailsRoute(id))}
                        onOpenActions={setActionAsset}
                      />
                    );
                  })
                )}
              </div>
            )}
            {!isLoadingAssets && !assetsQuery.isError && filteredAssets.length > 0 && (
              isMobile ? (
                <LoadMoreFooter
                  loadedCount={Math.min(mobileVisibleCount, filteredAssets.length)}
                  total={filteredAssets.length}
                  hasMore={mobileVisibleCount < filteredAssets.length}
                  isLoadingMore={false}
                  onLoadMore={() => setMobileVisibleCount((c) => c + DEFAULT_PAGE_SIZE)}
                  autoLoad
                  label="assets"
                />
              ) : (
                <PaginationBar
                  page={page}
                  totalPages={Math.max(1, Math.ceil(filteredAssets.length / DEFAULT_PAGE_SIZE))}
                  total={filteredAssets.length}
                  limit={DEFAULT_PAGE_SIZE}
                  onPageChange={(nextPage) => {
                    setPage(nextPage);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )
            )}
          </>
        ) : (
          <AssetForm
            editingAsset={editingAsset}
            categories={categories}
            currencySymbol={currencySymbol}
            isSubmitting={createAssetMutation.isPending || updateAssetMutation.isPending}
            onCancel={resetForm}
            onSubmitPayload={handleSubmitPayload}
          />
        )}
      </div>

      <ActionSheetModal
        isOpen={Boolean(actionAsset)}
        onClose={() => setActionAsset(null)}
        title={actionAsset?.name || 'Asset Actions'}
        subtitle={
          actionAsset
            ? `${actionAsset.category} · ${actionAsset.sku} · ${currencySymbol}${actionAsset.rate.toLocaleString('en-IN')}/day`
            : undefined
        }
        options={
          actionAsset
            ? [
                ...(actionAsset.status !== 'Maintenance' && actionAsset.status !== 'Archived'
                  ? [
                      {
                        id: 'quick-book',
                        label: 'Quick Book',
                        description: 'Create reservation for this unit',
                        icon: <CalendarCheck2 className="h-4.5 w-4.5" />,
                        containerClassName:
                          'bg-brand-tint border-brand/25 hover:bg-brand-tint/80 flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors',
                        iconWrapperClassName:
                          'bg-brand text-brand-contrast flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                        onClick: () => {
                          const id = actionAsset.id;
                          setActionAsset(null);
                          navigate(`${ROUTES.BOOKINGS}?openWizard=true&prefillAssetId=${id}`);
                        },
                      },
                    ]
                  : []),
                {
                  id: 'edit-asset',
                  label: 'Edit Asset',
                  description: 'Update rate, SKU, or category',
                  icon: <Edit3 className="h-4.5 w-4.5" />,
                  iconWrapperClassName:
                    'bg-surface border-edge text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                  onClick: () => {
                    setEditingAsset(actionAsset);
                    setActionAsset(null);
                    setShowAddForm(true);
                  },
                },
                ...(actionAsset.status !== 'Rented' && actionAsset.status !== 'Archived'
                  ? [
                      {
                        id: 'toggle-maintenance',
                        label:
                          actionAsset.status === 'Maintenance'
                            ? 'Mark Available'
                            : 'Set Under Maintenance',
                        description:
                          actionAsset.status === 'Maintenance'
                            ? 'Return equipment to bookable fleet'
                            : 'Temporarily pause new bookings',
                        icon:
                          actionAsset.status === 'Maintenance' ? (
                            <CheckCircle className="text-success h-4.5 w-4.5" />
                          ) : (
                            <Wrench className="text-warning h-4.5 w-4.5" />
                          ),
                        iconWrapperClassName:
                          'bg-surface border-edge text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                        onClick: () => {
                          const nextStatus =
                            actionAsset.status === 'Maintenance' ? 'Available' : 'Maintenance';
                          updateAssetMutation.mutate(
                            { id: actionAsset.id, status: nextStatus },
                            {
                              onSuccess: () => {
                                toast.success(`Asset marked ${nextStatus}`);
                                setActionAsset(null);
                              },
                            },
                          );
                        },
                      },
                    ]
                  : []),
                {
                  id: 'toggle-archive',
                  label: actionAsset.status === 'Archived' ? 'Restore Asset' : 'Archive Asset',
                  description:
                    actionAsset.status === 'Archived'
                      ? 'Return this asset to active inventory'
                      : 'Hide from new bookings while keeping history',
                  icon:
                    actionAsset.status === 'Archived' ? (
                      <ArchiveRestore className="text-success h-4.5 w-4.5" />
                    ) : (
                      <Archive className="text-ink-secondary h-4.5 w-4.5" />
                    ),
                  iconWrapperClassName:
                    'bg-surface border-edge text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                  onClick: () => {
                    const nextStatus =
                      actionAsset.status === 'Archived' ? 'Available' : 'Archived';
                    updateAssetMutation.mutate(
                      { id: actionAsset.id, status: nextStatus },
                      {
                        onSuccess: () => {
                          toast.success(
                            nextStatus === 'Archived'
                              ? 'Asset archived. View it under Arch filter.'
                              : 'Asset restored to inventory.',
                          );
                          setActionAsset(null);
                        },
                      },
                    );
                  },
                },
                {
                  id: 'delete-asset',
                  label: 'Delete Asset',
                  description: 'Permanently remove if unused',
                  icon: <Trash2 className="h-4.5 w-4.5" />,
                  containerClassName:
                    'border-danger/20 bg-red-50/70 hover:bg-red-100/70 dark:bg-red-950/40 dark:hover:bg-red-950/60 flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors',
                  iconWrapperClassName:
                    'text-danger flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/80 dark:bg-red-950/60',
                  labelClassName: 'text-danger block text-sm font-bold',
                  onClick: () => {
                    setDeletingAsset(actionAsset);
                    setActionAsset(null);
                  },
                },
              ]
            : []
        }
      />

      <AssetDeleteDialog
        asset={deletingAsset}
        onClose={() => setDeletingAsset(null)}
        isDeleting={deleteAssetMutation.isPending}
        isArchiving={updateAssetMutation.isPending}
        onConfirmDelete={(asset, onBlocked) => {
          deleteAssetMutation.mutate(asset.id, {
            onSuccess: () => {
              toast.success('Asset deleted from inventory');
              setDeletingAsset(null);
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
        onArchive={(asset) => {
          updateAssetMutation.mutate(
            { id: asset.id, status: 'Archived' },
            {
              onSuccess: () => {
                toast.success('Asset archived. View it under the Arch filter.');
                setDeletingAsset(null);
              },
            },
          );
        }}
      />

      <CsvImportModal
        isOpen={showCsvImport}
        onClose={() => setShowCsvImport(false)}
        categories={categories}
        existingSkus={existingSkus}
      />

      {!showAddForm && (
        <motion.button
          type="button"
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setShowAddForm(true)}
          className="bg-brand hover:bg-brand-hover text-brand-contrast fixed right-8 bottom-8 z-30 hidden h-14 w-14 cursor-pointer items-center justify-center rounded-2xl shadow-xl transition-colors md:flex"
          title="Add Asset"
          aria-label="Add Asset"
        >
          <Plus className="h-7 w-7" />
        </motion.button>
      )}
    </>
  );
}
