/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import api from '@/lib/api';
import type { Asset } from '@/types';
import {
  getErrorMessage,
  type ApiAsset,
  type ApiBooking,
  type ApiCategory,
  type CreateAssetPayload,
  type UpdateAssetPayload,
} from '@/types/api';
import {
  MoreVertical,
  Trash2,
  Edit3,
  Plus,
  Info,
  Image as ImageIcon,
  Banknote,
  PlusCircle,
  FolderPlus,
  Calendar,
  CalendarCheck2,
  Wrench,
  CheckCircle,
  X,
} from 'lucide-react';
import {
  PageHeader,
  SearchInput,
  StatusBadge,
  EmptyState,
  ConfirmDialog,
  Modal,
  Button,
  Input,
  SelectInput,
  SkeletonCard,
} from '@/components/ui';
import { toast } from '@/hooks/useToast';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { useAppStore } from '@/store/useAppStore';
import {
  formatDate,
  getCurrencySymbol,
  isBookingCurrentlyActive,
  parseLocalDate,
  toLocalDateKey,
} from '@/lib/utils';

export default function Inventory() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);

  const { data: categories = [] } = useQuery<ApiCategory[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get<ApiCategory[]>('/categories');
      return data;
    },
  });

  const { data: bookings = [] } = useQuery<ApiBooking[]>({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await api.get<ApiBooking[]>('/bookings');
      return data;
    },
  });

  const { data: assets = [], isLoading: isLoadingAssets } = useQuery<Asset[]>({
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

  const createAssetMutation = useMutation({
    mutationFn: (newAsset: CreateAssetPayload) => api.post('/assets', newAsset),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Asset added to inventory');
      resetForm();
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to create asset.'));
    },
  });

  const updateAssetMutation = useMutation({
    mutationFn: ({ id, ...updated }: UpdateAssetPayload) => api.put(`/assets/${id}`, updated),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Asset updated');
      resetForm();
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update asset.'));
    },
  });

  const deleteAssetMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/assets/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Asset deleted from inventory');
      setDeletingAssetId(null);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to delete asset.'));
    },
  });

  const toggleMaintenanceMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Available' | 'Maintenance' }) =>
      api.put(`/assets/${id}`, { status }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', vars.id] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success(`Asset marked ${vars.status}`);
      setActionAsset(null);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update asset status.'));
    },
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get('category') || 'All Items',
  );
  const [showAddForm, setShowAddForm] = useState(searchParams.get('openAddForm') === 'true');
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);
  const [actionAsset, setActionAsset] = useState<Asset | null>(null);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('statusFilter') || 'All');

  const [showAvailabilityCheck, setShowAvailabilityCheck] = useState(
    searchParams.get('checkAvailability') === 'true',
  );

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
  const [availabilityFrom, setAvailabilityFrom] = useState('');
  const [availabilityTo, setAvailabilityTo] = useState('');

  const availabilityRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showAvailabilityCheck && availabilityRef.current) {
      setTimeout(() => {
        availabilityRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [showAvailabilityCheck]);

  const conflictingAssetIds = React.useMemo(() => {
    if (!availabilityFrom || !availabilityTo) return new Set();
    const startKey = toLocalDateKey(availabilityFrom);
    const endKey = toLocalDateKey(availabilityTo);

    if (!startKey || !endKey || startKey > endKey) return new Set();

    return new Set(
      bookings
        .filter((b: ApiBooking) => !['Completed', 'Cancelled', 'Draft'].includes(b.status))
        .filter((b: ApiBooking) => {
          const bStartKey = toLocalDateKey(b.start_date);
          const bEndKey = toLocalDateKey(b.end_date);
          return Boolean(bStartKey && bEndKey && bStartKey <= endKey && bEndKey >= startKey);
        })
        .map(
          (b: ApiBooking) =>
            b.booking_assets?.map((ba) => ba.asset_id).filter((id): id is string => Boolean(id)) ||
            (b.asset_id ? [b.asset_id] : []),
        )
        .flat(),
    );
  }, [availabilityFrom, availabilityTo, bookings]);

  // Form states for creating new asset
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState(''); // Store the category UUID here ideally, or map it.
  const [newSku, setNewSku] = useState('');
  const [newRate, setNewRate] = useState('');
  const [newReplacement, setNewReplacement] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');

  const resetForm = () => {
    setNewName('');
    setNewCategory('');
    setNewSku('');
    setNewRate('');
    setNewReplacement('');
    setNewImageUrl('');
    setEditingAssetId(null);
    setShowAddForm(false);
  };

  // Handle adding new asset
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const trimmedSku = newSku.trim();
    const trimmedImageUrl = newImageUrl.trim();
    if (!trimmedName || !newCategory || !trimmedSku || !newRate) return;

    const parsedRate = Number(newRate);
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      toast.error('Daily rental rate must be greater than 0.');
      return;
    }

    const parsedReplacement = newReplacement ? Number(newReplacement) : parsedRate * 20;
    if (!Number.isFinite(parsedReplacement) || parsedReplacement < 0) {
      toast.error('Replacement value cannot be negative.');
      return;
    }

    const payload = {
      name: trimmedName,
      sku: trimmedSku,
      category_id: newCategory,
      daily_rate: parsedRate,
      replacement_value: parsedReplacement,
      image_url:
        trimmedImageUrl ||
        'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
    };

    if (editingAssetId) {
      updateAssetMutation.mutate({ id: editingAssetId, ...payload });
    } else {
      createAssetMutation.mutate(payload);
    }
  };

  const isAssetSubmitting = createAssetMutation.isPending || updateAssetMutation.isPending;

  const handleDeleteAsset = (id: string) => {
    setDeletingAssetId(id);
  };

  // Reconcile asset availability against currently active bookings
  const effectiveAssets = React.useMemo(() => {
    const activeRentedAssetIds = new Set<string>();
    bookings.forEach((b: ApiBooking) => {
      if (!isBookingCurrentlyActive(b.status, b.start_date)) return;
      if (b.asset_id) activeRentedAssetIds.add(b.asset_id);
      b.booking_assets?.forEach((ba) => {
        if (ba.asset_id) activeRentedAssetIds.add(ba.asset_id);
        if (ba.assets?.id) activeRentedAssetIds.add(ba.assets.id);
      });
    });

    return assets.map((asset) => {
      if (asset.status === 'Maintenance') return asset;
      if (activeRentedAssetIds.has(asset.id)) {
        return { ...asset, status: 'Rented' as const };
      }
      return asset;
    });
  }, [assets, bookings]);

  // Filter list
  const filteredAssets = effectiveAssets.filter((asset: Asset) => {
    const matchesSearch =
      asset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      asset.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      asset.id.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'All' ? true : asset.status === statusFilter;
    const matchesCategory =
      selectedCategory === 'All Items' ? true : asset.category === selectedCategory;
    const isAvailableByDate = conflictingAssetIds.size === 0 || !conflictingAssetIds.has(asset.id);

    return matchesSearch && matchesStatus && matchesCategory && isAvailableByDate;
  });

  const fleetCounts = React.useMemo(() => {
    let available = 0;
    let rented = 0;
    let maintenance = 0;
    effectiveAssets.forEach((a) => {
      if (a.status === 'Available') available++;
      else if (a.status === 'Rented') rented++;
      else if (a.status === 'Maintenance') maintenance++;
    });
    return {
      all: effectiveAssets.length,
      available,
      rented,
      maintenance,
    };
  }, [effectiveAssets]);

  return (
    <>
      <div className="animate-fadeIn space-y-4 md:space-y-6">
        {/* Conditionally render List vs Add Form */}
        {!showAddForm ? (
          <>
            <PageHeader
              title="Inventory"
              subtitle="Manage and track your full rental equipment."
              hideTitleOnMobile
              actions={
                <div className="hidden shrink-0 md:block">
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

            {/* Availability Check Bar */}
            <AnimatePresence>
              {showAvailabilityCheck && (
                <motion.div
                  ref={availabilityRef}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                  className="overflow-hidden"
                >
                  <div className="bg-surface border-edge relative mb-2 overflow-hidden rounded-2xl border p-5 shadow-sm">
                    <div className="from-brand-accent/10 pointer-events-none absolute top-0 right-0 h-32 w-32 translate-x-1/3 -translate-y-1/3 transform rounded-full bg-linear-to-bl to-transparent blur-2xl" />

                    <button
                      onClick={() => {
                        setShowAvailabilityCheck(false);
                        setAvailabilityFrom('');
                        setAvailabilityTo('');
                      }}
                      className="dark:text-ink-muted dark:hover:text-ink absolute top-4 right-4 z-10 cursor-pointer text-gray-400 transition-colors hover:text-gray-600"
                      title="Close"
                    >
                      <X className="h-5 w-5" />
                    </button>

                    <div className="mb-5 flex items-center gap-3">
                      <div className="bg-brand-tint text-brand flex h-10 w-10 items-center justify-center rounded-full shadow-inner">
                        <Calendar className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-ink text-sm font-bold">Check Asset Availability</h3>
                        <p className="dark:text-ink-muted mt-0.5 text-[11px] font-semibold text-gray-500">
                          Filter out assets that are booked during this period
                        </p>
                      </div>
                    </div>

                    <div className="bg-surface dark:bg-surface-muted border-edge hover:border-brand relative z-10 flex gap-4 rounded-2xl border p-4 shadow-sm transition-colors">
                      <div className="relative flex flex-1 flex-col gap-1">
                        <label className="text-ink-subtle text-[10px] font-bold tracking-wider uppercase">
                          Start Date
                        </label>
                        <div className="text-ink flex items-center gap-2 text-sm font-semibold">
                          <Calendar className="text-brand h-4 w-4" />
                          <span
                            className={
                              availabilityFrom
                                ? ''
                                : 'dark:text-ink-muted font-normal text-gray-400'
                            }
                          >
                            {availabilityFrom
                              ? formatDate(parseLocalDate(availabilityFrom))
                              : 'Select Date'}
                          </span>
                        </div>
                        <input
                          type="date"
                          value={availabilityFrom}
                          onChange={(e) => setAvailabilityFrom(e.target.value)}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        />
                      </div>
                      <div className="bg-edge w-px" />
                      <div className="relative flex flex-1 flex-col gap-1">
                        <label className="text-ink-subtle text-[10px] font-bold tracking-wider uppercase">
                          End Date
                        </label>
                        <div className="text-ink flex items-center gap-2 text-sm font-semibold">
                          <Calendar className="text-brand h-4 w-4" />
                          <span
                            className={
                              availabilityTo ? '' : 'dark:text-ink-muted font-normal text-gray-400'
                            }
                          >
                            {availabilityTo
                              ? formatDate(parseLocalDate(availabilityTo))
                              : 'Select Date'}
                          </span>
                        </div>
                        <input
                          type="date"
                          value={availabilityTo}
                          min={availabilityFrom}
                          onChange={(e) => setAvailabilityTo(e.target.value)}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Search & Inline Date-Availability Toggle */}
            <div className="flex w-full items-center gap-2.5">
              <SearchInput
                value={searchQuery}
                onSearch={setSearchQuery}
                placeholder="Search equipment, IDs, SKUs..."
                className="flex-1"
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
            </div>

            {/* Interactive Slim Fleet Strip (replaces Status Filter popover) */}
            <div className="bg-surface border-edge grid grid-cols-4 items-center gap-1 rounded-2xl border p-1 shadow-xs">
              {[
                { key: 'All', label: 'All', count: fleetCounts.all },
                { key: 'Available', label: 'Avail', count: fleetCounts.available },
                { key: 'Rented', label: 'Rented', count: fleetCounts.rented },
                { key: 'Maintenance', label: 'Maint', count: fleetCounts.maintenance },
              ].map((seg) => {
                const active = statusFilter === seg.key;
                return (
                  <button
                    key={seg.key}
                    type="button"
                    onClick={() => setStatusFilter(seg.key)}
                    className={`flex cursor-pointer items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-brand-tint text-brand shadow-2xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <span>{seg.label}</span>
                    <span
                      className={`tabular-nums ${
                        active ? 'text-brand' : 'text-ink-secondary'
                      }`}
                    >
                      {seg.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Compact Categories Horizontal Scroll */}
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 pb-0.5 md:mx-0 md:px-0">
              <div className="flex w-max items-center gap-1.5">
                {['All Items', ...categories.map((c) => c.name)].map((cat) => (
                  <button
                    key={cat}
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
                  onClick={() => navigate('/categories')}
                  title="Manage Categories"
                  aria-label="Manage Categories"
                  className="bg-surface-subtle text-ink-secondary hover:bg-edge flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Manage</span>
                </button>
              </div>
            </div>

            {/* Inventory List */}
            {isLoadingAssets ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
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
                  filteredAssets.map((asset) => {
                    const totalUnits = effectiveAssets.filter((a) => a.name === asset.name).length;
                    const availableUnits = effectiveAssets.filter(
                      (a) => a.name === asset.name && a.status === 'Available',
                    ).length;

                    return (
                      <motion.div
                        key={asset.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={{ y: -1.5 }}
                        whileTap={{ scale: 0.99 }}
                        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                        onClick={() => navigate(`/inventory/asset/${asset.id}`)}
                        className="bg-surface border-edge hover:border-brand/40 group flex cursor-pointer items-center gap-3.5 rounded-2xl border p-3.5 shadow-sm transition-all hover:shadow-md md:p-4"
                      >
                        <div className="bg-surface-muted h-20 w-20 shrink-0 overflow-hidden rounded-xl md:h-24 md:w-24">
                          <img
                            src={asset.image}
                            alt={asset.name}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            referrerPolicy="no-referrer"
                          />
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-ink group-hover:text-brand line-clamp-1 text-base leading-snug font-bold transition-colors">
                                {asset.name}
                              </h3>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActionAsset(asset);
                                }}
                                aria-label={`Actions for ${asset.name}`}
                                className="text-ink-subtle hover:text-ink hover:bg-surface-muted -mt-1 -mr-1.5 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>
                            </div>

                            <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-ink-muted truncate font-mono">
                                {asset.category} · {asset.sku}
                              </span>
                              {totalUnits > 1 && (
                                <span
                                  className={`shrink-0 font-bold tabular-nums ${
                                    availableUnits === 0
                                      ? 'text-danger'
                                      : 'text-ink-secondary'
                                  }`}
                                >
                                  {availableUnits}/{totalUnits} free
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <StatusBadge status={asset.status} type="asset" />
                              {asset.healthScore < 75 && (
                                <span className="text-warning text-[10px] font-bold tabular-nums">
                                  {asset.healthScore}% hlth
                                </span>
                              )}
                            </div>
                            <span className="text-brand text-sm font-extrabold tabular-nums">
                              {currencySymbol}
                              {asset.rate.toLocaleString('en-IN')}
                              <span className="text-ink-muted text-[11px] font-medium">/day</span>
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            )}

            {/* FAB moved outside the animated container */}
          </>
        ) : (
          /* Add / Edit Asset Page */
          <div className="mx-auto max-w-2xl space-y-4 md:space-y-6">
            <PageHeader
              title={editingAssetId ? 'Edit Asset' : 'Add New Asset'}
              onBack={resetForm}
            />

            <form onSubmit={handleSubmit} className="space-y-4 md:space-y-6">
              {/* Card 1: Equipment Details */}
              <section className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:p-6">
                <div className="border-edge flex items-center gap-2 border-b pb-2.5">
                  <Info className="text-brand h-4 w-4" />
                  <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                    Equipment Details
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input
                    label="Asset Name"
                    type="text"
                    required
                    placeholder="e.g. Sony A7IV"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="md:col-span-2"
                  />
                  <div className="space-y-1.5">
                    <SelectInput
                      label="Category"
                      required
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      placeholder={
                        categories.length === 0 ? 'No categories available' : 'Select Category'
                      }
                      options={categories.map((cat: ApiCategory) => ({
                        value: cat.id,
                        label: cat.name,
                      }))}
                    />
                    {categories.length === 0 && (
                      <button
                        type="button"
                        onClick={() => navigate('/categories?openForm=true')}
                        className="text-brand cursor-pointer text-xs font-semibold hover:underline"
                      >
                        Create Category
                      </button>
                    )}
                  </div>
                  <Input
                    label="Serial Number / SKU"
                    type="text"
                    required
                    placeholder="e.g. SN-8293-XP"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                  />
                </div>
              </section>

              {/* Card 2: Pricing & Image */}
              <section className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:p-6">
                <div className="border-edge flex items-center gap-2 border-b pb-2.5">
                  <Banknote className="text-brand h-4 w-4" />
                  <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                    Pricing &amp; Image
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input
                    label={`Daily Rental Rate (${currencySymbol})`}
                    type="number"
                    min="1"
                    step="any"
                    required
                    placeholder="0.00"
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                  />
                  <Input
                    label={`Replacement Value (${currencySymbol})`}
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Auto (20x daily rate)"
                    value={newReplacement}
                    onChange={(e) => setNewReplacement(e.target.value)}
                  />
                </div>
                <div className="flex items-end gap-3 pt-1">
                  <div className="bg-surface-muted border-edge flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border md:h-12 md:w-12">
                    {newImageUrl ? (
                      <img
                        src={newImageUrl}
                        alt="Asset preview"
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <ImageIcon className="text-ink-muted h-5 w-5" />
                    )}
                  </div>
                  <Input
                    label="Image URL (Optional)"
                    type="url"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="https://... (leave blank for default)"
                    className="flex-1"
                  />
                </div>
              </section>

              {/* Bottom Actions */}
              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={resetForm}
                  className="w-full sm:flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={isAssetSubmitting}
                  disabled={!newName.trim() || !newCategory || !newSku.trim() || !newRate}
                  icon={<PlusCircle className="h-5 w-5" />}
                  className="w-full sm:flex-2"
                >
                  {editingAssetId ? 'Save Changes' : 'Add Asset to Inventory'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Contextual Asset Action Sheet */}
      <Modal
        isOpen={Boolean(actionAsset)}
        onClose={() => setActionAsset(null)}
        title={actionAsset?.name || 'Asset Actions'}
        subtitle={
          actionAsset
            ? `${actionAsset.category} · ${actionAsset.sku} · ${currencySymbol}${actionAsset.rate.toLocaleString('en-IN')}/day`
            : undefined
        }
        size="sm"
      >
        {actionAsset && (
          <div className="space-y-2.5">
            {actionAsset.status !== 'Maintenance' && (
              <button
                type="button"
                onClick={() => {
                  const id = actionAsset.id;
                  setActionAsset(null);
                  navigate(`/bookings?openWizard=true&prefillAssetId=${id}`);
                }}
                className="bg-brand-tint border-brand/25 hover:bg-brand-tint/80 flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors"
              >
                <div className="bg-brand text-brand-contrast flex h-9 w-9 items-center justify-center rounded-xl">
                  <CalendarCheck2 className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="text-ink block text-sm font-bold">Quick Book</span>
                  <span className="text-ink-muted text-xs">Create reservation for this unit</span>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingAssetId(actionAsset.id);
                setNewName(actionAsset.name);
                setNewCategory(actionAsset.categoryId || '');
                setNewSku(actionAsset.sku);
                setNewRate(String(actionAsset.rate));
                setNewReplacement(String(actionAsset.replacementValue));
                setNewImageUrl(actionAsset.image);
                setActionAsset(null);
                setShowAddForm(true);
              }}
              className="bg-surface-field border-edge hover:bg-surface-muted flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors"
            >
              <div className="bg-surface border-edge text-brand flex h-9 w-9 items-center justify-center rounded-xl border">
                <Edit3 className="h-4.5 w-4.5" />
              </div>
              <div>
                <span className="text-ink block text-sm font-bold">Edit Asset</span>
                <span className="text-ink-muted text-xs">Update rate, SKU, or category</span>
              </div>
            </button>

            {actionAsset.status !== 'Rented' && (
              <button
                type="button"
                disabled={toggleMaintenanceMutation.isPending}
                onClick={() =>
                  toggleMaintenanceMutation.mutate({
                    id: actionAsset.id,
                    status: actionAsset.status === 'Maintenance' ? 'Available' : 'Maintenance',
                  })
                }
                className="bg-surface-field border-edge hover:bg-surface-muted flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors disabled:opacity-50"
              >
                <div className="bg-surface border-edge text-brand flex h-9 w-9 items-center justify-center rounded-xl border">
                  {actionAsset.status === 'Maintenance' ? (
                    <CheckCircle className="text-success h-4.5 w-4.5" />
                  ) : (
                    <Wrench className="text-warning h-4.5 w-4.5" />
                  )}
                </div>
                <div>
                  <span className="text-ink block text-sm font-bold">
                    {actionAsset.status === 'Maintenance'
                      ? 'Mark Available'
                      : 'Set Under Maintenance'}
                  </span>
                  <span className="text-ink-muted text-xs">
                    {actionAsset.status === 'Maintenance'
                      ? 'Return equipment to bookable fleet'
                      : 'Temporarily pause new bookings'}
                  </span>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const id = actionAsset.id;
                setActionAsset(null);
                handleDeleteAsset(id);
              }}
              className="border-danger/20 bg-red-50/70 hover:bg-red-100/70 dark:bg-red-950/40 dark:hover:bg-red-950/60 flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors"
            >
              <div className="text-danger flex h-9 w-9 items-center justify-center rounded-xl bg-white/80 dark:bg-red-950/60">
                <Trash2 className="h-4.5 w-4.5" />
              </div>
              <div>
                <span className="text-danger block text-sm font-bold">Delete Asset</span>
                <span className="text-ink-muted text-xs">Permanently remove from inventory</span>
              </div>
            </button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingAssetId)}
        onClose={() => setDeletingAssetId(null)}
        onConfirm={() => deletingAssetId && deleteAssetMutation.mutate(deletingAssetId)}
        title="Delete Asset"
        message="Are you sure you want to delete this asset? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        loading={deleteAssetMutation.isPending}
      />

      {!showAddForm && (
        <motion.button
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
