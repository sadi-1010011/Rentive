/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Calendar as CalendarIcon,
  ArrowLeft,
  X,
  UserPlus,
  CheckCircle,
  Truck,
  Store,
  Shield,
  ArrowRight,
  Mail,
  Phone,
  Check,
  Info,
  Plus,
  MessageCircle,
  FileText,
  CheckCircle2,
  Download,
  CalendarDays,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { Booking, Customer, Asset, CustomerTier } from '@/types';
import type {
  ApiAsset,
  ApiBooking,
  ApiBookingAsset,
  CreateBookingPayload,
  CreateCustomerPayload,
  UpdateBookingPayload,
} from '@/types/api';
import { getErrorMessage } from '@/types/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { downloadInvoice } from '@/utils/pdfGenerator';
import { useAppStore } from '@/store/useAppStore';
import { toast } from '@/hooks/useToast';
import {
  PageHeader,
  SearchInput,
  StatusBadge,
  EmptyState,
  Tabs,
  Button,
  SkeletonCard,
} from '@/components/ui';
import { EASE_OUT_EXPO } from '@/lib/motion';

export default function Bookings() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAppStore();

  const { data: bookings = [], isLoading: isLoadingBookings } = useQuery<
    ApiBooking[],
    Error,
    Booking[]
  >({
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
        status: b.status,
        details: b.notes || '',
        total: b.total_amount || 0,
        subtotal: b.subtotal || 0,
        discount: b.discount || 0,
        advancePaid: b.advance_paid || 0,
        securityDeposit: b.security_deposit || 0,
        paymentMethod: b.payment_method || null,
        discountType: b.discount_type || null,
        discountValue: b.discount_value || null,
        deliveryType: b.delivery_type || 'Pickup',
        insuranceType: b.insurance_type || 'None',
        rentedAssets:
          b.booking_assets?.map((ba: ApiBookingAsset) => ({
            id: ba.assets?.id,
            name: ba.assets?.name || 'Asset',
            rate: ba.assets?.daily_rate || 0,
          })) || [],
        cancellationReason: b.cancellation_reason || undefined,
      })),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: async () => {
      const { data } = await api.get('/customers');
      return data;
    },
  });

  const { data: assets = [] } = useQuery({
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

  const createCustomerMutation = useMutation({
    mutationFn: (newCustomer: CreateCustomerPayload) => api.post('/customers', newCustomer),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customers'] }),
  });

  const createBookingMutation = useMutation({
    mutationFn: (newBooking: CreateBookingPayload) => api.post('/bookings', newBooking),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Booking created successfully!');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to create booking.'));
    },
  });

  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: UpdateBookingPayload }) => {
      return api.put(`/bookings/${id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      setViewingBooking(null);
      setShowCancelConfirm(false);
      setCancelReason('');
    },
  });

  const initialSubView = {
    openWizard: searchParams.get('openWizard') === 'true',
    openCustomerForm: searchParams.get('openCustomerForm') === 'true',
    prefillAssetId: searchParams.get('prefillAssetId') || searchParams.get('assetId'),
  };

  // Navigation states
  const [activeTab, setActiveTab] = useState<'Upcoming' | 'Active' | 'Completed' | 'Drafts'>(
    'Upcoming',
  );
  const [isTabTransitioning, setIsTabTransitioning] = useState(false);

  const handleTabChange = (tab: typeof activeTab) => {
    if (tab === activeTab) return;
    setIsTabTransitioning(true);
    // Brief fade-out, then switch content and fade-in
    setTimeout(() => {
      setActiveTab(tab);
      // Allow a frame for the DOM to update before fading in
      requestAnimationFrame(() => setIsTabTransitioning(false));
    }, 150);
  };
  const [searchQuery, setSearchQuery] = useState('');

  // Wizard States
  const [showWizard, setShowWizard] = useState(initialSubView?.openWizard || false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);

  // Sub-forms states
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(
    initialSubView?.openCustomerForm || false,
  );

  const customerFormRef = useRef<HTMLDivElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showCustomerForm && customerFormRef.current) {
      setTimeout(() => {
        customerFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [showCustomerForm]);

  useEffect(() => {
    if (showCalendarPicker) {
      document.body.style.overflow = 'hidden';
      if (calendarRef.current) {
        setTimeout(() => {
          calendarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
    };
  }, [showCalendarPicker]);

  const wizardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showWizard && wizardRef.current) {
      setTimeout(() => {
        wizardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [showWizard]);

  // Wizard selections
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(customers[0] || null);
  const [selectedAssets, setSelectedAssets] = useState<Asset[]>(() => {
    if (initialSubView.prefillAssetId) {
      const asset = assets.find((a: Asset) => a.id === initialSubView.prefillAssetId);
      if (asset) return [asset];
    }
    return assets.length > 0 ? [assets[0]] : [];
  });

  useEffect(() => {
    if (!selectedCustomer && customers.length > 0) {
      setSelectedCustomer(customers[0]);
    }
  }, [customers, selectedCustomer]);

  useEffect(() => {
    if (selectedAssets.length === 0 && assets.length > 0) {
      if (initialSubView.prefillAssetId) {
        const asset = assets.find((a: Asset) => a.id === initialSubView.prefillAssetId);
        if (asset) {
          setSelectedAssets([asset]);
          return;
        }
      }
      setSelectedAssets([assets[0]]);
    }
  }, [assets, selectedAssets.length, initialSubView.prefillAssetId]);
  const [currentMonthView, setCurrentMonthView] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [startDate, setStartDate] = useState(() => {
    return (
      searchParams.get('startDate') ||
      new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    );
  });
  const [endDate, setEndDate] = useState(() => {
    if (searchParams.get('endDate')) return searchParams.get('endDate')!;
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  });
  const [isSelectingEndDate, setIsSelectingEndDate] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'Delivery' | 'Pickup'>('Delivery');
  const [insuranceType] = useState<'Premium' | 'Basic' | 'None'>('None');
  const [assetSearchQuery, setAssetSearchQuery] = useState('');
  const [advanceCollected, setAdvanceCollected] = useState('');
  const [depositCollected, setDepositCollected] = useState('500');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank'>('UPI');
  const [discountType, setDiscountType] = useState<'Percentage' | 'Rupees'>('Rupees');
  const [discountValue, setDiscountValue] = useState('');

  // Cancellation States
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [showSuccessScreen, setShowSuccessScreen] = useState(false);
  const [lastCreatedBookingIds, setLastCreatedBookingIds] = useState<string[]>([]);
  const [viewingBooking, setViewingBooking] = useState<Booking | null>(null);

  // New Customer Form states
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustDob, setNewCustDob] = useState('');
  const [newCustTier, setNewCustTier] = useState<'Standard' | 'Premium' | 'VIP Gold'>('Standard');
  const [newCustIdUrl, setNewCustIdUrl] = useState('');

  // Filter regular bookings list
  const filteredBookings = bookings.filter((b: Booking) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      b.id.toLowerCase().includes(query) ||
      b.customerName.toLowerCase().includes(query) ||
      b.customerEmail.toLowerCase().includes(query) ||
      b.assetName.toLowerCase().includes(query) ||
      b.rentedAssets?.some((asset) => asset.name.toLowerCase().includes(query));

    if (!matchesSearch) return false;

    if (activeTab === 'Upcoming') {
      return b.status === 'Ready for Pickup' || b.status === 'Overdue Payment';
    }
    if (activeTab === 'Active') {
      return b.status === 'Out for Delivery' || b.status === 'Active';
    }
    if (activeTab === 'Drafts') {
      return b.status === 'Draft';
    }
    return b.status === 'Completed' || b.status === 'Cancelled';
  });

  // Handle adding customer
  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName || !newCustEmail) return;

    const newCust = {
      name: newCustName,
      email: newCustEmail,
      phone: newCustPhone || '+1 (555) 000-0000',
      tier: newCustTier,
      dob: newCustDob,
      avatar_url:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuDZ-QNSbU7zsrjDUfOIDTLY8PKHHR_Ugng3szzCxAmrc_H0Zp-3bUU4YpgNo4XEY3pByPzrR7jGjmyBIJoG0Fvm0JTZrvFsgyc-bhYbCz-3obwRMeX5gUDNPBat18xytZudURSNUg9WYwLCgEMYHiwAXn3Z2qRPoswVv5hzT4k59d0O3vT8URLtyoucfikm0ezq8-ESsB18MXvB6VjESHH9gadfWECpElTL9CO2QL7aYbubQRy1INc9',
      kyc_status: newCustTier === 'VIP Gold' ? 'Verified' : 'Pending',
      id_url: newCustIdUrl,
    };

    createCustomerMutation.mutate(newCust, {
      onSuccess: (data) => {
        setSelectedCustomer(data.data); // Pre-select
        setShowCustomerForm(false);
        // Clear forms
        setNewCustName('');
        setNewCustEmail('');
        setNewCustPhone('');
        setNewCustDob('');
      },
    });
  };

  // Handle creating booking
  const handleConfirmBooking = (isDraft: boolean = false) => {
    if (!selectedCustomer || selectedAssets.length === 0) return;

    const days = getDuration();
    let totalSubtotal = 0;
    let totalInsurance = 0;

    const assetIds = selectedAssets.map((asset) => {
      const itemSub = asset.rate * days;
      totalSubtotal += itemSub;
      totalInsurance +=
        insuranceType === 'Premium' ? 25 * days : insuranceType === 'Basic' ? 10 * days : 0;
      return asset.id;
    });

    const deliveryFee = deliveryType === 'Delivery' ? 50 : 0;
    const itemDiscount = getDiscountAmount(totalSubtotal);
    const itemTotal = totalSubtotal + deliveryFee + totalInsurance - itemDiscount;

    const newBooking: CreateBookingPayload = {
      customer_id: selectedCustomer.id,
      asset_ids: assetIds,
      start_date: new Date(startDate).toISOString(),
      end_date: new Date(endDate).toISOString(),
      status: isDraft ? 'Draft' : 'Ready for Pickup',
      total_amount: Math.max(0, itemTotal),
      delivery_type: deliveryType,
      insurance_type: insuranceType,
      subtotal: totalSubtotal,
      discount: itemDiscount,
      discount_type: discountType,
      discount_value: parseFloat(discountValue) || 0,
      advance_paid: parseFloat(advanceCollected) || 0,
      security_deposit: parseFloat(depositCollected) || 0,
      payment_method:
        (parseFloat(advanceCollected) || 0) > 0 || (parseFloat(depositCollected) || 0) > 0
          ? paymentMethod
          : null,
      notes:
        specialInstructions ||
        (isDraft
          ? 'Draft saved.'
          : 'Self-checkout pending. Completed booking details compiled successfully.'),
    };

    createBookingMutation.mutate(newBooking, {
      onSuccess: (data) => {
        setLastCreatedBookingIds([data.data.id]);
        setShowWizard(false);
        setShowSuccessScreen(true);
      },
    });
  };

  const handleDownloadInvoice = (booking: Booking) => {
    downloadInvoice(booking, user?.businessName || 'Rentive', user?.currency || 'INR');
  };

  // Helper pricing
  const getDuration = () => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 1;
    const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, diffDays);
  };

  const getDiscountAmount = (subtotal: number) => {
    const val = parseFloat(discountValue) || 0;
    if (discountType === 'Percentage') {
      return (subtotal * val) / 100;
    }
    return val;
  };

  const handleIssueItem = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    const nextStatus = booking.deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';
    updateBookingMutation.mutate({
      id: booking.id,
      updates: { status: nextStatus },
    });
  };

  const handleCompleteDraft = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    updateBookingMutation.mutate({
      id: booking.id,
      updates: { status: 'Ready for Pickup' },
    });
  };

  const handleCancelBooking = () => {
    if (!viewingBooking || !cancelReason.trim()) return;
    updateBookingMutation.mutate({
      id: viewingBooking.id,
      updates: { status: 'Cancelled', cancellation_reason: cancelReason.trim() },
    });
  };

  const calculateTotal = () => {
    const dailyRate = selectedAssets.reduce((sum, a) => sum + a.rate, 0);
    const days = getDuration();
    const subtotal = dailyRate * days;
    const deliveryFee = deliveryType === 'Delivery' ? 50 : 0;
    const insuranceFee =
      insuranceType === 'Premium'
        ? 25 * days * selectedAssets.length
        : insuranceType === 'Basic'
          ? 10 * days * selectedAssets.length
          : 0;

    let total = subtotal + deliveryFee + insuranceFee;
    total -= getDiscountAmount(subtotal);
    return Math.max(0, total);
  };

  return (
    <>
      <div className="animate-fadeIn space-y-6">
        {/* 1. Main Bookings Dashboard Grid */}
        {!showWizard && !showCustomerForm && !showCalendarPicker && !showSuccessScreen && (
          <>
            <PageHeader
              title="Bookings"
              subtitle="Manage your property and asset reservations."
              hideTitleOnMobile
              actions={
                <SearchInput
                  value={searchQuery}
                  onSearch={setSearchQuery}
                  placeholder="Search bookings, ID, assets..."
                  className="w-full sm:w-72"
                />
              }
            />

            {/* Segmented Control */}
            <Tabs
              layoutId="bookingsTabPill"
              value={activeTab}
              onChange={handleTabChange}
              options={[
                { value: 'Upcoming', label: 'Upcoming' },
                { value: 'Active', label: 'Active' },
                { value: 'Completed', label: 'Completed' },
                { value: 'Drafts', label: 'Drafts' },
              ]}
            />

            {/* Bookings Lists */}
            {isLoadingBookings ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 gap-5 transition-all duration-300 ease-out md:grid-cols-2 lg:grid-cols-3 ${isTabTransitioning ? 'translate-y-2 opacity-0' : 'translate-y-0 opacity-100'}`}
              >
                {filteredBookings.length === 0 ? (
                  <EmptyState
                    icon={CalendarIcon}
                    title="No bookings found"
                    description="No reservations match the current filter in this section."
                    actionLabel="Create Booking"
                    onAction={() => setShowWizard(true)}
                    className="bg-surface border-edge-strong col-span-full rounded-2xl border border-dashed"
                  />
                ) : (
                  filteredBookings.map((booking: Booking) => (
                    <motion.div
                      key={booking.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                      className="bg-surface border-edge hover:border-edge-strong flex flex-col overflow-hidden rounded-2xl border shadow-sm transition-all hover:shadow-md"
                    >
                      <div className="border-edge bg-surface-alt flex items-center justify-between border-b p-4">
                        <div className="flex min-w-0 items-center gap-3">
                          {booking.customerAvatar ? (
                            <img
                              src={booking.customerAvatar}
                              alt={booking.customerName}
                              className="h-8 w-8 shrink-0 rounded-full object-cover shadow-sm"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="text-ink flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e4e2e1] text-xs font-bold uppercase">
                              {booking.customerName
                                .split(' ')
                                .map((n: string) => n[0])
                                .join('')}
                            </div>
                          )}
                          <span className="text-ink truncate text-sm font-semibold">
                            {booking.customerName}
                          </span>
                        </div>
                        <StatusBadge status={booking.status} type="booking" />
                      </div>
                      <div className="grow space-y-3 p-5">
                        <h3 className="text-ink text-lg leading-snug font-semibold">
                          {booking.assetName}
                        </h3>
                        <div className="text-ink-subtle flex items-center gap-2 text-xs font-medium">
                          <CalendarDays className="text-brand h-4 w-4" />
                          <span>
                            {booking.startDate} - {booking.endDate}
                          </span>
                        </div>
                        <p className="text-ink-subtle line-clamp-2 text-xs leading-relaxed">
                          {booking.details}
                        </p>
                      </div>
                      <div className="bg-surface-muted flex items-center justify-between gap-2 p-4">
                        <span className="text-ink text-xs font-bold tabular-nums">
                          Est. Total: ₹{booking.total}
                        </span>
                        <div className="flex gap-2">
                          {booking.status === 'Draft' && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={(e) => handleCompleteDraft(e, booking)}
                              disabled={updateBookingMutation.isPending}
                            >
                              Complete
                            </Button>
                          )}
                          {booking.status === 'Ready for Pickup' && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={(e) => handleIssueItem(e, booking)}
                              disabled={updateBookingMutation.isPending}
                            >
                              Issue Item
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setViewingBooking(booking)}
                          >
                            View Details
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            )}
          </>
        )}

        {/* 2. Create Booking Wizard Container */}
        {showWizard && (
          <div ref={wizardRef} className="mx-auto max-w-2xl space-y-6 pt-4">
            {/* Header */}
            <header className="border-edge flex items-center justify-between md:border-b md:py-4">
              <button
                onClick={() => {
                  if (wizardStep > 1) setWizardStep((wizardStep - 1) as 1 | 2 | 3 | 4);
                  else setShowWizard(false);
                }}
                className="hover:bg-surface-subtle text-brand -ml-2 flex items-center justify-center rounded-full p-2 transition-colors"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-ink text-xl font-bold">New Booking</h1>
              <button
                onClick={() => setShowWizard(false)}
                className="hover:bg-surface-subtle text-ink-subtle flex items-center justify-center rounded-full p-2 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            {/* Stepper progress indicator bar */}
            <div className="bg-surface-muted border-edge rounded-xl border p-4">
              <div className="relative mx-auto flex max-w-sm items-center justify-between text-center">
                <div className="bg-edge-strong absolute top-4 right-6 left-6 z-0 h-0.5">
                  <div
                    className="bg-brand h-full transition-all duration-300"
                    style={{ width: `${(wizardStep - 1) * 33.33}%` }}
                  ></div>
                </div>

                <div className="bg-surface-muted relative z-10 flex flex-col items-center gap-1.5 px-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${wizardStep >= 1 ? 'bg-brand text-brand-contrast shadow-sm' : 'text-ink-subtle bg-[#e3e2e0]'}`}
                  >
                    1
                  </div>
                  <span
                    className={`text-[10px] font-bold tracking-wider uppercase ${wizardStep >= 1 ? 'text-brand' : 'dark:text-ink-muted text-gray-400'}`}
                  >
                    Customer
                  </span>
                </div>
                <div className="bg-surface-muted relative z-10 flex flex-col items-center gap-1.5 px-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${wizardStep >= 2 ? 'bg-brand text-brand-contrast shadow-sm' : 'text-ink-subtle bg-[#e3e2e0]'}`}
                  >
                    2
                  </div>
                  <span
                    className={`text-[10px] font-bold tracking-wider uppercase ${wizardStep >= 2 ? 'text-brand' : 'dark:text-ink-muted text-gray-400'}`}
                  >
                    Items
                  </span>
                </div>
                <div className="bg-surface-muted relative z-10 flex flex-col items-center gap-1.5 px-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${wizardStep >= 3 ? 'bg-brand text-brand-contrast shadow-sm' : 'text-ink-subtle bg-[#e3e2e0]'}`}
                  >
                    3
                  </div>
                  <span
                    className={`text-[10px] font-bold tracking-wider uppercase ${wizardStep >= 3 ? 'text-brand' : 'dark:text-ink-muted text-gray-400'}`}
                  >
                    Details
                  </span>
                </div>
                <div className="bg-surface-muted relative z-10 flex flex-col items-center gap-1.5 px-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${wizardStep >= 4 ? 'bg-brand text-brand-contrast shadow-sm' : 'text-ink-subtle bg-[#e3e2e0]'}`}
                  >
                    4
                  </div>
                  <span
                    className={`text-[10px] font-bold tracking-wider uppercase ${wizardStep >= 4 ? 'text-brand' : 'dark:text-ink-muted text-gray-400'}`}
                  >
                    Review
                  </span>
                </div>
              </div>
            </div>

            {/* STEP 1: Select Customer */}
            {wizardStep === 1 && (
              <div className="animate-fadeIn space-y-6">
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="dark:text-ink-muted absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-gray-500" />
                    <input
                      type="text"
                      placeholder="Search recent customer roster..."
                      className="bg-surface border-edge-strong focus:border-brand focus:ring-brand h-12 w-full rounded-xl border pr-4 pl-10 text-sm outline-none focus:ring-1"
                    />
                  </div>
                  <button
                    onClick={() => setShowCustomerForm(true)}
                    className="border-brand text-brand hover:bg-brand-tint bg-surface flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-bold"
                  >
                    <UserPlus className="h-5 w-5" />
                    Create New Customer Profile
                  </button>
                </div>

                <div className="space-y-3">
                  <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                    Recent Customers
                  </h3>

                  {customers.map((cust: Customer) => {
                    const isSelected = selectedCustomer?.id === cust.id;
                    return (
                      <div
                        key={cust.id}
                        onClick={() => setSelectedCustomer(cust)}
                        className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 shadow-sm transition-all ${
                          isSelected
                            ? 'border-brand bg-brand-tint'
                            : 'border-edge bg-surface hover:border-edge-strong'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              cust.avatar ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(cust.name || 'C')}&background=F3F4F6&color=4B5563`
                            }
                            alt={cust.name}
                            className="h-12 w-12 rounded-full border-2 border-white object-cover shadow-sm"
                            referrerPolicy="no-referrer"
                          />
                          <div>
                            <h4 className="text-ink text-sm font-bold">{cust.name}</h4>
                            <p className="text-ink-subtle text-xs">{cust.email}</p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold tracking-wider uppercase ${
                              cust.tier === 'VIP Gold'
                                ? 'bg-[#ffe088] text-[#554300]'
                                : cust.tier === 'Premium'
                                  ? 'bg-[#e4e2e1] text-[#1b1c1c]'
                                  : 'bg-surface-muted text-ink-subtle'
                            }`}
                          >
                            {cust.tier}
                          </span>
                          {isSelected && <Check className="text-brand h-4 w-4 font-bold" />}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Sticky Action Footer */}
                <div className="border-edge border-t pt-6">
                  <button
                    onClick={() => setWizardStep(2)}
                    disabled={!selectedCustomer}
                    className="bg-brand hover:bg-brand-hover text-brand-contrast flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold shadow-sm transition-all disabled:bg-gray-200 dark:disabled:bg-stone-700"
                  >
                    Continue to Items <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Select Items */}
            {wizardStep === 2 && (
              <div className="animate-fadeIn space-y-6">
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="dark:text-ink-muted absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-gray-500" />
                    <input
                      type="text"
                      value={assetSearchQuery}
                      onChange={(e) => setAssetSearchQuery(e.target.value)}
                      placeholder="Search equipment category catalog..."
                      className="bg-surface border-edge-strong h-12 w-full rounded-xl border pr-4 pl-10 text-sm outline-none"
                    />
                  </div>
                </div>

                {/* Asset Grid Selection */}
                <div className="grid grid-cols-2 gap-4">
                  {Object.values(
                    assets.reduce(
                      (
                        acc: Record<string, Asset & { quantity: number; availableAssets: Asset[] }>,
                        asset: Asset,
                      ) => {
                        if (!acc[asset.name])
                          acc[asset.name] = { ...asset, quantity: 0, availableAssets: [] };
                        if (asset.status === 'Available') {
                          acc[asset.name].quantity += 1;
                          acc[asset.name].availableAssets.push(asset);
                        }
                        return acc;
                      },
                      {} as Record<string, Asset & { quantity: number; availableAssets: Asset[] }>,
                    ),
                  )
                    .filter((group) => {
                      const isSelected = selectedAssets.some((a) => a.name === group.name);
                      const matchesSearch =
                        group.name.toLowerCase().includes(assetSearchQuery.toLowerCase()) ||
                        group.category.toLowerCase().includes(assetSearchQuery.toLowerCase());
                      return matchesSearch || isSelected;
                    })
                    .map((group) => {
                      const selectedCount = selectedAssets.filter(
                        (a) => a.name === group.name,
                      ).length;
                      const isSelected = selectedCount > 0;
                      const isUnavailable = group.quantity === 0;

                      return (
                        <div
                          key={group.id}
                          onClick={() => {
                            if (isUnavailable) return;
                            if (selectedCount < group.quantity) {
                              const unselected = group.availableAssets.find(
                                (a: Asset) => !selectedAssets.some((sa: Asset) => sa.id === a.id),
                              );
                              if (unselected) setSelectedAssets((prev) => [...prev, unselected]);
                            }
                          }}
                          className={`bg-surface relative overflow-hidden rounded-2xl border shadow-sm transition-all ${
                            isUnavailable
                              ? 'cursor-not-allowed opacity-50 grayscale'
                              : `cursor-pointer ${isSelected ? 'border-brand scale-[1.01] border-2' : 'border-edge hover:border-edge-strong'}`
                          }`}
                        >
                          {/* Checkbox / Quantity indicator */}
                          <div className="absolute top-2 right-2 z-20">
                            {isSelected ? (
                              <div
                                className="bg-surface border-brand flex items-center overflow-hidden rounded-lg border shadow-md"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  onClick={() => {
                                    setSelectedAssets((prev) => {
                                      const index = prev.findIndex((a) => a.name === group.name);
                                      if (index !== -1) {
                                        const next = [...prev];
                                        next.splice(index, 1);
                                        return next;
                                      }
                                      return prev;
                                    });
                                  }}
                                  className="hover:bg-surface-subtle text-brand px-2.5 py-1.5 font-bold transition-colors"
                                >
                                  -
                                </button>
                                <span className="text-ink px-2 text-sm font-bold">
                                  {selectedCount}
                                </span>
                                <button
                                  onClick={() => {
                                    if (selectedCount < group.quantity) {
                                      const unselected = group.availableAssets.find(
                                        (a: Asset) =>
                                          !selectedAssets.some((sa: Asset) => sa.id === a.id),
                                      );
                                      if (unselected)
                                        setSelectedAssets((prev) => [...prev, unselected]);
                                    }
                                  }}
                                  disabled={selectedCount >= group.quantity}
                                  className="hover:bg-surface-subtle text-brand px-2.5 py-1.5 font-bold transition-colors disabled:opacity-50"
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <div
                                className={`bg-surface/80 flex h-6 w-6 items-center justify-center rounded-full border ${isUnavailable ? 'dark:border-edge border-gray-200' : 'dark:border-edge-strong border-gray-300'}`}
                              >
                                {!isUnavailable && (
                                  <Plus className="dark:text-ink-muted h-4 w-4 text-gray-400" />
                                )}
                              </div>
                            )}
                          </div>

                          <div className="dark:bg-surface-muted relative h-32 w-full bg-gray-50">
                            <img
                              src={group.image}
                              alt={group.name}
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="space-y-1 p-3">
                            <span className="text-ink-subtle text-[10px] font-bold tracking-wider uppercase">
                              {group.category}
                            </span>
                            <h3 className="text-ink truncate text-sm font-bold">{group.name}</h3>
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-ink-subtle text-xs font-semibold">
                                ₹{group.rate}/day
                              </span>
                              <span
                                className={`text-[10px] font-bold ${isUnavailable ? 'dark:text-ink-muted text-gray-500' : 'text-green-700'}`}
                              >
                                {isUnavailable ? 'Unavailable' : `${group.quantity} Available`}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Bottom Sticky Action Footer */}
                <div className="border-edge flex items-center justify-between border-t pt-6">
                  <div>
                    <p className="dark:text-ink-muted text-xs text-gray-500">
                      {selectedAssets.length} Item{selectedAssets.length !== 1 ? 's' : ''} Selected
                    </p>
                    <p className="text-ink text-lg font-bold">
                      ₹{selectedAssets.reduce((sum, a) => sum + a.rate, 0)}{' '}
                      <span className="dark:text-ink-muted text-xs font-normal text-gray-400">
                        /day
                      </span>
                    </p>
                  </div>
                  <button
                    onClick={() => setWizardStep(3)}
                    disabled={selectedAssets.length === 0}
                    className="bg-brand hover:bg-brand-hover text-brand-contrast flex h-12 items-center justify-center gap-2 rounded-xl px-8 text-sm font-bold shadow-sm transition-all disabled:bg-gray-200 dark:disabled:bg-stone-700"
                  >
                    Continue <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Booking Details */}
            {wizardStep === 3 && (
              <div className="animate-fadeIn space-y-6">
                {/* Rental Period */}
                <section className="space-y-3">
                  <h2 className="text-ink text-lg font-bold">Rental Period</h2>
                  <div
                    onClick={() => setShowCalendarPicker(true)}
                    className="bg-surface border-edge hover:border-brand relative flex cursor-pointer gap-4 rounded-2xl border p-5 shadow-sm"
                  >
                    <div className="flex flex-1 flex-col gap-1">
                      <label className="text-ink-subtle text-xs font-bold tracking-wider uppercase">
                        Start Date
                      </label>
                      <div className="text-ink flex items-center gap-2 font-semibold">
                        <CalendarIcon className="text-brand h-4 w-4" />
                        <span>{startDate}</span>
                      </div>
                    </div>
                    <div className="bg-surface-subtle w-px" />
                    <div className="flex flex-1 flex-col gap-1">
                      <label className="text-ink-subtle text-xs font-bold tracking-wider uppercase">
                        End Date
                      </label>
                      <div className="text-ink flex items-center gap-2 font-semibold">
                        <CalendarIcon className="text-brand h-4 w-4" />
                        <span>{endDate}</span>
                      </div>
                    </div>
                  </div>
                  <p className="dark:text-ink-muted text-center text-[10px] font-medium text-gray-400">
                    Click on dates summary to select custom durations dynamically
                  </p>
                </section>

                {/* Delivery Type */}
                <section className="space-y-3">
                  <h2 className="text-ink text-lg font-bold">Delivery Type</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <label className="cursor-pointer">
                      <input
                        type="radio"
                        name="delivery_type"
                        checked={deliveryType === 'Delivery'}
                        onChange={() => setDeliveryType('Delivery')}
                        className="sr-only"
                      />
                      <div
                        className={`flex h-32 flex-col items-center justify-center gap-2 rounded-2xl border-2 p-5 transition-all ${
                          deliveryType === 'Delivery'
                            ? 'border-brand bg-brand-tint shadow-sm'
                            : 'border-edge bg-surface'
                        }`}
                      >
                        <Truck className="text-brand h-8 w-8" />
                        <span className="text-ink text-sm font-bold">Delivery</span>
                        <span className="text-ink-subtle text-xs">+₹50.00</span>
                      </div>
                    </label>

                    <label className="cursor-pointer">
                      <input
                        type="radio"
                        name="delivery_type"
                        checked={deliveryType === 'Pickup'}
                        onChange={() => setDeliveryType('Pickup')}
                        className="sr-only"
                      />
                      <div
                        className={`flex h-32 flex-col items-center justify-center gap-2 rounded-2xl border-2 p-5 transition-all ${
                          deliveryType === 'Pickup'
                            ? 'border-brand bg-brand-tint shadow-sm'
                            : 'border-edge bg-surface'
                        }`}
                      >
                        <Store className="text-ink-subtle h-8 w-8" />
                        <span className="text-ink text-sm font-bold">Pickup</span>
                        <span className="text-brand text-xs font-semibold">Free</span>
                      </div>
                    </label>
                  </div>
                </section>

                {/* Payment Details */}
                <section className="space-y-4">
                  <h2 className="text-ink text-lg font-bold">Payment Details</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-ink-subtle text-xs font-bold tracking-wider capitalize">
                        Advance Collected
                      </label>
                      <input
                        type="number"
                        value={advanceCollected}
                        onChange={(e) => setAdvanceCollected(e.target.value)}
                        placeholder="₹0.00"
                        className="border-edge-strong focus:border-brand focus:ring-brand h-12 w-full rounded-xl border px-4 outline-none focus:ring-1"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-ink-subtle text-xs font-bold tracking-wider capitalize">
                        Security Deposit
                      </label>
                      <input
                        type="number"
                        value={depositCollected}
                        onChange={(e) => setDepositCollected(e.target.value)}
                        placeholder="₹500"
                        className="border-edge-strong focus:border-brand focus:ring-brand h-12 w-full rounded-xl border px-4 outline-none focus:ring-1"
                      />
                    </div>
                  </div>

                  <div className="border-edge space-y-1 border-t pt-2">
                    <label className="text-ink-subtle text-xs font-bold tracking-wider capitalize">
                      Payment Method
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {(['Cash', 'UPI', 'Card', 'Bank'] as const).map((method) => {
                        const isDisabled =
                          (parseFloat(advanceCollected) || 0) === 0 &&
                          (parseFloat(depositCollected) || 0) === 0;
                        return (
                          <button
                            key={method}
                            disabled={isDisabled}
                            onClick={() => setPaymentMethod(method)}
                            className={`h-10 rounded-lg border text-xs font-bold transition-all ${isDisabled ? 'dark:bg-surface-muted dark:border-edge dark:text-ink-muted cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400' : paymentMethod === method ? 'bg-brand text-brand-contrast border-brand shadow-sm' : 'bg-surface border-edge-strong text-ink hover:border-brand'}`}
                          >
                            {method}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-edge space-y-1 border-t pt-2">
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-ink-subtle text-xs font-bold tracking-wider capitalize">
                        Apply Discount
                      </label>
                      <div className="bg-surface-muted flex rounded-lg p-1">
                        <button
                          onClick={() => setDiscountType('Rupees')}
                          className={`rounded-md px-3 py-1 text-xs font-bold transition-all ${discountType === 'Rupees' ? 'bg-surface text-brand shadow-sm' : 'text-ink-subtle'}`}
                        >
                          ₹
                        </button>
                        <button
                          onClick={() => setDiscountType('Percentage')}
                          className={`rounded-md px-3 py-1 text-xs font-bold transition-all ${discountType === 'Percentage' ? 'bg-surface text-brand shadow-sm' : 'text-ink-subtle'}`}
                        >
                          %
                        </button>
                      </div>
                    </div>
                    <input
                      type="number"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      placeholder={discountType === 'Percentage' ? '10%' : '₹50'}
                      className="border-edge-strong focus:border-brand focus:ring-brand h-12 w-full rounded-xl border px-4 outline-none focus:ring-1"
                    />
                  </div>
                </section>

                {/* Insurance */}
                {/* <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-ink">Insurance Protection</h2>
                  <button
                    onClick={() => setInsuranceType(insuranceType === 'None' ? 'Premium' : 'None')}
                    className={`w-12 h-6 rounded-full transition-colors relative flex items-center ${insuranceType !== 'None' ? 'bg-brand' : 'bg-gray-200 dark:bg-stone-700'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow-sm absolute transition-transform duration-300 ${insuranceType !== 'None' ? 'translate-x-5.5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                {insuranceType !== 'None' && (
                  <div className="space-y-3 animate-fadeIn">
                  <label className="cursor-pointer block">
                    <input
                      type="radio"
                      name="insurance_type"
                      checked={insuranceType === 'Premium'}
                      onChange={() => setInsuranceType('Premium')}
                      className="sr-only"
                    />
                    <div className={`rounded-2xl p-4 border-2 flex items-start gap-4 transition-all ${insuranceType === 'Premium' ? 'border-brand bg-brand-tint' : 'border-edge bg-surface hover:bg-surface-alt'
                      }`}>
                      <div className="w-5 h-5 rounded-full border-2 border-brand flex items-center justify-center mt-1">
                        {insuranceType === 'Premium' && <div className="w-2.5 h-2.5 rounded-full bg-brand" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-sm text-ink">Premium Coverage</span>
                          <span className="text-xs font-bold text-brand">+₹25/day</span>
                        </div>
                        <p className="text-xs text-ink-subtle leading-relaxed">Full protection against damage, theft, and accidental loss. Zero deductible.</p>
                      </div>
                    </div>
                  </label>

                  <label className="cursor-pointer block">
                    <input
                      type="radio"
                      name="insurance_type"
                      checked={insuranceType === 'Basic'}
                      onChange={() => setInsuranceType('Basic')}
                      className="sr-only"
                    />
                    <div className={`rounded-2xl p-4 border-2 flex items-start gap-4 transition-all ${insuranceType === 'Basic' ? 'border-brand bg-brand-tint' : 'border-edge bg-surface hover:bg-surface-alt'
                      }`}>
                      <div className="w-5 h-5 rounded-full border-2 border-gray-300 dark:border-edge-strong flex items-center justify-center mt-1">
                        {insuranceType === 'Basic' && <div className="w-2.5 h-2.5 rounded-full bg-brand" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-sm text-ink">Basic Coverage</span>
                          <span className="text-xs font-semibold text-ink-subtle">+₹10/day</span>
                        </div>
                        <p className="text-xs text-ink-subtle leading-relaxed">Protection against major damage. ₹500 deductible applies.</p>
                      </div>
                    </div>
                  </label>
                  </div>
                )}
              </section> */}

                {/* Instructions */}
                <section className="space-y-3">
                  <h2 className="text-ink text-lg font-bold">Further Instructions</h2>
                  <textarea
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    placeholder="Add any special notes or instructions for this booking..."
                    className="border-edge-strong focus:border-brand focus:ring-brand h-24 w-full resize-none rounded-xl border p-4 text-sm outline-none focus:ring-1"
                  />
                </section>

                {/* Bottom Sticky Action Footer */}
                <div className="border-edge flex items-center justify-between border-t pt-6">
                  <div>
                    <p className="dark:text-ink-muted text-xs text-gray-500">Total Est.</p>
                    <p className="text-ink text-xl font-bold">₹{calculateTotal()}</p>
                  </div>
                  <button
                    onClick={() => setWizardStep(4)}
                    className="bg-brand hover:bg-brand-hover text-brand-contrast flex h-12 items-center justify-center gap-2 rounded-xl px-8 text-sm font-bold shadow-sm transition-all"
                  >
                    Review Booking <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Review Booking */}
            {wizardStep === 4 && (
              <div className="animate-fadeIn space-y-6">
                {/* Customer summary */}
                <section className="bg-surface border-edge space-y-4 rounded-2xl border p-5 shadow-sm">
                  <div className="border-edge flex items-center justify-between border-b pb-3">
                    <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                      Client Information
                    </h3>
                    <button
                      onClick={() => setWizardStep(1)}
                      className="text-brand text-xs font-bold hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                  <div className="flex items-center gap-4">
                    <img
                      src={
                        selectedCustomer?.avatar ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedCustomer?.name || 'C')}&background=F3F4F6&color=4B5563`
                      }
                      alt={selectedCustomer?.name}
                      className="h-12 w-12 rounded-full object-cover shadow-sm"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <h4 className="text-ink text-base font-bold">{selectedCustomer?.name}</h4>
                      <span className="text-brand mt-0.5 inline-flex items-center gap-1 text-xs font-semibold">
                        <Shield className="h-3.5 w-3.5" /> {selectedCustomer?.tier} Member
                      </span>
                    </div>
                  </div>
                  <div className="border-edge text-ink-subtle flex flex-col gap-2 border-t pt-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Mail className="dark:text-ink-muted h-4 w-4 text-gray-400" />
                      <span>{selectedCustomer?.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="dark:text-ink-muted h-4 w-4 text-gray-400" />
                      <span>{selectedCustomer?.phone}</span>
                    </div>
                  </div>
                </section>

                {/* Rental Dates Card */}
                <section className="bg-surface border-edge space-y-4 rounded-2xl border p-5 shadow-sm">
                  <div className="border-edge flex items-center justify-between border-b pb-3">
                    <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                      Rental Period
                    </h3>
                    <button
                      onClick={() => setWizardStep(3)}
                      className="text-brand text-xs font-bold hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                  <div className="relative flex items-center justify-between pt-2">
                    <div className="bg-surface z-10 flex flex-col gap-1 pr-4">
                      <span className="dark:text-ink-muted text-[10px] font-bold text-gray-400 uppercase">
                        Pickup
                      </span>
                      <span className="text-ink text-xl font-bold">{startDate}</span>
                      <span className="text-ink-subtle text-xs">10:00 AM</span>
                    </div>
                    <div className="bg-surface-subtle text-ink-subtle z-10 flex h-8 w-8 items-center justify-center rounded-full">
                      <ArrowRight className="h-4 w-4" />
                    </div>
                    <div className="bg-surface z-10 flex flex-col gap-1 pl-4 text-right">
                      <span className="dark:text-ink-muted text-[10px] font-bold text-gray-400 uppercase">
                        Return
                      </span>
                      <span className="text-ink text-xl font-bold">{endDate}</span>
                      <span className="text-ink-subtle text-xs">12:00 PM</span>
                    </div>
                  </div>
                  <div className="bg-surface-subtle flex items-center justify-center gap-2 rounded-lg p-3">
                    <CalendarIcon className="text-brand h-4 w-4" />
                    <span className="text-ink text-xs font-bold">
                      Total Duration: {getDuration()} Days
                    </span>
                  </div>
                </section>

                {/* Equipment Card */}
                <section className="bg-surface border-edge space-y-4 rounded-2xl border p-5 shadow-sm">
                  <div className="border-edge flex items-center justify-between border-b pb-3">
                    <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                      Selected Equipment
                    </h3>
                    <button
                      onClick={() => setWizardStep(2)}
                      className="text-brand text-xs font-bold hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                  <div className="space-y-4">
                    {Object.values(
                      selectedAssets.reduce(
                        (acc, asset) => {
                          if (!acc[asset.name]) acc[asset.name] = { ...asset, quantity: 1 };
                          else acc[asset.name].quantity += 1;
                          return acc;
                        },
                        {} as Record<string, Asset & { quantity: number }>,
                      ),
                    ).map((group) => (
                      <div key={group.id} className="flex gap-4">
                        <img
                          src={group.image}
                          alt={group.name}
                          className="border-edge h-16 w-16 rounded-lg border object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="flex flex-1 flex-col justify-between py-1">
                          <div>
                            <span className="text-ink block text-sm font-bold">{group.name}</span>
                            <span className="text-ink-subtle block text-xs">
                              {group.sku} {group.quantity > 1 && '(Multiple)'}
                            </span>
                          </div>
                          <div className="text-ink-subtle flex items-end justify-between pt-1 text-xs">
                            <span>
                              {group.quantity}x @ ₹{group.rate}/day
                            </span>
                            <strong className="text-ink">
                              ₹{group.rate * group.quantity * getDuration()}.00
                            </strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Payment Summary */}
                <section className="bg-surface-muted border-edge-strong relative space-y-3 overflow-hidden rounded-2xl border p-5">
                  <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                    Payment Summary
                  </h3>

                  {/* Rent Subtotal */}
                  <div className="text-ink-subtle flex items-center justify-between text-sm">
                    <span>
                      Total Rent ({selectedAssets.length} item
                      {selectedAssets.length !== 1 ? 's' : ''} x {getDuration()} days)
                    </span>
                    <span>
                      ₹
                      {selectedAssets
                        .reduce((sum, a) => sum + a.rate * getDuration(), 0)
                        .toFixed(2)}
                    </span>
                  </div>

                  {/* Delivery */}
                  {deliveryType === 'Delivery' && (
                    <div className="text-ink-subtle flex items-center justify-between text-sm">
                      <span>Delivery Courier Fee</span>
                      <span>₹50.00</span>
                    </div>
                  )}

                  {/* Discount */}
                  {parseFloat(discountValue) > 0 && (
                    <div className="flex items-center justify-between text-sm font-bold text-green-700">
                      <span>
                        Discount (
                        {discountType === 'Percentage' ? `${discountValue}%` : `₹${discountValue}`})
                      </span>
                      <span>
                        -₹
                        {getDiscountAmount(
                          selectedAssets.reduce((sum, a) => sum + a.rate * getDuration(), 0),
                        ).toFixed(2)}
                      </span>
                    </div>
                  )}

                  {/* Net Rent Payable */}
                  <div className="text-ink border-edge-strong flex items-center justify-between border-t pt-2 text-sm font-bold">
                    <span>Net Rent Payable</span>
                    <span>₹{calculateTotal().toFixed(2)}</span>
                  </div>

                  {/* Advance Collected */}
                  {parseFloat(advanceCollected) > 0 && (
                    <div className="text-ink-subtle flex items-center justify-between text-sm">
                      <span>Advance Collected</span>
                      <span>-₹{parseFloat(advanceCollected).toFixed(2)}</span>
                    </div>
                  )}

                  {/* Balance Rent */}
                  <div className="border-edge-strong flex items-center justify-between border-b pb-2 text-sm font-bold text-red-600">
                    <span>Balance Rent Pending</span>
                    <span>
                      ₹
                      {Math.max(0, calculateTotal() - (parseFloat(advanceCollected) || 0)).toFixed(
                        2,
                      )}
                    </span>
                  </div>

                  {/* Security Deposit */}
                  <div className="text-ink-subtle flex items-center justify-between pt-1 text-sm">
                    <div className="flex items-center gap-1">
                      <span>Refundable Security Deposit</span>
                      <Info className="text-ink-subtle h-3.5 w-3.5 cursor-help" />
                    </div>
                    <span>₹{(parseFloat(depositCollected) || 0).toFixed(2)}</span>
                  </div>

                  {/* Total Paying Now */}
                  <div className="border-edge-strong mt-2 flex items-end justify-between border-t border-dashed pt-2">
                    <div className="flex flex-col">
                      <span className="text-ink text-sm font-semibold">Total Paying Now</span>
                      <span className="text-ink-subtle text-[10px]">
                        Advance + Security Deposit
                      </span>
                    </div>
                    <span className="text-brand text-2xl font-bold">
                      ₹
                      {(
                        (parseFloat(advanceCollected) || 0) + (parseFloat(depositCollected) || 0)
                      ).toFixed(2)}
                    </span>
                  </div>
                </section>

                {/* Confirm Booking */}
                <div className="space-y-3 pt-4">
                  <button
                    onClick={() => handleConfirmBooking(false)}
                    className="bg-brand hover:bg-brand-hover text-brand-contrast flex h-14 w-full items-center justify-center gap-2 rounded-full font-bold shadow-lg transition-all active:scale-[0.98]"
                  >
                    <CheckCircle className="h-5 w-5" /> Confirm Booking
                  </button>
                  <button
                    onClick={() => handleConfirmBooking(true)}
                    className="text-ink-subtle border-edge-strong dark:hover:bg-surface-field h-12 w-full rounded-full border bg-transparent text-xs font-bold hover:bg-gray-50"
                  >
                    Save as Draft
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. New Customer Registration Form */}
        {showCustomerForm && (
          <div
            ref={customerFormRef}
            className="animate-fadeIn mx-auto mt-8 max-w-2xl space-y-6 pt-4 pb-24"
          >
            <div className="border-edge flex items-center md:border-b md:pb-4">
              <button
                onClick={() => setShowCustomerForm(false)}
                className="hover:bg-surface-subtle text-brand mr-3 flex items-center justify-center rounded-full p-2 transition-colors"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-brand text-2xl font-semibold">New Customer</h1>
            </div>

            <form onSubmit={handleCreateCustomer} className="space-y-6">
              {/* Personal Details */}
              <section className="bg-surface border-edge space-y-4 rounded-2xl border p-6 shadow-sm">
                <h2 className="text-ink border-edge border-b pb-2 text-lg font-bold">
                  Personal Details
                </h2>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter full name"
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      className="border-edge-strong focus:ring-brand w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-1"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Date of Birth (Optional)
                    </label>
                    <input
                      type="date"
                      value={newCustDob}
                      onChange={(e) => setNewCustDob(e.target.value)}
                      className="border-edge-strong focus:ring-brand w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-1"
                    />
                  </div>
                </div>
              </section>

              {/* Contact Information */}
              <section className="bg-surface border-edge space-y-4 rounded-2xl border p-6 shadow-sm">
                <h2 className="text-ink border-edge border-b pb-2 text-lg font-bold">
                  Contact Information
                </h2>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="customer@example.com"
                      value={newCustEmail}
                      onChange={(e) => setNewCustEmail(e.target.value)}
                      className="border-edge-strong focus:ring-brand w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-1"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      placeholder="+1 (555) 000-0000"
                      value={newCustPhone}
                      onChange={(e) => setNewCustPhone(e.target.value)}
                      className="border-edge-strong focus:ring-brand w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-1"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-ink-secondary block text-sm font-semibold">
                      Membership Tier
                    </label>
                    <select
                      value={newCustTier}
                      onChange={(e) => setNewCustTier(e.target.value as CustomerTier)}
                      className="border-edge-strong focus:ring-brand bg-surface w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-1"
                    >
                      <option value="Standard">Standard</option>
                      <option value="Premium">Premium</option>
                      <option value="VIP Gold">VIP Gold</option>
                    </select>
                  </div>
                </div>
              </section>

              {/* Identity Verification */}
              <section className="bg-surface border-edge space-y-4 rounded-2xl border p-6 shadow-sm">
                <h2 className="text-ink text-lg font-bold">Identity Verification</h2>
                <p className="text-ink-subtle text-xs">
                  Provide a public URL to a government-issued ID for verification clearance checks.
                </p>
                <div className="space-y-1">
                  <label className="text-ink-secondary block text-sm font-semibold">
                    Document URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={newCustIdUrl}
                    onChange={(e) => setNewCustIdUrl(e.target.value)}
                    className="border-edge-strong focus:ring-brand w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-1"
                  />
                  <span className="dark:text-ink-muted mt-1 block text-[10px] text-gray-400">
                    Supports direct links to JPEG, PNG, or PDF files. Full upload system coming
                    soon.
                  </span>
                </div>
              </section>

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCustomerForm(false)}
                  className="border-ink-subtle text-ink-subtle flex-1 rounded-full border py-4 text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-brand hover:bg-brand-hover text-brand-contrast flex-2 rounded-full py-4 text-sm font-bold shadow-md transition-all active:scale-95"
                >
                  Register Customer
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 4. Calendar Picker Overlay view (Range selection) */}
        {showCalendarPicker && (
          <div className="bg-surface-alt/80 fixed inset-0 z-100 overflow-y-auto backdrop-blur-sm">
            <div
              ref={calendarRef}
              className="bg-surface animate-slideUp mx-auto min-h-screen max-w-2xl space-y-6 p-4 shadow-2xl md:p-8"
            >
              <header className="border-edge flex items-center justify-between border-b py-4">
                <button
                  onClick={() => setShowCalendarPicker(false)}
                  className="hover:bg-surface-subtle text-brand -ml-2 flex items-center justify-center rounded-full p-2 transition-colors"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h1 className="text-brand text-xl font-bold">Select Dates</h1>
                <div className="w-10" />
              </header>

              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <h2 className="text-ink text-2xl font-bold">
                    {currentMonthView.toLocaleDateString('en-US', {
                      month: 'long',
                      year: 'numeric',
                    })}
                  </h2>
                  <div className="border-edge bg-surface-alt flex gap-1 rounded-full border p-1">
                    <button
                      onClick={() => {
                        const newDate = new Date(currentMonthView);
                        newDate.setMonth(newDate.getMonth() - 1);
                        setCurrentMonthView(newDate);
                      }}
                      disabled={
                        currentMonthView.getFullYear() === new Date().getFullYear() &&
                        currentMonthView.getMonth() === new Date().getMonth()
                      }
                      className="text-ink dark:hover:bg-surface-muted flex h-8 w-8 items-center justify-center rounded-full transition-all hover:bg-white hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        const newDate = new Date(currentMonthView);
                        newDate.setMonth(newDate.getMonth() + 1);
                        setCurrentMonthView(newDate);
                      }}
                      className="text-ink dark:hover:bg-surface-muted flex h-8 w-8 items-center justify-center rounded-full transition-all hover:bg-white hover:shadow-sm"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const today = new Date();
                    setCurrentMonthView(new Date(today.getFullYear(), today.getMonth(), 1));
                    const dateStr = today.toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    });
                    setStartDate(dateStr);
                    setEndDate(dateStr);
                    setIsSelectingEndDate(true);
                  }}
                  className="border-edge-strong text-ink bg-surface dark:hover:bg-surface-field rounded-full border px-4 py-2 text-xs font-bold hover:bg-gray-50"
                >
                  Today
                </button>
              </div>

              {/* Days of Week Header */}
              <div className="text-ink-subtle mb-2 grid grid-cols-7 text-center text-xs font-bold">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
                  <div key={idx}>{day}</div>
                ))}
              </div>

              {/* Dynamic Calendar Grid */}
              <div className="mb-8 grid grid-cols-7 gap-y-2 text-center text-sm font-semibold">
                {/* Blank previous month slots */}
                {Array.from({
                  length: new Date(
                    currentMonthView.getFullYear(),
                    currentMonthView.getMonth(),
                    1,
                  ).getDay(),
                }).map((_, i) => (
                  <div key={`blank-${i}`} className="h-12" />
                ))}

                {/* Days in month */}
                {Array.from(
                  {
                    length: new Date(
                      currentMonthView.getFullYear(),
                      currentMonthView.getMonth() + 1,
                      0,
                    ).getDate(),
                  },
                  (_, i) => {
                    const day = i + 1;
                    const cellDate = new Date(
                      currentMonthView.getFullYear(),
                      currentMonthView.getMonth(),
                      day,
                    );

                    const today = new Date();
                    today.setHours(0, 0, 0, 0);

                    const isPast = cellDate < today;
                    const isReservedDisabled = isPast;

                    const startD = new Date(startDate);
                    startD.setHours(0, 0, 0, 0);
                    const endD = new Date(endDate);
                    endD.setHours(0, 0, 0, 0);

                    const isSelectedRange =
                      !isNaN(startD.getTime()) &&
                      !isNaN(endD.getTime()) &&
                      cellDate >= startD &&
                      cellDate <= endD;
                    const isStart =
                      !isNaN(startD.getTime()) && cellDate.getTime() === startD.getTime();
                    const isEnd = !isNaN(endD.getTime()) && cellDate.getTime() === endD.getTime();

                    return (
                      <div
                        key={day}
                        className={`relative flex h-12 cursor-pointer items-center justify-center ${
                          isSelectedRange ? 'bg-brand-tint' : ''
                        } ${isStart ? 'rounded-l-full' : ''} ${isEnd ? 'rounded-r-full' : ''}`}
                        onClick={() => {
                          if (!isReservedDisabled) {
                            const dateStr = cellDate.toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            });
                            if (!isSelectingEndDate || cellDate < startD) {
                              setStartDate(dateStr);
                              setEndDate(dateStr);
                              setIsSelectingEndDate(true);
                            } else {
                              setEndDate(dateStr);
                              setIsSelectingEndDate(false);
                            }
                          }
                        }}
                      >
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                            isStart || isEnd
                              ? 'bg-brand text-brand-contrast font-bold shadow-md'
                              : isReservedDisabled
                                ? 'dark:bg-surface-muted cursor-not-allowed bg-gray-50 text-gray-300 line-through'
                                : isSelectedRange
                                  ? 'text-brand font-bold'
                                  : 'text-ink hover:bg-gray-100 dark:hover:bg-stone-800'
                          }`}
                        >
                          {day}
                        </span>
                        {!isReservedDisabled && !isSelectedRange && (
                          <div className="bg-brand/30 absolute bottom-1.5 h-1.5 w-1.5 rounded-full opacity-0 transition-opacity hover:opacity-100" />
                        )}
                      </div>
                    );
                  },
                )}
              </div>

              {/* Next Month Header (scrolling visual context) */}
              {/* <div className="opacity-40 pointer-events-none mt-10">
            <h2 className="text-xl font-bold text-ink mb-4">
              {new Date(currentMonthView.getFullYear(), currentMonthView.getMonth() + 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="grid grid-cols-7 gap-y-2 text-center text-sm font-semibold">
              {Array.from({ length: new Date(currentMonthView.getFullYear(), currentMonthView.getMonth() + 1, 1).getDay() }).map((_, i) => (
                <div key={`next-blank-${i}`} className="h-12" />
              ))}
              {Array.from({ length: Math.min(14, new Date(currentMonthView.getFullYear(), currentMonthView.getMonth() + 2, 0).getDate()) }, (_, i) => (
                <div key={`next-day-${i}`} className="h-12 flex items-center justify-center text-gray-400 dark:text-ink-muted">
                  {i + 1}
                </div>
              ))}
            </div>
          </div> */}

              {/* Bottom Fixed Dates Card */}
              <div className="bg-surface border-edge-strong/50 flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-lg md:flex-row md:items-center">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <CalendarIcon className="text-brand h-4 w-4" />
                    <span className="text-ink-subtle">
                      Start Date: <strong>{startDate}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <CalendarIcon className="text-brand h-4 w-4" />
                    <span className="text-ink-subtle">
                      End Date: <strong>{endDate}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="bg-brand-tint text-brand border-brand/20 rounded-full border px-3.5 py-1.5 text-xs font-bold">
                    {(() => {
                      const s = new Date(startDate);
                      const e = new Date(endDate);
                      if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
                        const days =
                          Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                        return `${days} Day${days !== 1 ? 's' : ''} Total`;
                      }
                      return 'Select Range';
                    })()}
                  </span>
                  <button
                    onClick={() => setShowCalendarPicker(false)}
                    className="bg-brand hover:bg-brand-hover text-brand-contrast h-12 rounded-xl px-6 text-xs font-bold transition-all"
                  >
                    Apply Selection
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Success Screen */}
        {showSuccessScreen && (
          <div className="animate-slideUp mx-auto flex max-w-xl flex-col items-center pt-8 pb-24 text-center md:pb-6">
            <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-green-100 bg-green-50 shadow-sm">
              <CheckCircle2 className="h-12 w-12 text-green-600" />
            </div>
            <h2 className="text-ink mb-2 text-3xl font-bold tracking-tight">Booking Confirmed!</h2>
            <p className="text-ink-subtle mb-8">
              Your booking for {selectedCustomer?.name} has been successfully created.
            </p>

            <div className="bg-surface border-edge-strong mb-8 w-full space-y-4 rounded-2xl border p-6 text-left shadow-sm">
              <h3 className="text-ink-subtle border-edge border-b pb-2 text-sm font-bold tracking-widest uppercase">
                Transaction Details
              </h3>
              <div className="space-y-3">
                {lastCreatedBookingIds.map((id) => (
                  <div key={id} className="flex items-center justify-between">
                    <span className="text-ink text-sm font-semibold">Booking ID</span>
                    <span className="text-brand bg-brand-tint border-brand/20 rounded border px-2 py-0.5 font-mono text-sm">
                      {id}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-ink text-sm font-semibold">Amount Paid Upfront</span>
                  <span className="text-sm font-bold text-green-700">
                    ₹
                    {(
                      (parseFloat(advanceCollected) || 0) + (parseFloat(depositCollected) || 0)
                    ).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-ink text-sm font-semibold">Total Balance Due</span>
                  <span className="text-sm font-bold text-red-600">
                    ₹
                    {Math.max(0, calculateTotal() - (parseFloat(advanceCollected) || 0)).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mx-auto w-full max-w-md space-y-3">
              <a
                href={`https://wa.me/?text=Hi ${selectedCustomer?.name}, your booking is confirmed! ID: ${lastCreatedBookingIds[0]}. Total Balance Due: ₹${Math.max(0, calculateTotal() - (parseFloat(advanceCollected) || 0)).toFixed(2)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] font-bold text-white shadow-sm transition-colors hover:bg-[#128C7E]"
              >
                <MessageCircle className="h-5 w-5" /> Send WhatsApp Confirmation
              </a>

              <button
                onClick={() => {
                  setShowSuccessScreen(false);
                  setWizardStep(1);
                  setActiveTab('Upcoming');
                  if (lastCreatedBookingIds.length > 0) {
                    const booking = bookings.find(
                      (b: Booking) => b.id === lastCreatedBookingIds[0],
                    );
                    if (booking) setViewingBooking(booking);
                  }
                }}
                className="bg-brand hover:bg-brand-hover text-brand-contrast flex h-14 w-full items-center justify-center gap-2 rounded-xl font-bold shadow-sm transition-colors"
              >
                <FileText className="h-5 w-5" /> View Booking Details
              </button>

              <button
                onClick={() => {
                  setShowSuccessScreen(false);
                  setWizardStep(1);
                  setActiveTab('Upcoming');
                }}
                className="border-edge-strong text-ink-subtle hover:bg-surface-muted h-14 w-full rounded-xl border bg-transparent font-bold transition-colors"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        )}

        {/* Read-Only Modal (Bottom Sheet on Mobile, Dialog on Desktop) */}
        {viewingBooking &&
          createPortal(
            <div className="animate-fadeIn fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm md:items-center md:p-4">
              <div className="bg-surface animate-slideUp flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl shadow-2xl md:max-h-[90vh] md:max-w-lg md:rounded-2xl">
                <div className="bg-surface-alt flex shrink-0 justify-center pt-2.5 pb-1 md:hidden">
                  <div className="bg-edge-strong h-1 w-10 rounded-full" />
                </div>
                <div className="border-edge bg-surface-alt flex items-center justify-between border-b p-6">
                  <div>
                    <h3 className="text-ink text-xl font-bold">Booking Details</h3>
                    <span className="text-brand font-mono text-xs">{viewingBooking.id}</span>
                  </div>
                  <button
                    onClick={() => setViewingBooking(null)}
                    className="dark:text-ink-muted hover:text-ink flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-[#e9e8e5]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-6">
                  {/* Customer Info */}
                  <div className="bg-surface-alt border-edge flex flex-wrap items-center gap-3 rounded-2xl border p-3 sm:gap-4 sm:p-4">
                    {viewingBooking.customerAvatar ? (
                      <img
                        src={viewingBooking.customerAvatar}
                        alt={viewingBooking.customerName}
                        className="h-10 w-10 rounded-full object-cover shadow-sm sm:h-12 sm:w-12"
                      />
                    ) : (
                      <div className="bg-edge-strong flex h-10 w-10 items-center justify-center rounded-full text-base font-bold text-white sm:h-12 sm:w-12 sm:text-lg">
                        {viewingBooking.customerName.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h4 className="text-ink truncate font-bold">{viewingBooking.customerName}</h4>
                      <p className="text-ink-subtle truncate text-xs">
                        {viewingBooking.customerEmail}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase sm:px-3 sm:text-xs ${
                        viewingBooking.status === 'Ready for Pickup'
                          ? 'bg-brand-tint text-brand'
                          : viewingBooking.status === 'Overdue Payment' ||
                              viewingBooking.status === 'Cancelled'
                            ? 'bg-[#ffdad6] text-[#93000a]'
                            : 'bg-[#e8eeff] text-[#1a43e5]'
                      }`}
                    >
                      {viewingBooking.status}
                    </span>
                  </div>

                  {viewingBooking.status === 'Cancelled' && viewingBooking.cancellationReason && (
                    <div className="rounded-xl border border-[#93000a]/20 bg-[#ffdad6]/50 p-4">
                      <label className="mb-1 block text-[10px] font-bold tracking-widest text-[#93000a] uppercase">
                        Cancellation Reason
                      </label>
                      <p className="text-ink text-sm font-medium">
                        {viewingBooking.cancellationReason}
                      </p>
                    </div>
                  )}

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
                          {viewingBooking.rentedAssets.map((asset, idx) => (
                            <div key={idx} className="flex items-center justify-between text-sm">
                              <span className="text-ink font-semibold">{asset.name}</span>
                              <span className="text-ink-subtle text-xs">₹{asset.rate}/day</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-ink font-semibold">{viewingBooking.assetName}</p>
                      )}
                    </div>

                    <div className="bg-brand-tint border-brand/20 grid grid-cols-2 gap-4 rounded-xl border p-4">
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
                  <div className="bg-surface border-edge mt-2 rounded-xl border p-5 shadow-sm">
                    <h4 className="text-brand border-edge mb-3 border-b pb-2 text-xs font-bold tracking-widest uppercase">
                      Payment Summary
                    </h4>
                    <div className="space-y-2.5 text-sm">
                      {viewingBooking.subtotal !== undefined && (
                        <div className="text-ink-subtle flex items-center justify-between">
                          <span>Rental Subtotal</span>
                          <span>₹{viewingBooking.subtotal.toFixed(2)}</span>
                        </div>
                      )}
                      {viewingBooking.deliveryType === 'Delivery' && (
                        <div className="text-ink-subtle flex items-center justify-between">
                          <span>Delivery Fee</span>
                          <span>₹50.00</span>
                        </div>
                      )}
                      {viewingBooking.insuranceType !== 'None' && (
                        <div className="text-ink-subtle flex items-center justify-between">
                          <span>Insurance ({viewingBooking.insuranceType})</span>
                          <span>
                            ₹
                            {(() => {
                              const days = Math.max(
                                1,
                                (parseInt(viewingBooking.endDate.split(' ')[1]) || 15) -
                                  (parseInt(viewingBooking.startDate.split(' ')[1]) || 12) +
                                  1,
                              );
                              return (
                                viewingBooking.insuranceType === 'Premium' ? 25 * days : 10 * days
                              ).toFixed(2);
                            })()}
                          </span>
                        </div>
                      )}
                      {(viewingBooking.discount || 0) > 0 && (
                        <div className="flex items-center justify-between font-semibold text-[#25D366]">
                          <span>Discount Applied</span>
                          <span>-₹{viewingBooking.discount?.toFixed(2)}</span>
                        </div>
                      )}

                      <div className="text-ink border-edge-strong flex items-center justify-between border-t border-dashed pt-2 font-bold">
                        <span>Total Rent</span>
                        <span className="text-brand text-lg">
                          ₹{viewingBooking.total.toFixed(2)}
                        </span>
                      </div>

                      {/* Upfront & Balance */}
                      {(viewingBooking.advancePaid !== undefined ||
                        viewingBooking.securityDeposit !== undefined) && (
                        <div className="border-edge mt-2 space-y-2 border-t pt-2">
                          {(viewingBooking.advancePaid || 0) > 0 && (
                            <div className="text-ink-subtle flex items-center justify-between text-xs">
                              <span>Advance Paid Upfront</span>
                              <span>-₹{viewingBooking.advancePaid?.toFixed(2)}</span>
                            </div>
                          )}
                          {(viewingBooking.securityDeposit || 0) > 0 && (
                            <div className="text-ink-subtle flex items-center justify-between text-xs">
                              <span>Refundable Security Deposit</span>
                              <span>₹{viewingBooking.securityDeposit?.toFixed(2)}</span>
                            </div>
                          )}
                          <div className="border-edge-strong flex items-center justify-between border-t border-dashed pt-2 font-bold text-[#93000a]">
                            <span>Balance Rent Pending</span>
                            <span>
                              ₹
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

                <div className="border-edge bg-surface-alt shrink-0 border-t p-3 sm:p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                    {/* Cancel — left side on desktop, bottom on mobile */}
                    {['Draft', 'Ready for Pickup', 'Overdue Payment'].includes(
                      viewingBooking.status,
                    ) && (
                      <button
                        onClick={() => setShowCancelConfirm(true)}
                        className="order-last w-full rounded-lg px-4 py-2.5 text-center text-xs font-bold text-red-600 transition-colors hover:bg-red-50 sm:order-first sm:w-auto"
                      >
                        Cancel Booking
                      </button>
                    )}

                    {/* Spacer pushes action buttons to the right on desktop */}
                    <div className="hidden sm:block sm:flex-1" />

                    {/* Action buttons */}
                    {viewingBooking.status === 'Draft' && (
                      <button
                        onClick={(e) => handleCompleteDraft(e, viewingBooking)}
                        disabled={updateBookingMutation.isPending}
                        className="bg-brand hover:bg-brand-hover text-brand-contrast w-full rounded-lg px-5 py-2.5 text-sm font-bold transition-colors disabled:opacity-50 sm:w-auto"
                      >
                        Complete
                      </button>
                    )}
                    {viewingBooking.status === 'Ready for Pickup' && (
                      <button
                        onClick={(e) => handleIssueItem(e, viewingBooking)}
                        disabled={updateBookingMutation.isPending}
                        className="bg-brand hover:bg-brand-hover text-brand-contrast w-full rounded-lg px-5 py-2.5 text-sm font-bold transition-colors disabled:opacity-50 sm:w-auto"
                      >
                        Issue Item
                      </button>
                    )}
                    {(viewingBooking.status === 'Active' ||
                      viewingBooking.status === 'Out for Delivery') && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateBookingMutation.mutate({
                            id: viewingBooking.id,
                            updates: { status: 'Completed' },
                          });
                        }}
                        disabled={updateBookingMutation.isPending}
                        className="bg-success w-full rounded-lg px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1a4a20] disabled:opacity-50 sm:w-auto"
                      >
                        Mark Returned
                      </button>
                    )}
                    <button
                      onClick={() => handleDownloadInvoice(viewingBooking)}
                      className="border-brand text-brand hover:bg-brand-tint flex w-full items-center justify-center gap-2 rounded-lg border bg-[#fffcf5] px-5 py-2.5 text-sm font-bold transition-colors sm:w-auto"
                    >
                      <Download className="h-4 w-4" /> Invoice
                    </button>
                    {/* Close — hidden on mobile, X button in header handles it */}
                    <button
                      onClick={() => setViewingBooking(null)}
                      className="border-edge-strong text-ink hover:bg-surface-subtle hidden rounded-lg border px-5 py-2.5 text-sm font-bold transition-colors sm:inline-flex"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>

              {/* Cancel Confirmation Dialog */}
              {showCancelConfirm && (
                <div className="animate-fadeIn fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                  <div className="bg-surface w-full max-w-sm overflow-hidden rounded-3xl p-6 shadow-2xl">
                    <h3 className="text-ink mb-2 text-xl font-bold">Cancel Booking</h3>
                    <p className="text-ink-subtle mb-4 text-sm">
                      Are you sure you want to cancel this booking? This action cannot be undone.
                    </p>
                    <div className="mb-6 space-y-1">
                      <label className="text-ink-subtle text-xs font-bold tracking-wider uppercase">
                        Reason for cancellation <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="E.g., Customer changed their mind..."
                        className="border-edge-strong h-24 w-full resize-none rounded-xl border p-3 text-sm outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
                      />
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={() => setShowCancelConfirm(false)}
                        className="border-edge-strong text-ink hover:bg-surface-subtle flex-1 rounded-xl border py-3 font-bold transition-colors"
                      >
                        Go Back
                      </button>
                      <button
                        onClick={handleCancelBooking}
                        disabled={!cancelReason.trim() || updateBookingMutation.isPending}
                        className="flex-1 rounded-xl bg-red-600 py-3 font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                      >
                        {updateBookingMutation.isPending ? 'Cancelling...' : 'Confirm'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>,
            document.body,
          )}
      </div>

      {!showWizard && !showCustomerForm && !showCalendarPicker && !showSuccessScreen && (
        <motion.button
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setShowWizard(true)}
          className="bg-brand hover:bg-brand-hover text-brand-contrast fixed right-4 bottom-24 z-30 flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl shadow-xl transition-colors md:right-8 md:bottom-8"
          title="Create Booking Wizard"
          aria-label="Create Booking"
        >
          <Plus className="h-7 w-7" />
        </motion.button>
      )}
    </>
  );
}
