import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { getBookingLedger } from '@/api/mappers';
import { formatShopRange } from '@/lib/domain';
import { ServerWakeBanner } from '@/components/shared';
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  FileUploadButton,
  Input,
  LoadMoreFooter,
  PageHeader,
  SelectInput,
  SkeletonCard,
  StatusBadge,
  Tabs,
  Textarea,
} from '@/components/ui';
import {
  CUSTOMER_TIER_STYLES,
  DEFAULT_AVATAR,
  KYC_STATUS_STYLES,
  ROUTES,
} from '@/constants';
import {
  useAddCustomerDocumentMutation,
  useCustomerDocumentsQuery,
  useCustomerQuery,
  useDeleteCustomerDocumentMutation,
  useDeleteCustomerMutation,
  useInfiniteBookingsQuery,
  useUpdateCustomerDocumentStatusMutation,
  useUpdateCustomerMutation,
} from '@/hooks/queries';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { toast } from '@/hooks/useToast';
import { DEMO_READ_ONLY_MESSAGE, isDemoSessionActive } from '@/lib/demoSession';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { computeCustomerBookingStats } from '@/lib/domain';
import { getPrivateDocumentDisplayName, isValidPrivateDocumentPath } from '@/lib/storage';
import { formatCurrency, getCurrencySymbol } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { CustomerTier } from '@/types';

const TIER_OPTIONS = [
  { value: 'Standard', label: 'Standard' },
  { value: 'Premium', label: 'Premium' },
  { value: 'VIP Gold', label: 'VIP Gold' },
] as const;

const KYC_OPTIONS = [
  { value: 'Pending', label: 'Pending' },
  { value: 'Verified', label: 'Verified' },
  { value: 'Rejected', label: 'Rejected' },
] as const;

const DOC_TYPE_OPTIONS = [
  { value: 'Identity Document', label: 'Identity Document' },
  { value: 'Aadhaar / National ID', label: 'Aadhaar / National ID' },
  { value: 'Passport', label: 'Passport' },
  { value: 'Driving License', label: 'Driving License' },
  { value: 'Address Proof', label: 'Address Proof' },
  { value: 'Business License', label: 'Business License' },
] as const;

export default function CustomerDetails() {
  const { customerId } = useParams<{ customerId: string }>();
  const navigate = useNavigate();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);

  const customerQuery = useCustomerQuery(customerId);
  const { data: customer, isLoading } = customerQuery;
  const isSlow = useSlowLoading(isLoading, { isRetrying: customerQuery.failureCount > 0 });
  const { data: documents = [], isLoading: isLoadingDocs } = useCustomerDocumentsQuery(customerId);
  const customerBookingsQuery = useInfiniteBookingsQuery({
    customerId,
    limit: 12,
    enabled: Boolean(customerId),
  });
  const customerBookings = useMemo(
    () => customerBookingsQuery.data?.items ?? [],
    [customerBookingsQuery.data?.items],
  );
  const bookingsTotal = customerBookingsQuery.data?.total ?? 0;

  const updateCustomerMutation = useUpdateCustomerMutation();
  const deleteCustomerMutation = useDeleteCustomerMutation();
  const addDocMutation = useAddCustomerDocumentMutation(customerId || '');
  const updateDocStatusMutation = useUpdateCustomerDocumentStatusMutation(customerId || '');
  const deleteDocMutation = useDeleteCustomerDocumentMutation(customerId || '');

  const [activeTab, setActiveTab] = useState('Bookings');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // New document state
  const [docType, setDocType] = useState('Identity Document');
  const [docUrl, setDocUrl] = useState('');

  // Editable profile fields
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editTier, setEditTier] = useState<CustomerTier>('Standard');
  const [editKyc, setEditKyc] = useState('Pending');
  const [editDob, setEditDob] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editAvatar, setEditAvatar] = useState('');

  useEffect(() => {
    if (!customer) return;
    setEditName(customer.name);
    setEditEmail(customer.email);
    setEditPhone(customer.phone);
    setEditTier(customer.tier);
    setEditKyc(customer.kycStatus || 'Pending');
    setEditDob(customer.dob || '');
    setEditAddress(customer.address || '');
    setEditNotes(customer.notes || '');
    setEditAvatar(customer.avatar || '');
  }, [customer]);

  const lifetimeStats = useMemo(
    () => computeCustomerBookingStats(customerBookings),
    [customerBookings],
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !editName.trim()) return;
    try {
      await updateCustomerMutation.mutateAsync({
        id: customerId,
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
        tier: editTier,
        kyc_status: editKyc,
        dob: editDob || null,
        address: editAddress.trim() || null,
        notes: editNotes.trim() || null,
        avatar_url: editAvatar.trim() || DEFAULT_AVATAR,
      });
    } catch {
      // Handled by mutation
    }
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = docUrl.trim();
    if (!trimmed) {
      toast.error('Please upload an ID document file first.');
      return;
    }
    if (!isValidPrivateDocumentPath(trimmed)) {
      toast.error('Private ID documents must be uploaded files (JPEG, PNG, WebP, or PDF), not URLs.');
      setDocUrl('');
      return;
    }
    try {
      await addDocMutation.mutateAsync({
        document_type: docType,
        document_url: trimmed,
      });
      setDocUrl('');
    } catch {
      // Handled by mutation
    }
  };

  const handleDeleteCustomer = async () => {
    if (!customerId) return;
    try {
      await deleteCustomerMutation.mutateAsync(customerId);
      navigate(ROUTES.CUSTOMERS);
    } catch {
      // Handled by mutation
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader title="Customer Profile" backTo={ROUTES.CUSTOMERS} />
        {isSlow && <ServerWakeBanner retryCount={customerQuery.failureCount} />}
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="animate-fadeIn space-y-4 py-12 text-center">
        <p className="text-ink-muted text-sm">Customer not found.</p>
        <Button variant="secondary" onClick={() => navigate(ROUTES.CUSTOMERS)}>
          Back to Customers
        </Button>
      </div>
    );
  }

  const tierStyle = CUSTOMER_TIER_STYLES[customer.tier] || CUSTOMER_TIER_STYLES.Standard;
  const kycStyle = KYC_STATUS_STYLES[customer.kycStatus || 'Pending'] || KYC_STATUS_STYLES.Pending;
  const phoneDigits = customer.phone.replace(/\D/g, '');

  return (
    <div className="animate-fadeIn space-y-5 pb-20 md:space-y-6">
      <PageHeader
        title={customer.name}
        subtitle={customer.email || customer.phone || 'Customer Profile'}
        backTo={ROUTES.CUSTOMERS}
        actions={
          <div className="flex items-center gap-2">
            {phoneDigits && (
              <a
                href={`https://wa.me/${phoneDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                if (user?.isDemo || isDemoSessionActive()) {
                  toast.info(DEMO_READ_ONLY_MESSAGE);
                  return;
                }
                navigate(`${ROUTES.BOOKINGS}?openWizard=true&customerId=${customer.id}`);
              }}
            >
              New Booking
            </Button>
          </div>
        }
      />

      {/* Profile Header Card + KPIs */}
      <Card>
        <CardContent className="flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
          <div className="flex min-w-0 items-center gap-4">
            <img
              src={customer.avatar || DEFAULT_AVATAR}
              alt={customer.name}
              className="border-edge h-16 w-16 shrink-0 rounded-full border object-cover"
            />
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tierStyle.bg} ${tierStyle.text}`}
                >
                  {customer.tier}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${kycStyle.bg} ${kycStyle.text}`}
                >
                  KYC: {customer.kycStatus || 'Pending'}
                </span>
              </div>
              <div className="text-ink-secondary flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                {customer.phone && (
                  <a href={`tel:${customer.phone}`} className="inline-flex items-center gap-1 hover:text-ink">
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    {customer.phone}
                  </a>
                )}
                {customer.email && (
                  <a
                    href={`mailto:${customer.email}`}
                    className="inline-flex min-w-0 items-center gap-1 break-all hover:text-ink"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    {customer.email}
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
              <div className="min-w-0">
                <p className="text-ink-muted text-[10px] font-bold uppercase">Total Billed</p>
                <p className="text-ink truncate text-sm font-bold tabular-nums sm:text-base md:text-lg">
                  {formatCurrency(lifetimeStats.totalBilled, currencySymbol)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-ink-muted text-[10px] font-bold uppercase">Collected</p>
                <p className="text-ink truncate text-sm font-bold tabular-nums sm:text-base md:text-lg">
                  {formatCurrency(lifetimeStats.collected, currencySymbol)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-ink-muted text-[10px] font-bold uppercase">Outstanding</p>
                <p className="text-danger truncate text-sm font-bold tabular-nums sm:text-base md:text-lg">
                  {formatCurrency(lifetimeStats.outstanding, currencySymbol)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-ink-muted text-[10px] font-bold uppercase">Rentals</p>
                <p className="text-brand-text truncate text-sm font-bold tabular-nums sm:text-base md:text-lg">
                  {lifetimeStats.bookingCount}
                </p>
              </div>
            </div>
            {(lifetimeStats.cancelledCount > 0 || lifetimeStats.cancelledCollected > 0 || lifetimeStats.overpaid > 0) && (
              <p className="text-ink-muted text-[11px] tabular-nums">
                {[
                  lifetimeStats.cancelledCount > 0
                    ? `Cancelled (${lifetimeStats.cancelledCount}) excluded${
                        lifetimeStats.cancelledCollected > 0
                          ? ` · ${formatCurrency(lifetimeStats.cancelledCollected, currencySymbol)} collected on cancelled`
                          : ''
                      }${
                        lifetimeStats.cancelledBilled > 0
                          ? ` · ${formatCurrency(lifetimeStats.cancelledBilled, currencySymbol)} billed on cancelled`
                          : ''
                      }`
                    : null,
                  lifetimeStats.overpaid > 0
                    ? `Overpaid credit: ${formatCurrency(lifetimeStats.overpaid, currencySymbol)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs
        variant="underline"
        layoutId="customerDetailsTabs"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'Bookings', label: `Bookings (${customerBookings.length})` },
          { value: 'Documents', label: `KYC Docs (${documents.length})` },
          { value: 'Profile', label: 'Edit Profile' },
        ]}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
        >
          {/* Tab 1: Bookings History */}
          {activeTab === 'Bookings' && (
        <div className="space-y-3">
          {customerBookingsQuery.isError ? (
            <EmptyState
              icon={CalendarCheck2}
              title="Could not load bookings"
              description="We ran into a problem fetching this customer's bookings. Please try again."
              actionLabel="Retry"
              onAction={() => void customerBookingsQuery.refetch()}
              className="bg-surface border-edge-strong rounded-2xl border border-dashed"
            />
          ) : customerBookings.length === 0 ? (
            <EmptyState
              icon={CalendarCheck2}
              title="No bookings yet"
              description="Bookings created for this customer will appear here."
              actionLabel="Create Booking"
              onAction={() => {
                if (user?.isDemo || isDemoSessionActive()) {
                  toast.info(DEMO_READ_ONLY_MESSAGE);
                  return;
                }
                navigate(`${ROUTES.BOOKINGS}?openWizard=true&customerId=${customer.id}`);
              }}
              className="bg-surface border-edge-strong rounded-2xl border border-dashed"
            />
          ) : (
            <>
              {customerBookings.map((booking) => {
                const ledger = getBookingLedger(booking);
                return (
                <div
                  key={booking.id}
                  onClick={() => navigate(`${ROUTES.BOOKINGS}?bookingId=${booking.id}`)}
                  className="bg-surface border-edge hover:border-brand/40 flex cursor-pointer flex-col gap-3 rounded-2xl border p-4 shadow-xs transition-all sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-ink truncate text-sm font-bold">
                        {booking.assetName}
                      </span>
                      <StatusBadge status={booking.status} type="booking" />
                    </div>
                    <p className="text-ink-muted text-xs tabular-nums">
                      {formatShopRange(
                        booking.pickupAt || booking.rawStartDate || booking.startDate,
                        booking.returnAt || booking.rawEndDate || booking.endDate,
                        booking.bookingTimezone,
                      )}{' '}
                      · {booking.deliveryType}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div
                      className="text-left sm:text-right"
                      title={`Total Billed: ${formatCurrency(ledger.totalCharged, currencySymbol)}`}
                    >
                      <p className="text-ink text-sm font-bold tabular-nums">
                        {formatCurrency(ledger.collected, currencySymbol)}
                      </p>
                      <p className="text-ink-muted text-[11px] tabular-nums">
                        {booking.status === 'Cancelled'
                          ? 'Cancelled (excluded)'
                          : ledger.amountDue > 0
                            ? `Outstanding: ${formatCurrency(ledger.amountDue, currencySymbol)}`
                            : 'Settled'}
                      </p>
                    </div>
                    <ExternalLink className="text-ink-faint h-4 w-4 shrink-0" />
                  </div>
                </div>
                );
              })}
              <LoadMoreFooter
                loadedCount={customerBookings.length}
                total={bookingsTotal}
                hasMore={Boolean(customerBookingsQuery.data?.hasMore)}
                isLoadingMore={customerBookingsQuery.isFetchingNextPage}
                onLoadMore={() => customerBookingsQuery.fetchNextPage()}
                label="bookings"
              />
            </>
          )}
        </div>
      )}

      {/* Tab 2: KYC Documents */}
      {activeTab === 'Documents' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 md:p-5">
              <form onSubmit={handleAddDoc} className="space-y-3">
                <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                  Add KYC Document
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <SelectInput
                    label="Document Type"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    options={DOC_TYPE_OPTIONS}
                  />
                  <div className="space-y-1.5 sm:col-span-2">
                    <span className="text-ink-muted ml-0.5 block text-[11px] font-bold tracking-wider uppercase">
                      Private ID File (Upload Only)
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <FileUploadButton
                        bucket="customer-documents"
                        label={docUrl ? 'Replace File' : 'Upload ID File'}
                        onUploaded={setDocUrl}
                      />
                      {docUrl ? (
                        <div className="bg-surface-field border-edge flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs">
                          <span className="text-ink truncate font-medium">
                            {getPrivateDocumentDisplayName(docUrl)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setDocUrl('')}
                            className="text-danger shrink-0 cursor-pointer font-bold hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <span className="text-ink-muted text-xs">No file uploaded yet.</span>
                      )}
                    </div>
                    <p className="text-ink-muted text-[11px]">
                      JPEG, PNG, WebP, or PDF up to 10 MB. External URLs are not accepted.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={addDocMutation.isPending}
                  >
                    Save Document
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {isLoadingDocs ? (
            <SkeletonCard />
          ) : documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents uploaded"
              description="Upload an ID proof, passport, or license to verify this customer."
              className="bg-surface border-edge-strong rounded-2xl border border-dashed"
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {documents.map((doc) => {
                const st = KYC_STATUS_STYLES[doc.verificationStatus] || KYC_STATUS_STYLES.Pending;
                const openUrl = doc.signedUrl || doc.documentUrl;
                return (
                  <div
                    key={doc.id}
                    className="bg-surface border-edge flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="bg-brand-tint text-brand flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                          {doc.verificationStatus === 'Verified' ? (
                            <ShieldCheck className="h-5 w-5" />
                          ) : doc.verificationStatus === 'Rejected' ? (
                            <ShieldAlert className="text-danger h-5 w-5" />
                          ) : (
                            <FileText className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-ink truncate text-sm font-bold">{doc.documentType}</p>
                          <span
                            className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${st.bg} ${st.text}`}
                          >
                            {doc.verificationStatus}
                          </span>
                        </div>
                      </div>

                      {openUrl && /^https?:\/\//i.test(openUrl) && (
                        <a
                          href={openUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="border-edge hover:bg-surface-muted text-ink inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold"
                        >
                          View
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    <div className="border-edge flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateDocStatusMutation.mutate({ docId: doc.id, status: 'Verified' })
                          }
                          className="bg-success-tint text-success border-success-border hover:bg-success-tint/80 inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDocStatusMutation.mutate({ docId: doc.id, status: 'Rejected' })
                          }
                          className="bg-danger-tint text-danger border-danger-border hover:bg-danger-tint/80 inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteDocMutation.mutate(doc.id)}
                        className="text-danger hover:bg-danger-tint cursor-pointer rounded-lg p-1.5"
                        aria-label="Delete document"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Edit Profile */}
      {activeTab === 'Profile' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 md:p-6">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                  <SelectInput
                    label="Customer Tier"
                    value={editTier}
                    onChange={(e) => setEditTier(e.target.value as CustomerTier)}
                    options={TIER_OPTIONS}
                  />
                  <Input
                    label="Email"
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                  />
                  <Input
                    label="Phone / WhatsApp"
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                  />
                  <SelectInput
                    label="KYC Status"
                    value={editKyc}
                    onChange={(e) => setEditKyc(e.target.value)}
                    options={KYC_OPTIONS}
                  />
                  <Input
                    label="Date of Birth"
                    type="date"
                    value={editDob}
                    onChange={(e) => setEditDob(e.target.value)}
                  />
                  <Input
                    label="Address"
                    className="sm:col-span-2"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-end gap-2.5 sm:flex-nowrap">
                  <Input
                    label="Avatar URL"
                    type="url"
                    className="min-w-0 flex-1"
                    value={editAvatar}
                    onChange={(e) => setEditAvatar(e.target.value)}
                  />
                  <FileUploadButton bucket="avatars" label="Upload" onUploaded={setEditAvatar} />
                </div>

                <Textarea
                  label="Notes"
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
                  <Button
                    type="button"
                    variant="danger"
                    icon={<Trash2 className="h-4 w-4" />}
                    onClick={() => setShowDeleteConfirm(true)}
                  >
                    Delete Customer
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={updateCustomerMutation.isPending}
                  >
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
        </motion.div>
      </AnimatePresence>

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteCustomer}
        title="Delete Customer?"
        message={`This will permanently remove ${customer.name} and their KYC records.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
