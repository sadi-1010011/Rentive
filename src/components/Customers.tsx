import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Mail, MessageCircle, Phone, Plus, Users } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { QueryErrorState, ServerWakeBanner } from '@/components/shared';
import {
  Button,
  EmptyState,
  FileUploadButton,
  Input,
  LoadMoreFooter,
  Modal,
  PageHeader,
  PaginationBar,
  SearchInput,
  SelectInput,
  Skeleton,
  SkeletonCard,
  Textarea,
} from '@/components/ui';
import {
  CUSTOMER_TIER_STYLES,
  DEFAULT_AVATAR,
  DEFAULT_PAGE_SIZE,
  KYC_STATUS_STYLES,
  getCustomerDetailsRoute,
} from '@/constants';
import {
  useBookingsQuery,
  useCreateCustomerMutation,
  useInfiniteCustomersQuery,
  usePaginatedCustomersQuery,
} from '@/hooks/queries';
import { useIsMobileViewport } from '@/hooks/useIsMobileViewport';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { toast } from '@/hooks/useToast';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { buildCustomerStatsMap, emptyCustomerBookingStats } from '@/lib/domain';
import { getPrivateDocumentDisplayName, isValidPrivateDocumentPath } from '@/lib/storage';
import { formatCurrency, getCurrencySymbol } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { CustomerTier } from '@/types';

const TIER_FILTERS = ['All', 'VIP Gold', 'Premium', 'Standard'] as const;
const TIER_OPTIONS = [
  { value: 'Standard', label: 'Standard' },
  { value: 'Premium', label: 'Premium' },
  { value: 'VIP Gold', label: 'VIP Gold' },
] as const;

export default function Customers() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);
  const isMobile = useIsMobileViewport();

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<string>('All');
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(searchParams.get('openAddModal') === 'true');

  useEffect(() => {
    if (searchParams.get('openAddModal') === 'true') {
      setShowAddModal(true);
      const next = new URLSearchParams(searchParams);
      next.delete('openAddModal');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [searchQuery, tierFilter]);

  const desktopQuery = usePaginatedCustomersQuery({
    page,
    limit: DEFAULT_PAGE_SIZE,
    search: searchQuery,
    tier: tierFilter,
    enabled: !isMobile,
  });

  const mobileQuery = useInfiniteCustomersQuery({
    limit: DEFAULT_PAGE_SIZE,
    search: searchQuery,
    tier: tierFilter,
    enabled: isMobile,
  });

  const bookingsQuery = useBookingsQuery();
  const { data: bookings = [] } = bookingsQuery;
  const createCustomerMutation = useCreateCustomerMutation();

  const customers = isMobile ? mobileQuery.data?.items || [] : desktopQuery.data?.items || [];
  const isLoading = isMobile ? mobileQuery.isLoading : desktopQuery.isLoading;
  const activeQuery = isMobile ? mobileQuery : desktopQuery;
  const isCustomersSlow = useSlowLoading(isLoading, {
    isRetrying: activeQuery.failureCount > 0,
  });
  const totalFiltered = isMobile
    ? mobileQuery.data?.total ?? 0
    : desktopQuery.data?.meta?.total ?? 0;
  const totalPages = desktopQuery.data?.meta?.totalPages ?? 1;
  const summary = (isMobile ? mobileQuery.data?.summary : desktopQuery.data?.summary) || {
    total: 0,
    vipCount: 0,
    verifiedCount: 0,
  };

  // Add Customer form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [tier, setTier] = useState<CustomerTier>('Standard');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [idDocUrl, setIdDocUrl] = useState('');

  const statsByCustomer = useMemo(() => buildCustomerStatsMap(bookings), [bookings]);

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setTier('Standard');
    setDob('');
    setAddress('');
    setNotes('');
    setAvatarUrl('');
    setIdDocUrl('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Customer name is required.');
      return;
    }
    const trimmedDoc = idDocUrl.trim();
    if (trimmedDoc && !isValidPrivateDocumentPath(trimmedDoc)) {
      toast.error('Private ID documents must be uploaded files (JPEG, PNG, WebP, or PDF), not URLs.');
      return;
    }

    try {
      await createCustomerMutation.mutateAsync({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        tier,
        dob: dob || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
        avatar_url: avatarUrl.trim() || DEFAULT_AVATAR,
        kyc_status: 'Pending',
        id_url: trimmedDoc || null,
      });
      toast.success('Customer added!');
      resetForm();
      setShowAddModal(false);
    } catch {
      // Error toast handled by mutation
    }
  };

  return (
    <div className="animate-fadeIn space-y-5 md:space-y-6">
      <PageHeader
        title="Customers"
        subtitle="Manage client profiles, tiers, KYC documents, and rental history."
        hideTitleOnMobile
        className="hidden md:flex"
        actions={
          <Button
            variant="primary"
            size="md"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => setShowAddModal(true)}
          >
            Add Customer
          </Button>
        }
      />

      {/* Compact Summary Strip (server-side accurate across all pages) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-surface border-edge flex flex-col justify-between rounded-2xl border p-3.5 shadow-xs md:p-4">
          <p className="text-ink-muted text-[10px] font-bold tracking-normal uppercase sm:tracking-wider">
            Total Clients
          </p>
          {isLoading ? (
            <Skeleton className="mt-1 h-7 w-12 rounded-lg md:h-8" />
          ) : (
            <p className="text-ink mt-1 text-xl font-bold tabular-nums md:text-2xl">
              {activeQuery.isError ? '—' : summary.total}
            </p>
          )}
        </div>
        <div className="bg-surface border-edge flex flex-col justify-between rounded-2xl border p-3.5 shadow-xs md:p-4">
          <p className="text-ink-muted text-[10px] font-bold tracking-normal uppercase sm:tracking-wider">
            VIP Gold
          </p>
          {isLoading ? (
            <Skeleton className="mt-1 h-7 w-12 rounded-lg md:h-8" />
          ) : (
            <p className="text-brand-text mt-1 text-xl font-bold tabular-nums md:text-2xl">
              {activeQuery.isError ? '—' : summary.vipCount}
            </p>
          )}
        </div>
        <div className="bg-surface border-edge flex flex-col justify-between rounded-2xl border p-3.5 shadow-xs md:p-4">
          <p className="text-ink-muted text-[10px] font-bold tracking-normal uppercase sm:tracking-wider">
            KYC Verified
          </p>
          {isLoading ? (
            <Skeleton className="mt-1 h-7 w-12 rounded-lg md:h-8" />
          ) : (
            <p className="text-success mt-1 text-xl font-bold tabular-nums md:text-2xl">
              {activeQuery.isError ? '—' : summary.verifiedCount}
            </p>
          )}
        </div>
      </div>

      {/* Search & Tier Filter Chips */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SearchInput
          value={searchQuery}
          onSearch={setSearchQuery}
          placeholder="Search name, email, or phone..."
          className="w-full md:w-80"
        />
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {TIER_FILTERS.map((t) => {
            const active = tierFilter === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTierFilter(t)}
                className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-brand text-brand-contrast border-brand'
                    : 'bg-surface border-edge text-ink-secondary hover:text-ink'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </div>

      {/* Customer Cards Grid */}
      {isLoading ? (
        <div className="space-y-4">
          {isCustomersSlow && <ServerWakeBanner retryCount={activeQuery.failureCount} />}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <div className="hidden xl:block">
              <SkeletonCard />
            </div>
          </div>
        </div>
      ) : activeQuery.isError ? (
        <QueryErrorState
          title="Could not load customers"
          description="We ran into a problem fetching your customer list. Please try again."
          isRetrying={activeQuery.isFetching}
          onRetry={() => void activeQuery.refetch()}
        />
      ) : summary.total === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers yet"
          description="Add your first rental client to track bookings, KYC documents, and lifetime spend."
          actionLabel="Add First Customer"
          onAction={() => setShowAddModal(true)}
          className="bg-surface border-edge-strong rounded-2xl border border-dashed"
        />
      ) : customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching customers"
          description="Try clearing your search query or switching tier filters."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearchQuery('');
            setTierFilter('All');
          }}
          className="bg-surface border-edge-strong rounded-2xl border border-dashed"
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {customers.map((customer, index) => {
              const stats = statsByCustomer[customer.id] || emptyCustomerBookingStats();
              const tierStyle = CUSTOMER_TIER_STYLES[customer.tier] || CUSTOMER_TIER_STYLES.Standard;
              const kycStyle =
                KYC_STATUS_STYLES[customer.kycStatus || 'Pending'] || KYC_STATUS_STYLES.Pending;
              const phoneDigits = customer.phone.replace(/\D/g, '');

              return (
                <motion.div
                  key={customer.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.22,
                    delay: Math.min((index % DEFAULT_PAGE_SIZE) * 0.025, 0.16),
                    ease: EASE_OUT_EXPO,
                  }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => navigate(getCustomerDetailsRoute(customer.id))}
                  className="bg-surface border-edge group hover:border-brand/40 flex cursor-pointer flex-col justify-between rounded-2xl border p-4 shadow-sm transition-[border-color,box-shadow] duration-150 hover:shadow-md"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={customer.avatar || DEFAULT_AVATAR}
                          alt={customer.name}
                          loading="lazy"
                          decoding="async"
                          className="border-edge h-11 w-11 shrink-0 rounded-full border object-cover"
                        />
                        <div className="min-w-0">
                          <h3
                            title={customer.name}
                            className="text-ink group-hover:text-brand truncate text-sm font-bold transition-colors"
                          >
                            {customer.name}
                          </h3>
                          <p className="text-ink-muted truncate text-[11px]">
                            {customer.email || 'No email'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="text-ink-faint group-hover:text-brand mt-1 h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${tierStyle.bg} ${tierStyle.text}`}
                      >
                        {customer.tier}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${kycStyle.bg} ${kycStyle.text}`}
                      >
                        KYC: {customer.kycStatus || 'Pending'}
                      </span>
                      {stats.activeCount > 0 && (
                        <span className="bg-brand-tint text-brand-text border-brand/30 rounded-full border px-2 py-0.5 text-[10px] font-bold">
                          {stats.activeCount} Active
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="border-edge mt-4 flex items-center justify-between gap-2 border-t pt-3">
                    <div
                      className="min-w-0 text-xs"
                      title={
                        bookingsQuery.isLoading || bookingsQuery.isError
                          ? undefined
                          : `Total Billed: ${formatCurrency(stats.totalBilled, currencySymbol)} · ${stats.bookingCount} booking${stats.bookingCount === 1 ? '' : 's'}${
                              stats.cancelledCount > 0
                                ? ` · ${stats.cancelledCount} cancelled excluded${
                                    stats.cancelledCollected > 0
                                      ? ` (${formatCurrency(stats.cancelledCollected, currencySymbol)} collected)`
                                      : ''
                                  }`
                                : ''
                            }`
                      }
                    >
                      <span className="text-ink-muted block text-[10px] uppercase">Collected</span>
                      {bookingsQuery.isLoading ? (
                        <Skeleton className="mt-1 h-4 w-14 rounded" />
                      ) : bookingsQuery.isError ? (
                        <span className="text-ink-muted font-bold tabular-nums">—</span>
                      ) : (
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-ink font-bold tabular-nums">
                            {formatCurrency(stats.collected, currencySymbol)}
                          </span>
                          {stats.outstanding > 0 && (
                            <span className="text-danger text-[10.5px] font-semibold tabular-nums">
                              Due {formatCurrency(stats.outstanding, currencySymbol)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div
                      className="flex shrink-0 items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {phoneDigits && (
                        <>
                          <a
                            href={`tel:${customer.phone}`}
                            aria-label={`Call ${customer.name}`}
                            className="border-edge hover:bg-surface-muted text-ink-secondary flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors sm:h-8 sm:w-8"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href={`https://wa.me/${phoneDigits}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`WhatsApp ${customer.name}`}
                            className="border-edge text-success hover:bg-success-tint flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors sm:h-8 sm:w-8"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        </>
                      )}
                      {customer.email && (
                        <a
                          href={`mailto:${customer.email}`}
                          aria-label={`Email ${customer.name}`}
                          className="border-edge hover:bg-surface-muted text-ink-secondary flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors sm:h-8 sm:w-8"
                        >
                          <Mail className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {isMobile ? (
            <LoadMoreFooter
              loadedCount={customers.length}
              total={totalFiltered}
              hasMore={Boolean(mobileQuery.data?.hasMore)}
              isLoadingMore={mobileQuery.isFetchingNextPage}
              onLoadMore={() => mobileQuery.fetchNextPage()}
              autoLoad
              label="customers"
            />
          ) : (
            <PaginationBar
              page={page}
              totalPages={totalPages}
              total={totalFiltered}
              limit={DEFAULT_PAGE_SIZE}
              isFetching={desktopQuery.isFetching}
              onPageChange={(nextPage) => {
                setPage(nextPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </>
      )}

      {/* Add Customer Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          resetForm();
        }}
        title="Add New Customer"
        subtitle="Create a client profile with optional KYC upload."
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              required
              placeholder="e.g. Arjun Menon"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <SelectInput
              label="Customer Tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as CustomerTier)}
              options={TIER_OPTIONS}
            />
            <Input
              label="Email"
              type="email"
              placeholder="client@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Phone / WhatsApp"
              type="tel"
              placeholder="+91 ..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Date of Birth (Optional)"
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
            />
            <Input
              label="Address (Optional)"
              placeholder="City, Street..."
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-end gap-2.5 sm:flex-nowrap">
            <Input
              label="Profile Photo (Optional)"
              type="url"
              placeholder="Upload or paste URL..."
              className="min-w-0 flex-1"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
            />
            <FileUploadButton bucket="avatars" label="Upload" onUploaded={setAvatarUrl} />
          </div>

          <div className="space-y-1.5">
            <span className="text-ink-muted ml-0.5 block text-[11px] font-bold tracking-wider uppercase">
              ID Proof / KYC Document (Optional · Upload Only)
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <FileUploadButton
                bucket="customer-documents"
                label={idDocUrl ? 'Replace ID File' : 'Upload ID File'}
                onUploaded={setIdDocUrl}
              />
              {idDocUrl ? (
                <div className="bg-surface-field border-edge flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs">
                  <span className="text-ink truncate font-medium">
                    {getPrivateDocumentDisplayName(idDocUrl)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIdDocUrl('')}
                    className="text-danger shrink-0 cursor-pointer font-bold hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <span className="text-ink-muted text-xs">No file uploaded.</span>
              )}
            </div>
            <p className="text-ink-muted text-[11px]">
              Private encrypted upload (JPEG, PNG, WebP, or PDF up to 10 MB). External URLs are not accepted.
            </p>
          </div>

          <Textarea
            label="Internal Notes (Optional)"
            rows={2}
            placeholder="Preferred pickup times, referral source, notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setShowAddModal(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={createCustomerMutation.isPending}>
              Save Customer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
