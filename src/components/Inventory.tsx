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
import type {
  ApiAsset,
  ApiBooking,
  ApiCategory,
  CreateAssetPayload,
  UpdateAssetPayload,
} from '@/types/api';
import {
  SlidersHorizontal,
  MoreVertical,
  Trash2,
  Edit3,
  Plus,
  Info,
  Image as ImageIcon,
  DollarSign,
  PlusCircle,
  FolderPlus,
  Calendar,
  X,
  Layers,
} from 'lucide-react';
import {
  PageHeader,
  SearchInput,
  StatusBadge,
  EmptyState,
  ConfirmDialog,
  Button,
  SkeletonCard,
} from '@/components/ui';
import { toast } from '@/hooks/useToast';
import { EASE_OUT_EXPO } from '@/lib/motion';

export default function Inventory() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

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
      resetForm();
    },
  });

  const updateAssetMutation = useMutation({
    mutationFn: ({ id, ...updated }: UpdateAssetPayload) => api.put(`/assets/${id}`, updated),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      resetForm();
    },
  });

  const deleteAssetMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/assets/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      toast.success('Asset deleted from inventory');
      setDeletingAssetId(null);
    },
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get('category') || 'All Items',
  );
  const [showAddForm, setShowAddForm] = useState(searchParams.get('openAddForm') === 'true');
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);
  const [swipedAssetId, setSwipedAssetId] = useState<string | null>(null);
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('statusFilter') || 'All');

  const [showAvailabilityCheck, setShowAvailabilityCheck] = useState(
    searchParams.get('checkAvailability') === 'true',
  );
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
    const start = new Date(availabilityFrom).getTime();
    const end = new Date(availabilityTo).getTime();

    if (start > end) return new Set();

    return new Set(
      bookings
        .filter((b: ApiBooking) => b.status !== 'Completed' && b.status !== 'Cancelled')
        .filter((b: ApiBooking) => {
          const bStart = new Date(b.start_date).getTime();
          const bEnd = new Date(b.end_date).getTime();
          return bStart <= end && bEnd >= start;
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
    if (!newName || !newCategory || !newSku || !newRate) return;

    const payload = {
      name: newName,
      sku: newSku,
      category_id: newCategory,
      daily_rate: Number(newRate),
      replacement_value: Number(newReplacement) || Number(newRate) * 20,
      image_url:
        newImageUrl ||
        'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
    };

    if (editingAssetId) {
      updateAssetMutation.mutate({ id: editingAssetId, ...payload });
    } else {
      createAssetMutation.mutate(payload);
    }
  };

  const handleDeleteAsset = (id: string) => {
    setDeletingAssetId(id);
  };

  // Filter list
  const filteredAssets = assets.filter((asset: Asset) => {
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

  return (
    <>
      <div className="animate-fadeIn space-y-6">
        {/* Conditionally render List vs Add Form */}
        {!showAddForm ? (
          <>
            <PageHeader
              title="Inventory"
              subtitle="Manage and track your full rental equipment."
              hideTitleOnMobile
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
                              ? new Date(availabilityFrom).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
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
                              ? new Date(availabilityTo).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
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

            {/* Search & Filter Controls */}
            <div className="flex w-full gap-3">
              <SearchInput
                value={searchQuery}
                onSearch={setSearchQuery}
                placeholder="Search equipment, IDs, SKUs..."
                className="flex-1"
              />
              <div className="relative">
                <button
                  onClick={() => setShowFilterPopup(!showFilterPopup)}
                  className={`border-edge-strong dark:border-edge h-11 rounded-xl border px-4 ${showFilterPopup || statusFilter !== 'All' ? 'bg-surface-muted dark:bg-surface-subtle' : 'bg-surface'} text-ink hover:bg-surface-muted relative flex cursor-pointer items-center justify-center gap-1 shadow-sm transition-colors`}
                  title="Filters"
                >
                  <SlidersHorizontal className="h-5 w-5" />
                  {statusFilter !== 'All' && (
                    <span className="bg-brand text-brand-contrast absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold shadow-sm">
                      1
                    </span>
                  )}
                </button>

                {showFilterPopup && (
                  <div className="bg-surface border-edge animate-slideUp absolute top-14 right-0 z-20 w-48 rounded-xl border p-4 shadow-xl">
                    <h3 className="text-ink mb-3 text-sm font-bold">Filter by Status</h3>
                    <div className="space-y-3">
                      {['All', 'Available', 'Rented', 'Maintenance'].map((status) => (
                        <label key={status} className="flex cursor-pointer items-center gap-2">
                          <input
                            type="radio"
                            name="statusFilter"
                            value={status}
                            checked={statusFilter === status}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="accent-brand h-4 w-4"
                          />
                          <span className="text-ink-secondary text-sm">{status}</span>
                        </label>
                      ))}
                    </div>
                    <div className="border-edge mt-4 flex justify-end border-t pt-3">
                      <button
                        onClick={() => {
                          setStatusFilter('All');
                          setShowFilterPopup(false);
                        }}
                        className="text-brand cursor-pointer text-xs font-semibold hover:underline"
                      >
                        Clear Filter
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Categories Horizontal Scroll */}
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
              <div className="flex w-max items-center gap-2">
                {['All Items', ...categories.map((c) => c.name)].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`h-10 cursor-pointer rounded-full px-5 text-xs font-semibold tracking-wide transition-all ${
                      selectedCategory === cat
                        ? 'bg-brand-accent text-[#554300] shadow-sm'
                        : 'bg-surface border-edge-strong dark:border-edge text-ink-secondary hover:bg-surface-muted border'
                    } whitespace-nowrap`}
                  >
                    {cat}
                  </button>
                ))}
                <button
                  onClick={() => navigate('/categories')}
                  className="bg-surface-subtle text-ink-secondary dark:hover:bg-edge-strong flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap transition-colors hover:bg-[#e3e2e0]"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  Manage Categories
                </button>
              </div>
            </div>

            {/* Inventory List */}
            {isLoadingAssets ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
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
                    }}
                    className="bg-surface border-edge-strong col-span-full rounded-2xl border border-dashed"
                  />
                ) : (
                  filteredAssets.map((asset) => {
                    const totalUnits = assets.filter((a) => a.name === asset.name).length;
                    const availableUnits = assets.filter(
                      (a) => a.name === asset.name && a.status === 'Available',
                    ).length;

                    return (
                      <div
                        key={asset.id}
                        className="bg-surface border-edge group relative overflow-hidden rounded-2xl border shadow-sm"
                      >
                        {/* Slide actions behind */}
                        <div className="bg-surface-muted absolute inset-0 z-0 flex justify-end">
                          <button
                            onClick={() => {
                              setEditingAssetId(asset.id);
                              setNewName(asset.name);
                              setNewCategory(asset.categoryId || '');
                              setNewSku(asset.sku);
                              setNewRate(String(asset.rate));
                              setNewReplacement(String(asset.replacementValue));
                              setNewImageUrl(asset.image);
                              setShowAddForm(true);
                            }}
                            className="dark:bg-surface-subtle text-ink hover:bg-edge-strong dark:hover:bg-edge-strong flex w-20 cursor-pointer flex-col items-center justify-center gap-1 bg-[#e3e2e0] transition-colors"
                          >
                            <Edit3 className="h-5 w-5" />
                            <span className="text-[10px] font-bold uppercase">Edit</span>
                          </button>
                          <button
                            onClick={() => handleDeleteAsset(asset.id)}
                            className="flex w-20 cursor-pointer flex-col items-center justify-center gap-1 bg-[#ffdad6] text-[#93000a] transition-colors hover:bg-red-200 dark:bg-red-950/70 dark:text-red-300 dark:hover:bg-red-900/70"
                          >
                            <Trash2 className="h-5 w-5" />
                            <span className="text-[10px] font-bold uppercase">Delete</span>
                          </button>
                        </div>

                        {/* Swipe Content */}
                        <div
                          className={`bg-surface relative z-10 flex gap-4 p-4 transition-transform duration-300 ${
                            swipedAssetId === asset.id ? '-translate-x-40' : 'translate-x-0'
                          }`}
                        >
                          <div
                            className="bg-surface-muted h-24 w-24 shrink-0 cursor-pointer overflow-hidden rounded-lg"
                            onClick={() => navigate(`/inventory/asset/${asset.id}`)}
                          >
                            <img
                              src={asset.image}
                              alt={asset.name}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              referrerPolicy="no-referrer"
                            />
                          </div>

                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div>
                              <div className="mb-1 flex items-start justify-between gap-2">
                                <h3
                                  className="text-ink hover:text-brand line-clamp-1 cursor-pointer text-lg leading-tight font-semibold"
                                  onClick={() => navigate(`/inventory/asset/${asset.id}`)}
                                >
                                  {asset.name}
                                </h3>
                                <button
                                  onClick={() =>
                                    setSwipedAssetId((prev) =>
                                      prev === asset.id ? null : asset.id,
                                    )
                                  }
                                  className="text-ink-subtle hover:text-ink cursor-pointer"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                              </div>
                              <p className="text-ink-subtle mb-2 font-mono text-xs">
                                ID: {asset.sku}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge status={asset.status} type="asset" />
                                <span className="bg-surface-muted dark:bg-surface-subtle text-ink-subtle dark:text-ink-secondary inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold">
                                  Health: {asset.healthScore}%
                                </span>
                              </div>

                              <div
                                className={`flex shrink-0 items-center gap-1 ${availableUnits === 0 ? 'text-red-600 dark:text-red-400' : 'text-brand'}`}
                              >
                                <Layers className="h-4 w-4" />
                                <span className="text-xs font-bold">
                                  {availableUnits}/{totalUnits}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* FAB moved outside the animated container */}
          </>
        ) : (
          /* Add New Asset Page */
          <div className="mx-auto max-w-2xl space-y-8">
            <PageHeader
              title={editingAssetId ? 'Edit Asset' : 'Add New Asset'}
              onBack={resetForm}
            />

            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Section 1: Basic Information */}
              <section className="space-y-4">
                <div className="mb-2 flex items-center gap-2">
                  <Info className="text-brand h-5 w-5" />
                  <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                    Basic Information
                  </h2>
                </div>
                <div className="bg-surface border-edge grid grid-cols-1 gap-6 rounded-2xl border p-6 shadow-sm md:grid-cols-2">
                  <div className="col-span-1 space-y-1 md:col-span-2">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Asset Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sony A7IV"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="border-edge-strong dark:border-edge focus:ring-brand focus:border-brand dark:bg-surface-field text-ink w-full rounded-xl border bg-transparent px-4 py-3 text-sm transition-all focus:ring-1"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Category
                    </label>
                    <select
                      required
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="border-edge-strong dark:border-edge focus:ring-brand focus:border-brand bg-surface dark:bg-surface-muted text-ink h-11 w-full rounded-xl border px-4 py-3 text-sm transition-all focus:ring-1"
                    >
                      {categories.length === 0 ? (
                        <option value="" disabled>
                          No categories available - Please create one first
                        </option>
                      ) : (
                        <option value="">Select Category</option>
                      )}
                      {categories.map((cat: ApiCategory) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Serial Number / SKU
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. SN-8293-XP"
                      value={newSku}
                      onChange={(e) => setNewSku(e.target.value)}
                      className="border-edge-strong dark:border-edge focus:ring-brand focus:border-brand dark:bg-surface-field text-ink w-full rounded-xl border bg-transparent px-4 py-3 text-sm transition-all focus:ring-1"
                    />
                  </div>
                </div>
              </section>

              {/* Section 2: Asset Visuals */}
              <section className="space-y-4">
                <div className="mb-2 flex items-center gap-2">
                  <ImageIcon className="text-brand h-5 w-5" />
                  <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                    Asset Visuals
                  </h2>
                </div>
                <div className="bg-surface border-edge space-y-4 rounded-2xl border p-6 shadow-sm">
                  <div className="border-edge-strong hover:border-brand group bg-surface-muted relative flex aspect-21/9 w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-all">
                    <input
                      type="text"
                      placeholder="Enter image URL or use default..."
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      className="border-edge-strong bg-surface/90 text-ink focus:border-brand absolute inset-x-4 bottom-4 z-10 rounded-lg border px-3 py-2 text-xs backdrop-blur-sm outline-none"
                    />
                    {newImageUrl ? (
                      <div
                        className="absolute inset-0 bg-contain bg-center bg-no-repeat"
                        style={{ backgroundImage: `url(${newImageUrl})` }}
                      />
                    ) : (
                      <div className="flex flex-col items-center p-4 text-center">
                        <ImageIcon className="text-ink-subtle group-hover:text-brand mb-2 h-10 w-10 transition-colors" />
                        <p className="text-ink-subtle dark:text-ink-secondary group-hover:text-brand text-sm font-medium transition-colors">
                          Tap to upload high-res image
                        </p>
                        <p className="text-ink-muted mt-1 text-xs">
                          Supports standard image URLs (PNG, JPG)
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Section 3: Financials */}
              <section className="space-y-4">
                <div className="mb-2 flex items-center gap-2">
                  <DollarSign className="text-brand h-5 w-5" />
                  <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                    Financials
                  </h2>
                </div>
                <div className="bg-surface border-edge grid grid-cols-1 gap-6 rounded-2xl border p-6 shadow-sm md:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Daily Rental Rate
                    </label>
                    <div className="relative">
                      <span className="text-ink-secondary dark:text-ink-muted absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold">
                        ₹
                      </span>
                      <input
                        type="number"
                        required
                        placeholder="0.00"
                        value={newRate}
                        onChange={(e) => setNewRate(e.target.value)}
                        className="border-edge-strong dark:border-edge focus:ring-brand focus:border-brand dark:bg-surface-field text-ink w-full rounded-xl border bg-transparent py-3 pr-4 pl-8 text-sm transition-all focus:ring-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Replacement Value
                    </label>
                    <div className="relative">
                      <span className="text-ink-secondary dark:text-ink-muted absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold">
                        ₹
                      </span>
                      <input
                        type="number"
                        placeholder="0.00"
                        value={newReplacement}
                        onChange={(e) => setNewReplacement(e.target.value)}
                        className="border-edge-strong dark:border-edge focus:ring-brand focus:border-brand dark:bg-surface-field text-ink w-full rounded-xl border bg-transparent py-3 pr-4 pl-8 text-sm transition-all focus:ring-1"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Bottom Actions */}
              <div className="flex gap-4 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={resetForm}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  icon={<PlusCircle className="h-5 w-5" />}
                  className="flex-2"
                >
                  {editingAssetId ? 'Save Changes' : 'Add Asset to Inventory'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>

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
          className="bg-brand hover:bg-brand-hover text-brand-contrast fixed right-4 bottom-24 z-30 flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl shadow-xl transition-colors md:right-8 md:bottom-8"
          title="Add Asset"
          aria-label="Add Asset"
        >
          <Plus className="h-7 w-7" />
        </motion.button>
      )}
    </>
  );
}
