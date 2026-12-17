/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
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
  ChevronDown,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { Booking, Customer, Asset, CustomerTier } from '@/types';
import type {
  ApiAsset,
  ApiBooking,
  ApiBookingAsset,
  ApiCustomer,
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
  Input,
  SelectInput,
  Textarea,
  SkeletonCard,
} from '@/components/ui';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '@/lib/motion';
import {
  extractCancellationReason,
  formatDate,
  getCurrencySymbol,
  getInclusiveRentalDays,
  isBookingCurrentlyActive,
  isBookingFuture,
  isBookingUpcoming,
  parseLocalDate,
  toLocalDateKey,
  toSafeDateISO,
} from '@/lib/utils';

export default function Bookings() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user, setMobileDockHidden } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);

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
      data.map((b: ApiBooking) => {
        const { cleanNotes, reason } = extractCancellationReason(b.notes);
        const bookedItems = b.booking_assets || [];
        const firstAssetName = bookedItems[0]?.assets?.name;
        const formattedAssetName = firstAssetName
          ? bookedItems.length > 1
            ? `${firstAssetName} +${bookedItems.length - 1} more`
            : firstAssetName
          : 'Multiple Items';
        return {
          id: b.id,
          customerId: b.customer_id,
          customerName: b.customers?.name || 'Unknown',
          customerEmail: b.customers?.email || '',
          customerPhone: b.customers?.phone || '',
          customerAvatar: b.customers?.avatar_url || '',
          customerTier: b.customers?.tier || 'Standard',
          assetName: formattedAssetName,
          rawStartDate: b.start_date,
          rawEndDate: b.end_date,
          startDate: formatDate(b.start_date),
          endDate: formatDate(b.end_date),
          status: b.status,
          details: cleanNotes,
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
          cancellationReason: b.cancellation_reason || reason,
        };
      }),
  });

  const { data: customers = [] } = useQuery<ApiCustomer[], Error, Customer[]>({
    queryKey: ['customers'],
    queryFn: async () => {
      const { data } = await api.get<ApiCustomer[]>('/customers');
      return data || [];
    },
    select: (data) =>
      data.map((c: ApiCustomer) => ({
        id: c.id,
        name: c.name,
        email: c.email || '',
        phone: c.phone || '',
        avatar: c.avatar_url || '',
        tier: c.tier || 'Standard',
        dob: c.dob,
      })),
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

  const createCustomerMutation = useMutation({
    mutationFn: (newCustomer: CreateCustomerPayload) => api.post('/customers', newCustomer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('Customer registered successfully!');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to register customer.'));
    },
  });

  const createBookingMutation = useMutation({
    mutationFn: (newBooking: CreateBookingPayload) => api.post('/bookings', newBooking),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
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
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setViewingBooking(null);
      setShowCancelConfirm(false);
      setCancelReason('');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update booking status.'));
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
      if (asset && asset.status !== 'Maintenance') return [asset];
    }
    return [];
  });

  useEffect(() => {
    if (!selectedCustomer && customers.length > 0) {
      setSelectedCustomer(customers[0]);
    }
  }, [customers, selectedCustomer]);

  useEffect(() => {
    if (selectedAssets.length === 0 && assets.length > 0 && initialSubView.prefillAssetId) {
      const asset = assets.find((a: Asset) => a.id === initialSubView.prefillAssetId);
      if (asset && asset.status !== 'Maintenance') {
        setSelectedAssets([asset]);
      }
    }
  }, [assets, selectedAssets.length, initialSubView.prefillAssetId]);
  const initialStartDateObj = React.useMemo(() => {
    const paramStart = searchParams.get('startDate');
    if (paramStart) {
      const parsed = parseLocalDate(paramStart);
      if (!isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }, [searchParams]);

  const [currentMonthView, setCurrentMonthView] = useState(() => {
    return new Date(initialStartDateObj.getFullYear(), initialStartDateObj.getMonth(), 1);
  });
  const [startDate, setStartDate] = useState(() => {
    return formatDate(initialStartDateObj);
  });
  const [endDate, setEndDate] = useState(() => {
    const paramEnd = searchParams.get('endDate');
    if (paramEnd) {
      const parsedEnd = parseLocalDate(paramEnd);
      if (!isNaN(parsedEnd.getTime())) return formatDate(parsedEnd);
      return paramEnd;
    }
    const d = new Date(initialStartDateObj);
    d.setDate(d.getDate() + 3);
    return formatDate(d);
  });

  useEffect(() => {
    const paramStart = searchParams.get('startDate');
    if (paramStart) {
      const parsedStart = parseLocalDate(paramStart);
      if (!isNaN(parsedStart.getTime())) {
        setStartDate(formatDate(parsedStart));
        setCurrentMonthView(new Date(parsedStart.getFullYear(), parsedStart.getMonth(), 1));
        if (!searchParams.get('endDate')) {
          const d = new Date(parsedStart);
          d.setDate(d.getDate() + 3);
          setEndDate(formatDate(d));
        }
      }
    }
    if (searchParams.get('openWizard') === 'true') {
      setShowWizard(true);
    }
    if (searchParams.get('openCustomerForm') === 'true') {
      setShowCustomerForm(true);
    }
  }, [searchParams]);

  const deepLinkBookingId = searchParams.get('bookingId');
  useEffect(() => {
    if (!deepLinkBookingId || bookings.length === 0) return;
    const match = bookings.find((b) => b.id === deepLinkBookingId);
    if (match) {
      if (match.status === 'Draft') setActiveTab('Drafts');
      else if (match.status === 'Completed' || match.status === 'Cancelled')
        setActiveTab('Completed');
      else if (isBookingCurrentlyActive(match.status, match.rawStartDate)) setActiveTab('Active');
      else setActiveTab('Upcoming');
      setViewingBooking(match);
    }
  }, [deepLinkBookingId, bookings]);
  const [isSelectingEndDate, setIsSelectingEndDate] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'Delivery' | 'Pickup'>('Delivery');
  const [insuranceType, setInsuranceType] = useState<'Premium' | 'Basic' | 'None'>('None');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [assetSearchQuery, setAssetSearchQuery] = useState('');
  const [wizardCategoryFilter, setWizardCategoryFilter] = useState('All');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [advanceCollected, setAdvanceCollected] = useState('');
  const [depositCollected, setDepositCollected] = useState('500');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank'>('UPI');
  const [discountType, setDiscountType] = useState<'Percentage' | 'Rupees'>('Rupees');
  const [discountValue, setDiscountValue] = useState('');
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);

  // Payment settlement inside Booking Details modal
  const [showRecordPayment, setShowRecordPayment] = useState(false);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');

  // Cancellation States
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [showSuccessScreen, setShowSuccessScreen] = useState(false);
  const [lastCreatedBookingIds, setLastCreatedBookingIds] = useState<string[]>([]);
  const [lastCreatedBooking, setLastCreatedBooking] = useState<Booking | null>(null);
  const [viewingBooking, setViewingBooking] = useState<Booking | null>(null);

  const isWizardOverlayActive =
    showWizard || showCustomerForm || showCalendarPicker || showSuccessScreen;

  useEffect(() => {
    setMobileDockHidden(isWizardOverlayActive);
    return () => setMobileDockHidden(false);
  }, [isWizardOverlayActive, setMobileDockHidden]);

  // Assets booked during the wizard's chosen [startDate, endDate] range
  const wizardConflictingAssetIds = React.useMemo(() => {
    const startKey = toLocalDateKey(startDate);
    const endKey = toLocalDateKey(endDate);
    if (!startKey || !endKey) return new Set<string>();

    const conflicts = new Set<string>();
    bookings.forEach((b: Booking) => {
      if (b.id === editingDraftId) return;
      if (['Completed', 'Cancelled', 'Draft'].includes(b.status)) return;
      const bStartKey = toLocalDateKey(b.rawStartDate || b.startDate);
      const bEndKey = toLocalDateKey(b.rawEndDate || b.endDate);
      if (!bStartKey || !bEndKey) return;
      if (bStartKey <= endKey && bEndKey >= startKey) {
        if (b.assetId) conflicts.add(b.assetId);
        b.rentedAssets?.forEach((ra) => {
          if (ra.id) conflicts.add(ra.id);
        });
      }
    });
    return conflicts;
  }, [bookings, startDate, endDate, editingDraftId]);

  const formatMoney = (value: number) =>
    value.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const wizardCategories = React.useMemo(() => {
    const unique = Array.from(new Set(assets.map((a: Asset) => a.category))).sort();
    return ['All', ...unique];
  }, [assets]);

  const groupedWizardAssets = React.useMemo(() => {
    const map = assets.reduce(
      (
        acc: Record<
          string,
          Asset & {
            quantity: number;
            availableAssets: Asset[];
            maintenanceCount: number;
            conflictCount: number;
          }
        >,
        asset: Asset,
      ) => {
        if (!acc[asset.name]) {
          acc[asset.name] = {
            ...asset,
            quantity: 0,
            availableAssets: [],
            maintenanceCount: 0,
            conflictCount: 0,
          };
        }
        if (asset.status === 'Maintenance') {
          acc[asset.name].maintenanceCount += 1;
        } else if (wizardConflictingAssetIds.has(asset.id)) {
          acc[asset.name].conflictCount += 1;
        } else {
          acc[asset.name].quantity += 1;
          acc[asset.name].availableAssets.push(asset);
        }
        return acc;
      },
      {},
    );
    return Object.values(map);
  }, [assets, wizardConflictingAssetIds]);

  const filteredWizardAssets = React.useMemo(() => {
    const q = assetSearchQuery.trim().toLowerCase();
    return groupedWizardAssets.filter((group) => {
      const isSelected = selectedAssets.some((a) => a.name === group.name);
      if (showSelectedOnly && !isSelected) return false;
      const matchesCategory =
        showSelectedOnly || wizardCategoryFilter === 'All' || group.category === wizardCategoryFilter;
      const matchesSearch =
        !q ||
        group.name.toLowerCase().includes(q) ||
        group.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [groupedWizardAssets, selectedAssets, showSelectedOnly, wizardCategoryFilter, assetSearchQuery]);

  const isBookingSubmitting = createBookingMutation.isPending || updateBookingMutation.isPending;

  useEffect(() => {
    if (!showWizard) return;
    setSelectedAssets((prev) => {
      const valid = prev.filter(
        (a) => a.status !== 'Maintenance' && !wizardConflictingAssetIds.has(a.id),
      );
      if (valid.length !== prev.length) {
        toast.warning('Removed item(s) unavailable for the newly selected dates.');
      }
      return valid;
    });
  }, [wizardConflictingAssetIds, showWizard]);

  // New Customer Form states
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustDob, setNewCustDob] = useState('');
  const [newCustTier, setNewCustTier] = useState<'Standard' | 'Premium' | 'VIP Gold'>('Standard');
  const [newCustIdUrl, setNewCustIdUrl] = useState('');
  const [showOptionalVerification, setShowOptionalVerification] = useState(false);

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
      return isBookingUpcoming(b.status, b.rawStartDate);
    }
    if (activeTab === 'Active') {
      return isBookingCurrentlyActive(b.status, b.rawStartDate);
    }
    if (activeTab === 'Drafts') {
      return b.status === 'Draft';
    }
    return b.status === 'Completed' || b.status === 'Cancelled';
  });

  const bookingSummary = React.useMemo(() => {
    const todayKey = toLocalDateKey();
    let upcoming = 0;
    let active = 0;
    let completed = 0;
    let drafts = 0;
    let pendingBalance = 0;
    let unpaidCount = 0;
    let todayHandovers = 0;
    let todayReturns = 0;
    let overdueReturns = 0;
    let overduePayments = 0;

    bookings.forEach((b: Booking) => {
      if (b.status === 'Draft') drafts++;
      else if (b.status === 'Completed' || b.status === 'Cancelled') completed++;
      else if (isBookingCurrentlyActive(b.status, b.rawStartDate)) active++;
      else if (isBookingUpcoming(b.status, b.rawStartDate)) upcoming++;

      if (b.status !== 'Cancelled' && b.status !== 'Draft') {
        const due = Math.max(0, b.total - (b.advancePaid || 0));
        if (due > 0) {
          pendingBalance += due;
          unpaidCount++;
        }
      }

      if (b.status === 'Completed' || b.status === 'Cancelled' || b.status === 'Draft') return;

      const sKey = toLocalDateKey(b.rawStartDate || b.startDate);
      const eKey = toLocalDateKey(b.rawEndDate || b.endDate);

      if (sKey === todayKey && !['Active', 'Out for Delivery'].includes(b.status)) {
        todayHandovers++;
      }
      if (eKey === todayKey && ['Active', 'Out for Delivery'].includes(b.status)) {
        todayReturns++;
      }
      if (eKey && eKey < todayKey && ['Active', 'Out for Delivery'].includes(b.status)) {
        overdueReturns++;
      }
      if (b.status === 'Overdue Payment') {
        overduePayments++;
      }
    });

    return {
      upcoming,
      active,
      completed,
      drafts,
      pendingBalance,
      unpaidCount,
      todayHandovers,
      todayReturns,
      todayTotal: todayHandovers + todayReturns,
      overdueReturns,
      overduePayments,
      urgentCount: overdueReturns + overduePayments,
    };
  }, [bookings]);

  const filteredCustomers = React.useMemo(() => {
    const q = customerSearchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (cust: Customer) =>
        cust.name.toLowerCase().includes(q) ||
        cust.email.toLowerCase().includes(q) ||
        (cust.phone && cust.phone.toLowerCase().includes(q)),
    );
  }, [customers, customerSearchQuery]);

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
        const raw = data.data as ApiCustomer;
        setSelectedCustomer({
          id: raw.id,
          name: raw.name,
          email: raw.email || '',
          phone: raw.phone || '',
          avatar: raw.avatar_url || '',
          tier: raw.tier || 'Standard',
          dob: raw.dob,
        });
        setShowCustomerForm(false);
        setShowOptionalVerification(false);
        setNewCustName('');
        setNewCustEmail('');
        setNewCustPhone('');
        setNewCustDob('');
        setNewCustTier('Standard');
        setNewCustIdUrl('');
      },
    });
  };

  const resetWizardState = () => {
    setEditingDraftId(null);
    setWizardStep(1);
    setCustomerSearchQuery('');
    setAssetSearchQuery('');
    setWizardCategoryFilter('All');
    setShowSelectedOnly(false);
    setSelectedAssets([]);
    setAdvanceCollected('');
    setDepositCollected('500');
    setDiscountValue('');
    setSpecialInstructions('');
    setInsuranceType('None');
  };

  // Handle creating or updating booking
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
    const itemTotal = Math.max(0, totalSubtotal + deliveryFee + totalInsurance - itemDiscount);
    const safeStart = toSafeDateISO(startDate);
    const safeEnd = toSafeDateISO(endDate);
    const finalStatus = isDraft ? 'Draft' : 'Ready for Pickup';
    const finalNotes =
      specialInstructions ||
      (isDraft ? 'Draft saved.' : 'Booking confirmed. Awaiting pickup or delivery.');

    const payload: CreateBookingPayload = {
      customer_id: selectedCustomer.id,
      asset_ids: assetIds,
      start_date: safeStart,
      end_date: safeEnd,
      status: finalStatus,
      total_amount: itemTotal,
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
      notes: finalNotes,
    };

    const buildSnapshot = (bookingId: string): Booking => ({
      id: bookingId,
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      customerEmail: selectedCustomer.email,
      customerPhone: selectedCustomer.phone,
      customerAvatar: selectedCustomer.avatar,
      customerTier: selectedCustomer.tier,
      assetName: selectedAssets[0]?.name || 'Multiple Items',
      rawStartDate: safeStart,
      rawEndDate: safeEnd,
      startDate: formatDate(safeStart),
      endDate: formatDate(safeEnd),
      status: finalStatus,
      details: finalNotes,
      total: itemTotal,
      subtotal: totalSubtotal,
      discount: itemDiscount,
      advancePaid: parseFloat(advanceCollected) || 0,
      securityDeposit: parseFloat(depositCollected) || 0,
      paymentMethod: payload.payment_method,
      discountType,
      discountValue: parseFloat(discountValue) || 0,
      deliveryType,
      insuranceType,
      rentedAssets: selectedAssets.map((a) => ({ id: a.id, name: a.name, rate: a.rate })),
    });

    if (editingDraftId) {
      updateBookingMutation.mutate(
        { id: editingDraftId, updates: payload },
        {
          onSuccess: (res) => {
            const savedId = res.data?.id || editingDraftId;
            setLastCreatedBookingIds([savedId]);
            setLastCreatedBooking(buildSnapshot(savedId));
            setEditingDraftId(null);
            setShowWizard(false);
            setShowSuccessScreen(true);
            toast.success(isDraft ? 'Draft updated!' : 'Booking confirmed!');
          },
        },
      );
      return;
    }

    createBookingMutation.mutate(payload, {
      onSuccess: (data) => {
        setLastCreatedBookingIds([data.data.id]);
        setLastCreatedBooking(buildSnapshot(data.data.id));
        setShowWizard(false);
        setShowSuccessScreen(true);
      },
    });
  };

  const handleEditDraft = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    const matchedCustomer =
      customers.find((c) => c.id === booking.customerId || c.email === booking.customerEmail) ||
      customers[0] ||
      null;
    const matchedAssets = (booking.rentedAssets || [])
      .map((ra) => assets.find((a) => a.id === ra.id))
      .filter((a): a is Asset => Boolean(a));

    setEditingDraftId(booking.id);
    setSelectedCustomer(matchedCustomer);
    setSelectedAssets(matchedAssets);
    if (booking.rawStartDate) {
      const parsed = parseLocalDate(booking.rawStartDate);
      if (!isNaN(parsed.getTime())) {
        setStartDate(formatDate(parsed));
        setCurrentMonthView(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
      }
    }
    if (booking.rawEndDate) {
      const parsedEnd = parseLocalDate(booking.rawEndDate);
      if (!isNaN(parsedEnd.getTime())) {
        setEndDate(formatDate(parsedEnd));
      }
    }
    setDeliveryType(booking.deliveryType || 'Pickup');
    setInsuranceType(booking.insuranceType || 'None');
    setAdvanceCollected(booking.advancePaid ? String(booking.advancePaid) : '');
    setDepositCollected(
      booking.securityDeposit !== undefined ? String(booking.securityDeposit) : '500',
    );
    if (booking.paymentMethod) setPaymentMethod(booking.paymentMethod);
    if (booking.discountType) setDiscountType(booking.discountType);
    setDiscountValue(booking.discountValue ? String(booking.discountValue) : '');
    setSpecialInstructions(booking.details === 'Draft saved.' ? '' : booking.details || '');
    setViewingBooking(null);
    setWizardStep(1);
    setShowWizard(true);
  };

  const handleRecordPayment = () => {
    if (!viewingBooking) return;
    const amount = parseFloat(paymentAmountInput);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Enter a valid payment amount.');
      return;
    }
    const newAdvance = (viewingBooking.advancePaid || 0) + amount;
    const remaining = Math.max(0, viewingBooking.total - newAdvance);
    const updates: UpdateBookingPayload = { advance_paid: newAdvance };
    if (viewingBooking.status === 'Overdue Payment' && remaining === 0) {
      updates.status = 'Ready for Pickup';
    }
    updateBookingMutation.mutate(
      { id: viewingBooking.id, updates },
      {
        onSuccess: () => {
          toast.success(
            remaining === 0
              ? 'Full balance recorded.'
              : `Payment recorded. Remaining balance: ${currencySymbol}${remaining.toFixed(2)}`,
          );
          setShowRecordPayment(false);
          setPaymentAmountInput('');
        },
      },
    );
  };

  const handleDownloadInvoice = (booking: Booking) => {
    downloadInvoice(booking, user?.businessName || 'Rentive', user?.currency || 'INR');
  };

  // Helper pricing
  const getDuration = () => {
    return getInclusiveRentalDays(startDate, endDate);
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
    if (isBookingFuture(booking.rawStartDate)) {
      toast.error(`Cannot hand over before scheduled start date (${booking.startDate}).`);
      return;
    }
    const nextStatus = booking.deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';
    updateBookingMutation.mutate(
      {
        id: booking.id,
        updates: { status: nextStatus },
      },
      {
        onSuccess: () => toast.success(`Booking marked ${nextStatus}.`),
      },
    );
  };

  const handleMarkReturned = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    if (isBookingFuture(booking.rawStartDate)) {
      toast.error(`Cannot mark a future booking returned before ${booking.startDate}.`);
      return;
    }
    updateBookingMutation.mutate(
      {
        id: booking.id,
        updates: { status: 'Completed' },
      },
      {
        onSuccess: () => toast.success('Item marked returned and inventory released.'),
      },
    );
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
      <div className="animate-fadeIn space-y-4 md:space-y-6">
        {/* 1. Main Bookings Dashboard Grid */}
        {!showWizard && !showCustomerForm && !showCalendarPicker && !showSuccessScreen && (
          <>
            <PageHeader
              title="Bookings"
              subtitle="Manage your property and asset reservations."
              hideTitleOnMobile
              actions={
                <div className="flex w-full items-center gap-2.5 md:w-auto">
                  <SearchInput
                    value={searchQuery}
                    onSearch={setSearchQuery}
                    placeholder="Search bookings, ID, assets..."
                    className="w-full md:w-72"
                  />
                  <div className="hidden shrink-0 md:block">
                    <Button
                      variant="primary"
                      size="md"
                      icon={<Plus className="h-4 w-4" />}
                      onClick={() => {
                        resetWizardState();
                        setShowWizard(true);
                      }}
                    >
                      New Booking
                    </Button>
                  </div>
                </div>
              }
            />

            {/* Slim Operational Strip (non-redundant with tabs) */}
            <div className="bg-surface border-edge flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-xs sm:px-5 sm:py-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="text-ink-muted text-[11px] font-semibold">Today</span>
                <span className="text-ink text-sm font-extrabold tabular-nums">
                  {bookingSummary.todayTotal}
                </span>
              </div>
              <div className="bg-edge h-4 w-px shrink-0" />
              <button
                type="button"
                onClick={() => {
                  if (bookingSummary.overdueReturns > 0) handleTabChange('Active');
                  else if (bookingSummary.overduePayments > 0) handleTabChange('Upcoming');
                }}
                className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 ${
                  bookingSummary.urgentCount > 0 ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <span className="text-ink-muted text-[11px] font-semibold">Overdue</span>
                <span
                  className={`text-sm font-extrabold tabular-nums ${
                    bookingSummary.urgentCount > 0 ? 'text-danger' : 'text-success'
                  }`}
                >
                  {bookingSummary.urgentCount}
                </span>
              </button>
              <div className="bg-edge h-4 w-px shrink-0" />
              <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                <span className="text-ink-muted text-[11px] font-semibold">Due</span>
                <span
                  className={`truncate text-sm font-extrabold tabular-nums ${
                    bookingSummary.pendingBalance > 0 ? 'text-brand' : 'text-success'
                  }`}
                >
                  {currencySymbol}
                  {bookingSummary.pendingBalance.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Segmented Control */}
            <Tabs
              layoutId="bookingsTabPill"
              value={activeTab}
              onChange={handleTabChange}
              options={[
                { value: 'Upcoming', label: 'Upcoming', badge: bookingSummary.upcoming },
                { value: 'Active', label: 'Active', badge: bookingSummary.active },
                { value: 'Completed', label: 'Completed' },
                { value: 'Drafts', label: 'Drafts', badge: bookingSummary.drafts },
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
                    onAction={() => {
                      resetWizardState();
                      setShowWizard(true);
                    }}
                    className="bg-surface border-edge-strong col-span-full rounded-2xl border border-dashed"
                  />
                ) : (
                  filteredBookings.map((booking: Booking) => {
                    const durationDays = getInclusiveRentalDays(
                      booking.rawStartDate || booking.startDate,
                      booking.rawEndDate || booking.endDate,
                    );
                    const balanceDue = Math.max(0, booking.total - (booking.advancePaid || 0));
                    const endKey = toLocalDateKey(booking.rawEndDate || booking.endDate);
                    const isOverdueReturn = Boolean(
                      endKey &&
                        endKey < toLocalDateKey() &&
                        ['Active', 'Out for Delivery'].includes(booking.status),
                    );

                    return (
                      <motion.div
                        key={booking.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={{ y: -2 }}
                        transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                        onClick={() => setViewingBooking(booking)}
                        className="bg-surface border-edge hover:border-brand/40 group flex cursor-pointer flex-col overflow-hidden rounded-2xl border shadow-sm transition-all hover:shadow-md"
                      >
                        <div className="border-edge bg-surface-alt/70 flex items-center justify-between gap-2 border-b px-4 py-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            {booking.customerAvatar ? (
                              <img
                                src={booking.customerAvatar}
                                alt={booking.customerName}
                                className="border-edge h-8 w-8 shrink-0 rounded-full border object-cover shadow-xs"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="bg-brand-tint text-brand border-brand/20 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold uppercase">
                                {booking.customerName
                                  .split(' ')
                                  .map((n: string) => n[0])
                                  .join('')
                                  .slice(0, 2)}
                              </div>
                            )}
                            <div className="flex min-w-0 items-baseline gap-1.5">
                              <span className="text-ink truncate text-sm font-bold">
                                {booking.customerName}
                              </span>
                              <span className="text-ink-muted shrink-0 font-mono text-[10px]">
                                #{booking.id.slice(0, 6)}
                              </span>
                            </div>
                          </div>
                          <StatusBadge
                            status={isOverdueReturn ? 'Overdue' : booking.status}
                            type="booking"
                          />
                        </div>

                        <div className="grow space-y-2 px-4 py-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-ink group-hover:text-brand line-clamp-1 text-base leading-snug font-bold transition-colors">
                              {booking.assetName}
                            </h3>
                            <span className="text-ink-muted inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold">
                              {booking.deliveryType === 'Delivery' ? (
                                <Truck className="text-brand h-3.5 w-3.5" />
                              ) : (
                                <Store className="text-brand h-3.5 w-3.5" />
                              )}
                              {booking.deliveryType}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="text-ink-secondary flex items-center gap-1.5 font-medium">
                              <CalendarDays className="text-brand h-3.5 w-3.5 shrink-0" />
                              <span>
                                {booking.startDate} – {booking.endDate} ·{' '}
                                <span className="text-ink font-semibold tabular-nums">
                                  {durationDays}d
                                </span>
                              </span>
                            </div>

                            {booking.status !== 'Cancelled' && booking.status !== 'Draft' && (
                              <span
                                className={`text-[11px] font-bold tabular-nums ${
                                  balanceDue > 0
                                    ? 'text-warning dark:text-amber-300'
                                    : 'text-success dark:text-green-400'
                                }`}
                              >
                                {balanceDue > 0
                                  ? `Due ${currencySymbol}${balanceDue.toLocaleString('en-IN')}`
                                  : 'Paid'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div
                          className="border-edge bg-surface-muted/60 flex items-center justify-between gap-2 border-t px-4 py-2.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-ink text-sm font-extrabold tabular-nums">
                              {currencySymbol}
                              {booking.total.toLocaleString('en-IN')}
                            </span>
                            {(activeTab === 'Upcoming' || activeTab === 'Active') &&
                              booking.customerPhone && (
                                <div className="flex items-center gap-1">
                                  <a
                                    href={`tel:${booking.customerPhone.replace(/[^\d+]/g, '')}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="border-edge bg-surface text-ink-secondary hover:text-brand hover:border-brand/40 flex h-8 w-8 items-center justify-center rounded-xl border transition-colors"
                                    title={`Call ${booking.customerName}`}
                                    aria-label={`Call ${booking.customerName}`}
                                  >
                                    <Phone className="h-3.5 w-3.5" />
                                  </a>
                                  <a
                                    href={`https://wa.me/${booking.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${booking.customerName}, regarding your ${booking.assetName} booking (${booking.startDate} - ${booking.endDate}).`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-green-200 bg-green-50 text-green-700 transition-colors hover:bg-green-100 dark:border-green-900/50 dark:bg-green-950/60 dark:text-green-400"
                                    title={`WhatsApp ${booking.customerName}`}
                                    aria-label={`WhatsApp ${booking.customerName}`}
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                  </a>
                                </div>
                              )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {booking.status === 'Draft' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={(e) => handleEditDraft(e, booking)}
                                >
                                  Edit Draft
                                </Button>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={(e) => handleCompleteDraft(e, booking)}
                                  disabled={updateBookingMutation.isPending}
                                >
                                  Confirm
                                </Button>
                              </>
                            )}
                            {(booking.status === 'Ready for Pickup' ||
                              booking.status === 'Upcoming') && (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={(e) => handleIssueItem(e, booking)}
                                disabled={
                                  updateBookingMutation.isPending ||
                                  isBookingFuture(booking.rawStartDate)
                                }
                                title={
                                  isBookingFuture(booking.rawStartDate)
                                    ? `Scheduled for ${booking.startDate}`
                                    : 'Hand over item to customer'
                                }
                              >
                                Handover
                              </Button>
                            )}
                            {(booking.status === 'Active' ||
                              booking.status === 'Out for Delivery') &&
                              !isBookingFuture(booking.rawStartDate) && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={(e) => handleMarkReturned(e, booking)}
                                  disabled={updateBookingMutation.isPending}
                                >
                                  Mark Returned
                                </Button>
                              )}
                            <div className="hidden sm:block">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setViewingBooking(booking)}
                              >
                                Details
                              </Button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            )}
          </>
        )}

        {/* 2. Create Booking Wizard Container */}
        {showWizard && (() => {
          const wizardSteps = [
            { step: 1 as const, label: 'Customer' },
            { step: 2 as const, label: 'Items' },
            { step: 3 as const, label: 'Details' },
            { step: 4 as const, label: 'Review' },
          ];
          const currentStepMeta = wizardSteps.find((s) => s.step === wizardStep)!;
          const durationDays = getDuration();
          const selectedDailyTotal = selectedAssets.reduce((sum, a) => sum + a.rate, 0);
          const rentSubtotal = selectedAssets.reduce((sum, a) => sum + a.rate * durationDays, 0);
          const netTotal = calculateTotal();
          const advanceNum = parseFloat(advanceCollected) || 0;
          const depositNum = parseFloat(depositCollected) || 0;
          const payingNow = advanceNum + depositNum;
          const balanceDue = Math.max(0, netTotal - advanceNum);
          const isPaymentMethodDisabled = advanceNum === 0 && depositNum === 0;
          const wizardMaxWidth =
            wizardStep === 2 || wizardStep === 4 ? 'max-w-5xl' : 'max-w-2xl';

          return (
            <div ref={wizardRef} className={`mx-auto ${wizardMaxWidth} space-y-4 pb-24 sm:pb-6 md:space-y-6`}>
              {/* Sticky Header */}
              <header className="bg-canvas/90 border-edge sticky top-[65px] z-20 -mx-4 flex items-center justify-between border-b px-4 py-2.5 backdrop-blur-md md:top-0 md:mx-0 md:px-0 md:py-3">
                <button
                  type="button"
                  aria-label={wizardStep > 1 ? 'Previous step' : 'Close wizard'}
                  onClick={() => {
                    if (wizardStep > 1) setWizardStep((wizardStep - 1) as 1 | 2 | 3 | 4);
                    else {
                      setShowWizard(false);
                      resetWizardState();
                    }
                  }}
                  className="hover:bg-surface-subtle text-brand -ml-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0 text-center">
                  <h1 className="text-ink truncate text-base font-bold sm:text-xl">
                    {editingDraftId ? 'Edit Draft Booking' : 'New Booking'}
                  </h1>
                  <p className="text-ink-muted text-[11px] font-semibold sm:hidden">
                    Step {wizardStep} of 4 &middot; {currentStepMeta.label}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Cancel booking"
                  onClick={() => {
                    setShowWizard(false);
                    resetWizardState();
                  }}
                  className="hover:bg-surface-subtle text-ink-subtle -mr-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              {/* Mobile Compact Progress Bar */}
              <div className="bg-surface border-edge rounded-xl border px-3.5 py-2.5 shadow-xs sm:hidden">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                  <span className="text-brand">{currentStepMeta.label}</span>
                  <span className="text-ink-muted tabular-nums">{wizardStep}/4</span>
                </div>
                <div className="bg-surface-muted h-1.5 w-full overflow-hidden rounded-full">
                  <motion.div
                    initial={false}
                    animate={{ width: `${(wizardStep / 4) * 100}%` }}
                    transition={SPRING_SNAPPY}
                    className="bg-brand h-full rounded-full"
                  />
                </div>
              </div>

              {/* Tablet/Desktop Clickable Stepper */}
              <div className="bg-surface border-edge hidden rounded-2xl border p-4 shadow-xs sm:block">
                <div className="relative mx-auto flex max-w-md items-center justify-between text-center">
                  <div className="bg-edge-strong absolute top-4 right-7 left-7 z-0 h-0.5">
                    <motion.div
                      initial={false}
                      animate={{ width: `${(wizardStep - 1) * 33.33}%` }}
                      transition={SPRING_SNAPPY}
                      className="bg-brand h-full rounded-full"
                    />
                  </div>

                  {wizardSteps.map((s) => {
                    const isCompleted = wizardStep > s.step;
                    const isCurrent = wizardStep === s.step;
                    return (
                      <button
                        key={s.step}
                        type="button"
                        disabled={!isCompleted}
                        onClick={() => isCompleted && setWizardStep(s.step)}
                        className={`bg-surface relative z-10 flex flex-col items-center gap-1.5 px-2 ${
                          isCompleted ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all ${
                            isCompleted || isCurrent
                              ? 'bg-brand text-brand-contrast shadow-sm'
                              : 'bg-surface-muted text-ink-subtle border-edge border'
                          } ${isCompleted ? 'hover:scale-105' : ''}`}
                        >
                          {isCompleted ? <Check className="h-4 w-4" /> : s.step}
                        </div>
                        <span
                          className={`text-[10px] font-bold tracking-wider uppercase ${
                            isCompleted || isCurrent ? 'text-brand' : 'text-ink-muted'
                          }`}
                        >
                          {s.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* STEP 1: Select Customer */}
              {wizardStep === 1 && (
                <div className="animate-fadeIn space-y-4">
                  <div className="space-y-2.5">
                    <SearchInput
                      value={customerSearchQuery}
                      onSearch={setCustomerSearchQuery}
                      placeholder="Search customer by name, email, or phone..."
                    />
                    <button
                      type="button"
                      onClick={() => setShowCustomerForm(true)}
                      className="border-brand/70 text-brand hover:bg-brand-tint bg-surface flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-bold transition-colors"
                    >
                      <UserPlus className="h-4 w-4" />
                      Create New Customer Profile
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                      {customerSearchQuery.trim() ? 'Matching Customers' : 'Recent Customers'}
                    </h3>

                    {filteredCustomers.length === 0 ? (
                      <div className="bg-surface border-edge-strong rounded-2xl border border-dashed p-6 text-center">
                        <p className="text-ink-muted mb-3 text-sm">
                          No customers match &ldquo;{customerSearchQuery}&rdquo;.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          icon={<UserPlus className="h-4 w-4" />}
                          onClick={() => setShowCustomerForm(true)}
                        >
                          Register New Customer
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredCustomers.map((cust: Customer) => {
                          const isSelected = selectedCustomer?.id === cust.id;
                          return (
                            <button
                              key={cust.id}
                              type="button"
                              onClick={() => setSelectedCustomer(cust)}
                              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-left shadow-sm transition-all md:p-4 ${
                                isSelected
                                  ? 'border-brand bg-brand-tint'
                                  : 'border-edge bg-surface hover:border-edge-strong'
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                <img
                                  src={
                                    cust.avatar ||
                                    `https://ui-avatars.com/api/?name=${encodeURIComponent(cust.name || 'C')}&background=F3F4F6&color=4B5563`
                                  }
                                  alt={cust.name}
                                  className="border-edge h-10 w-10 shrink-0 rounded-full border object-cover shadow-xs md:h-12 md:w-12"
                                  referrerPolicy="no-referrer"
                                />
                                <div className="min-w-0 flex-1">
                                  <h4 className="text-ink truncate text-sm font-bold">
                                    {cust.name}
                                  </h4>
                                  <p className="text-ink-subtle truncate text-xs">{cust.email}</p>
                                  {cust.phone && (
                                    <p className="text-ink-muted truncate text-[11px] tabular-nums">
                                      {cust.phone}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-1.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                    cust.tier === 'VIP Gold'
                                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                                      : cust.tier === 'Premium'
                                        ? 'bg-brand-tint text-brand'
                                        : 'bg-surface-muted text-ink-muted'
                                  }`}
                                >
                                  {cust.tier}
                                </span>
                                {isSelected && (
                                  <span className="bg-brand text-brand-contrast flex h-5 w-5 items-center justify-center rounded-full">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Tablet/Desktop Sticky Action Footer */}
                  <div className="border-edge-strong/60 bg-surface/90 sticky bottom-4 z-20 hidden items-center justify-between gap-4 rounded-2xl border p-4 shadow-lg backdrop-blur-xl sm:flex">
                    <div className="min-w-0">
                      <p className="text-ink-muted text-[11px] font-semibold uppercase tracking-wider">
                        Selected Client
                      </p>
                      <p className="text-ink truncate text-sm font-bold">
                        {selectedCustomer ? selectedCustomer.name : 'Choose a customer to continue'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      disabled={!selectedCustomer}
                      onClick={() => setWizardStep(2)}
                      className="shrink-0"
                    >
                      Continue to Items <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Mobile Floating Frosted Action Bar */}
                  {!showCalendarPicker &&
                    !showCustomerForm &&
                    !showSuccessScreen &&
                    createPortal(
                    <div className="border-edge-strong/60 bg-surface/92 fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-xl backdrop-blur-xl sm:hidden">
                      <div className="min-w-0">
                        <p className="text-ink-muted text-[10px] font-bold tracking-wider uppercase">
                          Selected
                        </p>
                        <p className="text-ink truncate text-xs font-bold">
                          {selectedCustomer ? selectedCustomer.name : 'None yet'}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        disabled={!selectedCustomer}
                        onClick={() => setWizardStep(2)}
                        className="shrink-0"
                      >
                        Continue <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>,
                    document.body,
                  )}
                </div>
              )}

              {/* STEP 2: Select Dates & Items */}
              {wizardStep === 2 && (
                <div className="animate-fadeIn space-y-4">
                  {/* Inline Rental Dates Selector */}
                  <button
                    type="button"
                    onClick={() => setShowCalendarPicker(true)}
                    className="bg-surface border-edge hover:border-brand flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-left shadow-sm transition-colors md:p-4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="bg-brand-tint text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl md:h-10 md:w-10">
                        <CalendarIcon className="h-4 w-4 md:h-5 md:w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-ink-subtle text-[10px] font-bold tracking-wider uppercase">
                            Rental Dates
                          </span>
                          <span className="bg-brand-tint text-brand rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums">
                            {durationDays}d
                          </span>
                        </div>
                        <span className="text-ink block truncate text-sm font-bold tabular-nums">
                          {startDate} &rarr; {endDate}
                        </span>
                      </div>
                    </div>
                    <span className="text-brand shrink-0 text-xs font-bold">Change</span>
                  </button>

                  {/* Search + Category Chips */}
                  <div className="space-y-2.5">
                    <SearchInput
                      value={assetSearchQuery}
                      onSearch={setAssetSearchQuery}
                      placeholder="Search equipment or categories..."
                    />
                    <div className="no-scrollbar -mx-4 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0">
                      <div className="flex w-max items-center gap-1.5">
                        {selectedAssets.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowSelectedOnly((prev) => !prev)}
                            className={`h-8.5 cursor-pointer rounded-full px-3 text-xs font-bold whitespace-nowrap tabular-nums transition-all ${
                              showSelectedOnly
                                ? 'bg-brand text-brand-contrast shadow-xs'
                                : 'bg-brand-tint text-brand border-brand/30 border'
                            }`}
                          >
                            Selected ({selectedAssets.length})
                          </button>
                        )}
                        {wizardCategories.map((cat) => {
                          const isActive = !showSelectedOnly && wizardCategoryFilter === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setShowSelectedOnly(false);
                                setWizardCategoryFilter(cat);
                              }}
                              className={`h-8.5 cursor-pointer rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-all ${
                                isActive
                                  ? 'bg-brand text-brand-contrast shadow-xs'
                                  : 'bg-surface border-edge text-ink-secondary hover:bg-surface-muted border'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Responsive Asset List: Horizontal on mobile, 2-col tablet, 3-col desktop */}
                  {filteredWizardAssets.length === 0 ? (
                    <div className="bg-surface border-edge-strong rounded-2xl border border-dashed p-6 text-center">
                      <p className="text-ink-muted mb-3 text-sm">
                        No equipment matches your current filter.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setAssetSearchQuery('');
                          setWizardCategoryFilter('All');
                          setShowSelectedOnly(false);
                        }}
                      >
                        Clear Filters
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                      {filteredWizardAssets.map((group) => {
                        const selectedCount = selectedAssets.filter(
                          (a) => a.name === group.name,
                        ).length;
                        const isSelected = selectedCount > 0;
                        const isUnavailable = group.quantity === 0;
                        const unavailableLabel =
                          group.conflictCount > 0 ? 'Booked' : 'Maint';

                        const addOne = () => {
                          if (selectedCount >= group.quantity) return;
                          const unselected = group.availableAssets.find(
                            (a: Asset) => !selectedAssets.some((sa: Asset) => sa.id === a.id),
                          );
                          if (unselected) setSelectedAssets((prev) => [...prev, unselected]);
                        };

                        const removeOne = () => {
                          setSelectedAssets((prev) => {
                            const index = prev.findIndex((a) => a.name === group.name);
                            if (index === -1) return prev;
                            const next = [...prev];
                            next.splice(index, 1);
                            if (next.length === 0) setShowSelectedOnly(false);
                            return next;
                          });
                        };

                        return (
                          <div
                            key={group.id}
                            onClick={() => {
                              if (!isUnavailable) addOne();
                            }}
                            className={`bg-surface relative flex items-center gap-3 overflow-hidden rounded-2xl border p-3 shadow-sm transition-all sm:flex-col sm:items-stretch sm:gap-0 sm:p-0 ${
                              isUnavailable
                                ? 'cursor-not-allowed opacity-60 grayscale'
                                : `cursor-pointer ${
                                    isSelected
                                      ? 'border-brand ring-brand/20 ring-1'
                                      : 'border-edge hover:border-edge-strong'
                                  }`
                            }`}
                          >
                            <div className="bg-surface-muted h-20 w-20 shrink-0 overflow-hidden rounded-xl sm:h-36 sm:w-full sm:rounded-none">
                              <img
                                src={group.image}
                                alt={group.name}
                                className="h-full w-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col justify-between gap-1 sm:p-3.5">
                              <div className="min-w-0">
                                <span className="text-ink-subtle block truncate text-[10px] font-bold tracking-wider uppercase">
                                  {group.category}
                                </span>
                                <h3 className="text-ink truncate text-sm font-bold">
                                  {group.name}
                                </h3>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 sm:justify-between">
                                <span className="text-brand text-xs font-extrabold tabular-nums">
                                  {currencySymbol}
                                  {group.rate.toLocaleString('en-IN')}
                                  <span className="text-ink-muted font-medium">/day</span>
                                </span>
                                <span
                                  className={`text-[10px] font-bold tabular-nums ${
                                    isUnavailable
                                      ? group.conflictCount > 0
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : 'text-ink-muted'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                  }`}
                                >
                                  {isUnavailable ? unavailableLabel : `${group.quantity} avail`}
                                </span>
                              </div>
                            </div>

                            {/* Quantity Stepper / Add Button */}
                            <div
                              className="shrink-0 sm:absolute sm:top-2.5 sm:right-2.5 sm:z-20"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isSelected ? (
                                <div className="bg-surface border-brand flex h-9 items-center overflow-hidden rounded-xl border shadow-sm">
                                  <button
                                    type="button"
                                    aria-label={`Remove one ${group.name}`}
                                    onClick={removeOne}
                                    className="hover:bg-surface-subtle text-brand flex h-full w-8 cursor-pointer items-center justify-center text-base font-bold transition-colors"
                                  >
                                    -
                                  </button>
                                  <span className="text-ink min-w-5 text-center text-xs font-bold tabular-nums">
                                    {selectedCount}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Add one ${group.name}`}
                                    onClick={addOne}
                                    disabled={selectedCount >= group.quantity}
                                    className="hover:bg-surface-subtle text-brand flex h-full w-8 cursor-pointer items-center justify-center text-base font-bold transition-colors disabled:opacity-40"
                                  >
                                    +
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isUnavailable}
                                  aria-label={`Add ${group.name}`}
                                  onClick={addOne}
                                  className={`bg-surface/90 flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border shadow-xs transition-colors disabled:cursor-not-allowed ${
                                    isUnavailable
                                      ? 'border-edge text-ink-faint'
                                      : 'border-edge-strong text-brand hover:bg-brand-tint'
                                  }`}
                                >
                                  <Plus className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Tablet/Desktop Sticky Action Footer */}
                  <div className="border-edge-strong/60 bg-surface/90 sticky bottom-4 z-20 hidden items-center justify-between gap-4 rounded-2xl border p-4 shadow-lg backdrop-blur-xl sm:flex">
                    <div className="min-w-0">
                      <p className="text-ink-muted text-xs font-semibold tabular-nums">
                        {selectedAssets.length} Item{selectedAssets.length !== 1 ? 's' : ''} &middot;{' '}
                        {currencySymbol}
                        {selectedDailyTotal.toLocaleString('en-IN')}/day
                      </p>
                      <p className="text-ink text-lg font-bold tabular-nums">
                        {currencySymbol}
                        {rentSubtotal.toLocaleString('en-IN')}{' '}
                        <span className="text-ink-muted text-xs font-medium">
                          est. ({durationDays}d)
                        </span>
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      disabled={selectedAssets.length === 0}
                      onClick={() => setWizardStep(3)}
                      className="shrink-0"
                    >
                      Continue <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Mobile Floating Frosted Action Bar */}
                  {!showCalendarPicker &&
                    !showCustomerForm &&
                    !showSuccessScreen &&
                    createPortal(
                    <div className="border-edge-strong/60 bg-surface/92 fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-xl backdrop-blur-xl sm:hidden">
                      <div className="min-w-0">
                        <p className="text-ink-muted text-[11px] font-semibold tabular-nums">
                          {selectedAssets.length} item{selectedAssets.length !== 1 ? 's' : ''} &middot;{' '}
                          {durationDays}d
                        </p>
                        <p className="text-ink truncate text-sm font-bold tabular-nums">
                          {currencySymbol}
                          {rentSubtotal.toLocaleString('en-IN')}{' '}
                          <span className="text-ink-muted text-[10px] font-medium">
                            ({currencySymbol}
                            {selectedDailyTotal.toLocaleString('en-IN')}/d)
                          </span>
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        disabled={selectedAssets.length === 0}
                        onClick={() => setWizardStep(3)}
                        className="shrink-0"
                      >
                        Continue <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>,
                    document.body,
                  )}
                </div>
              )}

              {/* STEP 3: Booking Details */}
              {wizardStep === 3 && (
                <div className="animate-fadeIn space-y-4">
                  {/* Rental Period */}
                  <button
                    type="button"
                    onClick={() => setShowCalendarPicker(true)}
                    className="bg-surface border-edge hover:border-brand flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left shadow-sm transition-colors md:p-4"
                  >
                    <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4">
                      <div className="min-w-0">
                        <span className="text-ink-subtle block text-[10px] font-bold tracking-wider uppercase">
                          Start Date
                        </span>
                        <span className="text-ink mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular-nums">
                          <CalendarIcon className="text-brand h-4 w-4 shrink-0" />
                          <span className="truncate">{startDate}</span>
                        </span>
                      </div>
                      <div className="min-w-0 sm:border-edge sm:border-l sm:pl-4">
                        <span className="text-ink-subtle block text-[10px] font-bold tracking-wider uppercase">
                          End Date
                        </span>
                        <span className="text-ink mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular-nums">
                          <CalendarIcon className="text-brand h-4 w-4 shrink-0" />
                          <span className="truncate">{endDate}</span>
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="bg-brand-tint text-brand rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums">
                        {durationDays} Day{durationDays !== 1 ? 's' : ''}
                      </span>
                      <span className="text-brand text-xs font-bold">Change</span>
                    </div>
                  </button>

                  {/* Delivery Type */}
                  <section className="space-y-2.5">
                    <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                      Fulfillment Method
                    </h2>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="cursor-pointer">
                        <input
                          type="radio"
                          name="delivery_type"
                          checked={deliveryType === 'Delivery'}
                          onChange={() => setDeliveryType('Delivery')}
                          className="sr-only"
                        />
                        <div
                          className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 p-3.5 transition-all md:h-28 md:flex-col md:gap-1.5 md:p-4 ${
                            deliveryType === 'Delivery'
                              ? 'border-brand bg-brand-tint shadow-sm'
                              : 'border-edge bg-surface hover:border-edge-strong'
                          }`}
                        >
                          <Truck className="text-brand h-6 w-6 shrink-0 md:h-7 md:w-7" />
                          <div className="text-left md:text-center">
                            <span className="text-ink block text-sm font-bold">Delivery</span>
                            <span className="text-ink-subtle block text-[11px] tabular-nums">
                              +{currencySymbol}50.00
                            </span>
                          </div>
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
                          className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 p-3.5 transition-all md:h-28 md:flex-col md:gap-1.5 md:p-4 ${
                            deliveryType === 'Pickup'
                              ? 'border-brand bg-brand-tint shadow-sm'
                              : 'border-edge bg-surface hover:border-edge-strong'
                          }`}
                        >
                          <Store className="text-ink-subtle h-6 w-6 shrink-0 md:h-7 md:w-7" />
                          <div className="text-left md:text-center">
                            <span className="text-ink block text-sm font-bold">Pickup</span>
                            <span className="text-brand block text-[11px] font-semibold">Free</span>
                          </div>
                        </div>
                      </label>
                    </div>
                  </section>

                  {/* Payment & Discount Card */}
                  <section className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:p-5">
                    <h2 className="text-ink-subtle border-edge border-b pb-2 text-xs font-bold tracking-widest uppercase">
                      Payment &amp; Discount
                    </h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        label={`Advance Collected (${currencySymbol})`}
                        type="number"
                        min="0"
                        step="any"
                        value={advanceCollected}
                        onChange={(e) => setAdvanceCollected(e.target.value)}
                        placeholder="0.00"
                        inputClassName="tabular-nums"
                      />
                      <Input
                        label={`Security Deposit (${currencySymbol})`}
                        type="number"
                        min="0"
                        step="any"
                        value={depositCollected}
                        onChange={(e) => setDepositCollected(e.target.value)}
                        placeholder="500"
                        inputClassName="tabular-nums"
                      />
                    </div>

                    <div className="border-edge space-y-2 border-t pt-3">
                      <label className="text-ink-muted ml-0.5 block text-[11px] font-bold tracking-wider uppercase">
                        Payment Method
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {(['Cash', 'UPI', 'Card', 'Bank'] as const).map((method) => (
                          <button
                            key={method}
                            type="button"
                            disabled={isPaymentMethodDisabled}
                            onClick={() => setPaymentMethod(method)}
                            className={`h-10 cursor-pointer rounded-xl border text-xs font-bold transition-all ${
                              isPaymentMethodDisabled
                                ? 'bg-surface-muted border-edge text-ink-muted cursor-not-allowed'
                                : paymentMethod === method
                                  ? 'bg-brand text-brand-contrast border-brand shadow-sm'
                                  : 'bg-surface border-edge-strong text-ink hover:border-brand'
                            }`}
                          >
                            {method}
                          </button>
                        ))}
                      </div>
                      {isPaymentMethodDisabled && (
                        <p className="text-ink-muted text-[11px]">
                          Enter an advance or security deposit to select a payment method.
                        </p>
                      )}
                    </div>

                    <div className="border-edge space-y-2 border-t pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink-muted ml-0.5 text-[11px] font-bold tracking-wider uppercase">
                          Apply Discount
                        </span>
                        <div className="bg-surface-muted flex rounded-lg p-1">
                          <button
                            type="button"
                            onClick={() => setDiscountType('Rupees')}
                            className={`cursor-pointer rounded-md px-3 py-1 text-xs font-bold transition-all ${
                              discountType === 'Rupees'
                                ? 'bg-surface text-brand shadow-sm'
                                : 'text-ink-subtle'
                            }`}
                          >
                            {currencySymbol}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDiscountType('Percentage')}
                            className={`cursor-pointer rounded-md px-3 py-1 text-xs font-bold transition-all ${
                              discountType === 'Percentage'
                                ? 'bg-surface text-brand shadow-sm'
                                : 'text-ink-subtle'
                            }`}
                          >
                            %
                          </button>
                        </div>
                      </div>
                      <Input
                        label={
                          discountType === 'Percentage'
                            ? 'Discount Percentage (%)'
                            : `Discount Amount (${currencySymbol})`
                        }
                        type="number"
                        min="0"
                        max={discountType === 'Percentage' ? 100 : undefined}
                        step="any"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        placeholder={discountType === 'Percentage' ? 'e.g. 10' : 'e.g. 50'}
                        inputClassName="tabular-nums"
                      />
                    </div>
                  </section>

                  {/* Instructions */}
                  <section className="bg-surface border-edge rounded-2xl border p-4 shadow-sm md:p-5">
                    <Textarea
                      label="Further Instructions"
                      rows={3}
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="Add any special notes or instructions for this booking..."
                    />
                  </section>

                  {/* Tablet/Desktop Sticky Action Footer */}
                  <div className="border-edge-strong/60 bg-surface/90 sticky bottom-4 z-20 hidden items-center justify-between gap-4 rounded-2xl border p-4 shadow-lg backdrop-blur-xl sm:flex">
                    <div>
                      <p className="text-ink-muted text-xs font-semibold">
                        Total Est.{advanceNum > 0 ? ` · Balance ${currencySymbol}${formatMoney(balanceDue)}` : ''}
                      </p>
                      <p className="text-ink text-xl font-bold tabular-nums">
                        {currencySymbol}
                        {formatMoney(netTotal)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      onClick={() => setWizardStep(4)}
                      className="shrink-0"
                    >
                      Review Booking <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Mobile Floating Frosted Action Bar */}
                  {!showCalendarPicker &&
                    !showCustomerForm &&
                    !showSuccessScreen &&
                    createPortal(
                    <div className="border-edge-strong/60 bg-surface/92 fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-xl backdrop-blur-xl sm:hidden">
                      <div className="min-w-0">
                        <p className="text-ink-muted text-[10px] font-bold tracking-wider uppercase">
                          Est. Total
                        </p>
                        <p className="text-ink truncate text-base font-bold tabular-nums">
                          {currencySymbol}
                          {formatMoney(netTotal)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        onClick={() => setWizardStep(4)}
                        className="shrink-0"
                      >
                        Review <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>,
                    document.body,
                  )}
                </div>
              )}

              {/* STEP 4: Review Booking */}
              {wizardStep === 4 && (
                <div className="animate-fadeIn grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-6">
                  {/* Left Column: Details */}
                  <div className="space-y-4 lg:col-span-7">
                    {/* Customer summary */}
                    <section className="bg-surface border-edge space-y-3.5 rounded-2xl border p-4 shadow-sm md:p-5">
                      <div className="border-edge flex items-center justify-between border-b pb-2.5">
                        <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                          Client Information
                        </h3>
                        <button
                          type="button"
                          onClick={() => setWizardStep(1)}
                          className="text-brand cursor-pointer text-xs font-bold hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <div className="flex items-center gap-3.5">
                        <img
                          src={
                            selectedCustomer?.avatar ||
                            `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedCustomer?.name || 'C')}&background=F3F4F6&color=4B5563`
                          }
                          alt={selectedCustomer?.name}
                          className="border-edge h-11 w-11 shrink-0 rounded-full border object-cover shadow-xs md:h-12 md:w-12"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <h4 className="text-ink truncate text-base font-bold">
                            {selectedCustomer?.name}
                          </h4>
                          <span className="text-brand mt-0.5 inline-flex items-center gap-1 text-xs font-semibold">
                            <Shield className="h-3.5 w-3.5 shrink-0" /> {selectedCustomer?.tier}{' '}
                            Member
                          </span>
                        </div>
                      </div>
                      <div className="border-edge text-ink-subtle flex flex-col gap-1.5 border-t pt-2.5 text-xs sm:flex-row sm:flex-wrap sm:gap-x-5">
                        <div className="flex min-w-0 items-center gap-2">
                          <Mail className="text-ink-muted h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{selectedCustomer?.email}</span>
                        </div>
                        {selectedCustomer?.phone && (
                          <div className="flex min-w-0 items-center gap-2">
                            <Phone className="text-ink-muted h-3.5 w-3.5 shrink-0" />
                            <span className="truncate tabular-nums">
                              {selectedCustomer.phone}
                            </span>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* Rental Dates Card */}
                    <section className="bg-surface border-edge space-y-3.5 rounded-2xl border p-4 shadow-sm md:p-5">
                      <div className="border-edge flex items-center justify-between border-b pb-2.5">
                        <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                          Rental Period
                        </h3>
                        <button
                          type="button"
                          onClick={() => setWizardStep(3)}
                          className="text-brand cursor-pointer text-xs font-bold hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="min-w-0 flex-col gap-0.5">
                          <span className="text-ink-muted block text-[10px] font-bold uppercase">
                            Pickup
                          </span>
                          <span className="text-ink block text-base font-bold whitespace-nowrap tabular-nums sm:text-xl">
                            {startDate}
                          </span>
                          <span className="text-ink-subtle block text-xs">10:00 AM</span>
                        </div>
                        <div className="bg-surface-subtle text-ink-subtle flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
                          <ArrowRight className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 text-right">
                          <span className="text-ink-muted block text-[10px] font-bold uppercase">
                            Return
                          </span>
                          <span className="text-ink block text-base font-bold whitespace-nowrap tabular-nums sm:text-xl">
                            {endDate}
                          </span>
                          <span className="text-ink-subtle block text-xs">12:00 PM</span>
                        </div>
                      </div>
                      <div className="bg-surface-subtle flex items-center justify-center gap-2 rounded-xl p-2.5">
                        <CalendarIcon className="text-brand h-4 w-4" />
                        <span className="text-ink text-xs font-bold tabular-nums">
                          Total Duration: {durationDays} Day{durationDays !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </section>

                    {/* Equipment Card */}
                    <section className="bg-surface border-edge space-y-3.5 rounded-2xl border p-4 shadow-sm md:p-5">
                      <div className="border-edge flex items-center justify-between border-b pb-2.5">
                        <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                          Selected Equipment
                        </h3>
                        <button
                          type="button"
                          onClick={() => setWizardStep(2)}
                          className="text-brand cursor-pointer text-xs font-bold hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <div className="space-y-3">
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
                          <div key={group.id} className="flex gap-3">
                            <img
                              src={group.image}
                              alt={group.name}
                              className="border-edge h-14 w-14 shrink-0 rounded-xl border object-cover sm:h-16 sm:w-16"
                              referrerPolicy="no-referrer"
                            />
                            <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                              <div className="min-w-0">
                                <span className="text-ink block truncate text-sm font-bold">
                                  {group.name}
                                </span>
                                <span className="text-ink-subtle block truncate text-xs font-mono">
                                  {group.sku} {group.quantity > 1 && `(${group.quantity} units)`}
                                </span>
                              </div>
                              <div className="text-ink-subtle flex items-end justify-between gap-2 pt-1 text-xs tabular-nums">
                                <span>
                                  {group.quantity}x @ {currencySymbol}
                                  {group.rate.toLocaleString('en-IN')}/day
                                </span>
                                <strong className="text-ink">
                                  {currencySymbol}
                                  {formatMoney(group.rate * group.quantity * durationDays)}
                                </strong>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>

                  {/* Right Column: Sticky Payment Summary & Actions */}
                  <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
                    <section className="bg-surface-muted border-edge-strong space-y-3 rounded-2xl border p-4 md:p-5">
                      <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
                        Payment Summary
                      </h3>

                      <div className="text-ink-subtle flex items-center justify-between gap-2 text-sm tabular-nums">
                        <span>
                          Rent ({selectedAssets.length} item
                          {selectedAssets.length !== 1 ? 's' : ''} &times; {durationDays}d)
                        </span>
                        <span>
                          {currencySymbol}
                          {formatMoney(rentSubtotal)}
                        </span>
                      </div>

                      {deliveryType === 'Delivery' && (
                        <div className="text-ink-subtle flex items-center justify-between text-sm tabular-nums">
                          <span>Delivery Courier Fee</span>
                          <span>{currencySymbol}50.00</span>
                        </div>
                      )}

                      {parseFloat(discountValue) > 0 && (
                        <div className="flex items-center justify-between text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                          <span>
                            Discount (
                            {discountType === 'Percentage'
                              ? `${discountValue}%`
                              : `${currencySymbol}${discountValue}`}
                            )
                          </span>
                          <span>
                            -{currencySymbol}
                            {formatMoney(getDiscountAmount(rentSubtotal))}
                          </span>
                        </div>
                      )}

                      <div className="text-ink border-edge-strong flex items-center justify-between border-t pt-2.5 text-sm font-bold tabular-nums">
                        <span>Net Rent Payable</span>
                        <span>
                          {currencySymbol}
                          {formatMoney(netTotal)}
                        </span>
                      </div>

                      {advanceNum > 0 && (
                        <div className="text-ink-subtle flex items-center justify-between text-sm tabular-nums">
                          <span>Advance Collected</span>
                          <span>
                            -{currencySymbol}
                            {formatMoney(advanceNum)}
                          </span>
                        </div>
                      )}

                      <div className="border-edge-strong text-danger flex items-center justify-between border-b pb-2.5 text-sm font-bold tabular-nums">
                        <span>Balance Rent Pending</span>
                        <span>
                          {currencySymbol}
                          {formatMoney(balanceDue)}
                        </span>
                      </div>

                      <div className="text-ink-subtle flex items-center justify-between pt-0.5 text-sm tabular-nums">
                        <div className="flex items-center gap-1">
                          <span>Refundable Security Deposit</span>
                          <Info className="text-ink-subtle h-3.5 w-3.5" />
                        </div>
                        <span>
                          {currencySymbol}
                          {formatMoney(depositNum)}
                        </span>
                      </div>

                      <div className="border-edge-strong mt-2 flex items-end justify-between border-t border-dashed pt-2.5">
                        <div className="flex flex-col">
                          <span className="text-ink text-sm font-semibold">Total Paying Now</span>
                          <span className="text-ink-subtle text-[10px]">
                            Advance + Security Deposit
                          </span>
                        </div>
                        <span className="text-brand text-2xl font-bold tabular-nums">
                          {currencySymbol}
                          {formatMoney(payingNow)}
                        </span>
                      </div>

                      {/* Desktop CTAs inside sticky summary rail */}
                      <div className="hidden space-y-2.5 pt-3 lg:block">
                        <Button
                          type="button"
                          variant="primary"
                          size="lg"
                          loading={isBookingSubmitting}
                          icon={<CheckCircle className="h-5 w-5" />}
                          onClick={() => handleConfirmBooking(false)}
                          className="w-full"
                        >
                          {editingDraftId ? 'Confirm Draft Booking' : 'Confirm Booking'}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          disabled={isBookingSubmitting}
                          onClick={() => handleConfirmBooking(true)}
                          className="w-full"
                        >
                          {editingDraftId ? 'Update Draft' : 'Save as Draft'}
                        </Button>
                      </div>

                      {/* Mobile Draft Action */}
                      <div className="pt-2 sm:hidden">
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          disabled={isBookingSubmitting}
                          onClick={() => handleConfirmBooking(true)}
                          className="w-full"
                        >
                          {editingDraftId ? 'Update Draft' : 'Save as Draft'}
                        </Button>
                      </div>
                    </section>
                  </div>

                  {/* Tablet Sticky Action Bar (sm to < lg) */}
                  <div className="border-edge-strong/60 bg-surface/90 sticky bottom-4 z-20 hidden items-center justify-between gap-4 rounded-2xl border p-4 shadow-lg backdrop-blur-xl sm:flex lg:hidden">
                    <div>
                      <p className="text-ink-muted text-[11px] font-bold tracking-wider uppercase">
                        Paying Now
                      </p>
                      <p className="text-brand text-xl font-bold tabular-nums">
                        {currencySymbol}
                        {formatMoney(payingNow)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        disabled={isBookingSubmitting}
                        onClick={() => handleConfirmBooking(true)}
                      >
                        {editingDraftId ? 'Update Draft' : 'Save Draft'}
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="lg"
                        loading={isBookingSubmitting}
                        icon={<CheckCircle className="h-5 w-5" />}
                        onClick={() => handleConfirmBooking(false)}
                      >
                        {editingDraftId ? 'Confirm Draft' : 'Confirm Booking'}
                      </Button>
                    </div>
                  </div>

                  {/* Mobile Floating Frosted Action Bar */}
                  {!showCalendarPicker &&
                    !showCustomerForm &&
                    !showSuccessScreen &&
                    createPortal(
                    <div className="border-edge-strong/60 bg-surface/92 fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-xl backdrop-blur-xl sm:hidden">
                      <div className="min-w-0">
                        <p className="text-ink-muted text-[10px] font-bold tracking-wider uppercase">
                          Paying Now
                        </p>
                        <p className="text-brand truncate text-base font-bold tabular-nums">
                          {currencySymbol}
                          {formatMoney(payingNow)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        loading={isBookingSubmitting}
                        icon={<CheckCircle className="h-4 w-4" />}
                        onClick={() => handleConfirmBooking(false)}
                        className="shrink-0"
                      >
                        {editingDraftId ? 'Confirm Draft' : 'Confirm Booking'}
                      </Button>
                    </div>,
                    document.body,
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* 3. New Customer Registration Form */}
        {showCustomerForm && (
          <div
            ref={customerFormRef}
            className="animate-fadeIn mx-auto mt-1 max-w-2xl space-y-4 pb-24 md:mt-4 md:space-y-6"
          >
            <PageHeader title="New Customer" onBack={() => setShowCustomerForm(false)} />

            <form onSubmit={handleCreateCustomer} className="space-y-4 md:space-y-6">
              {/* Primary Customer Details */}
              <section className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:p-6">
                <h2 className="text-ink-subtle border-edge border-b pb-2.5 text-xs font-bold tracking-widest uppercase">
                  Customer Details
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    type="text"
                    required
                    placeholder="Enter full name"
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    className="sm:col-span-2"
                  />
                  <Input
                    label="Phone Number"
                    type="tel"
                    placeholder="Phone number with country code"
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    required
                    placeholder="customer@example.com"
                    value={newCustEmail}
                    onChange={(e) => setNewCustEmail(e.target.value)}
                  />
                  <SelectInput
                    label="Membership Tier"
                    value={newCustTier}
                    onChange={(e) => setNewCustTier(e.target.value as CustomerTier)}
                    className="sm:col-span-2"
                    options={[
                      { value: 'Standard', label: 'Standard' },
                      { value: 'Premium', label: 'Premium' },
                      { value: 'VIP Gold', label: 'VIP Gold' },
                    ]}
                  />
                </div>
              </section>

              {/* Collapsible Optional Verification Details */}
              <section className="bg-surface border-edge overflow-hidden rounded-2xl border shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowOptionalVerification((prev) => !prev)}
                  aria-expanded={showOptionalVerification}
                  className="hover:bg-surface-muted/50 flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left transition-colors md:px-6"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-ink text-sm font-bold">
                        Optional Verification Details
                      </span>
                      {(newCustDob || newCustIdUrl.trim()) && (
                        <span className="bg-brand-tint text-brand rounded-full px-2 py-0.5 text-[10px] font-bold">
                          Added
                        </span>
                      )}
                    </div>
                    <p className="text-ink-muted mt-0.5 text-xs">
                      Date of birth &amp; government ID document URL
                    </p>
                  </div>
                  <ChevronDown
                    className={`text-ink-muted h-5 w-5 shrink-0 transition-transform duration-200 ${
                      showOptionalVerification ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {showOptionalVerification && (
                  <div className="border-edge grid grid-cols-1 gap-4 border-t p-4 sm:grid-cols-2 md:p-6">
                    <Input
                      label="Date of Birth (Optional)"
                      type="date"
                      value={newCustDob}
                      onChange={(e) => setNewCustDob(e.target.value)}
                    />
                    <div className="space-y-1.5 sm:col-span-2">
                      <Input
                        label="ID Document URL (Optional)"
                        type="url"
                        placeholder="https://..."
                        value={newCustIdUrl}
                        onChange={(e) => setNewCustIdUrl(e.target.value)}
                      />
                      <p className="text-ink-muted text-[11px]">
                        Direct link to JPEG, PNG, or PDF for verification clearance checks.
                      </p>
                    </div>
                  </div>
                )}
              </section>

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={() => setShowCustomerForm(false)}
                  className="w-full rounded-xl sm:flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={createCustomerMutation.isPending}
                  disabled={!newCustName.trim() || !newCustEmail.trim()}
                  className="w-full rounded-xl sm:flex-2"
                >
                  Register Customer
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* 4. Calendar Picker Overlay view (Range selection) */}
        {showCalendarPicker &&
          createPortal(
            <div className="bg-surface-alt/80 fixed inset-0 z-100 backdrop-blur-sm">
            <div
              ref={calendarRef}
              className="bg-surface animate-slideUp mx-auto flex h-dvh max-w-2xl flex-col shadow-2xl"
            >
              <header className="border-edge flex shrink-0 items-center justify-between border-b px-4 py-3 md:px-6 md:py-4">
                <button
                  type="button"
                  aria-label="Close calendar picker"
                  onClick={() => setShowCalendarPicker(false)}
                  className="hover:bg-surface-subtle text-brand -ml-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h1 className="text-brand text-lg font-bold sm:text-xl">Select Dates</h1>
                <div className="w-9" />
              </header>

              <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-6">
                <div className="mb-5 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
                    <h2 className="text-ink truncate text-lg font-bold sm:text-2xl">
                      {currentMonthView.toLocaleDateString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      })}
                    </h2>
                    <div className="border-edge bg-surface-alt flex shrink-0 gap-1 rounded-full border p-1">
                      <button
                        type="button"
                        aria-label="Previous month"
                        onClick={() => {
                          const newDate = new Date(currentMonthView);
                          newDate.setMonth(newDate.getMonth() - 1);
                          setCurrentMonthView(newDate);
                        }}
                        disabled={
                          currentMonthView.getFullYear() === new Date().getFullYear() &&
                          currentMonthView.getMonth() === new Date().getMonth()
                        }
                        className="text-ink hover:bg-surface flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next month"
                        onClick={() => {
                          const newDate = new Date(currentMonthView);
                          newDate.setMonth(newDate.getMonth() + 1);
                          setCurrentMonthView(newDate);
                        }}
                        className="text-ink hover:bg-surface flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:shadow-sm"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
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
                    className="border-edge-strong text-ink bg-surface hover:bg-surface-muted shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-xs font-bold transition-colors"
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
                <div className="grid grid-cols-7 gap-y-2 text-center text-sm font-semibold tabular-nums">
                  {Array.from({
                    length: new Date(
                      currentMonthView.getFullYear(),
                      currentMonthView.getMonth(),
                      1,
                    ).getDay(),
                  }).map((_, i) => (
                    <div key={`blank-${i}`} className="h-11 sm:h-12" />
                  ))}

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
                      const isEnd =
                        !isNaN(endD.getTime()) && cellDate.getTime() === endD.getTime();

                      return (
                        <div
                          key={day}
                          className={`relative flex h-11 cursor-pointer items-center justify-center sm:h-12 ${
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
                            className={`flex h-9 w-9 items-center justify-center rounded-full transition-all sm:h-10 sm:w-10 ${
                              isStart || isEnd
                                ? 'bg-brand text-brand-contrast font-bold shadow-md'
                                : isReservedDisabled
                                  ? 'bg-surface-muted/60 text-ink-faint cursor-not-allowed line-through'
                                  : isSelectedRange
                                    ? 'text-brand font-bold'
                                    : 'text-ink hover:bg-surface-muted'
                            }`}
                          >
                            {day}
                          </span>
                        </div>
                      );
                    },
                  )}
                </div>
              </div>

              {/* Pinned Bottom Apply Bar */}
              <div className="bg-surface/95 border-edge flex shrink-0 flex-col justify-between gap-3 border-t px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:flex-row sm:items-center md:px-6">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <div className="flex items-center gap-1.5">
                    <CalendarIcon className="text-brand h-3.5 w-3.5" />
                    <span className="text-ink-subtle tabular-nums">
                      <strong className="text-ink">{startDate}</strong> &rarr;{' '}
                      <strong className="text-ink">{endDate}</strong>
                    </span>
                  </div>
                  <span className="bg-brand-tint text-brand border-brand/20 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                    {(() => {
                      const s = new Date(startDate);
                      const e = new Date(endDate);
                      if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
                        const days =
                          Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                        return `${days} Day${days !== 1 ? 's' : ''}`;
                      }
                      return 'Select Range';
                    })()}
                  </span>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => setShowCalendarPicker(false)}
                  className="w-full sm:w-auto sm:min-w-40"
                >
                  Apply Selection
                </Button>
              </div>
            </div>
          </div>,
            document.body,
          )}

        {/* Success Screen */}
        {showSuccessScreen && (
          <div className="animate-slideUp mx-auto flex max-w-xl flex-col items-center pt-4 pb-8 text-center md:pt-8 md:pb-6">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 shadow-sm md:mb-6 md:h-24 md:w-24 dark:border-emerald-800/50 dark:bg-emerald-950/50">
              <CheckCircle2 className="h-10 w-10 text-emerald-600 md:h-12 md:w-12 dark:text-emerald-400" />
            </div>
            <h2 className="text-ink mb-1.5 text-2xl font-bold tracking-tight md:mb-2 md:text-3xl">
              Booking Confirmed!
            </h2>
            <p className="text-ink-subtle mb-5 text-sm md:mb-8 md:text-base">
              Your booking for {selectedCustomer?.name} has been successfully created.
            </p>

            <div className="bg-surface border-edge-strong mb-5 w-full space-y-3 rounded-2xl border p-4 text-left shadow-sm md:mb-8 md:space-y-4 md:p-6">
              <h3 className="text-ink-subtle border-edge border-b pb-2 text-xs font-bold tracking-widest uppercase md:text-sm">
                Transaction Details
              </h3>
              <div className="space-y-2.5 tabular-nums md:space-y-3">
                {lastCreatedBookingIds.map((id) => (
                  <div key={id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink text-sm font-semibold">Booking ID</span>
                    <span className="text-brand bg-brand-tint border-brand/20 rounded border px-2 py-0.5 font-mono text-xs break-all sm:text-sm">
                      {id}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-ink text-sm font-semibold">Amount Paid Upfront</span>
                  <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    {currencySymbol}
                    {formatMoney(
                      (parseFloat(advanceCollected) || 0) + (parseFloat(depositCollected) || 0),
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-ink text-sm font-semibold">Total Balance Due</span>
                  <span className="text-danger text-sm font-bold">
                    {currencySymbol}
                    {formatMoney(
                      Math.max(0, calculateTotal() - (parseFloat(advanceCollected) || 0)),
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="mx-auto w-full max-w-md space-y-2.5 md:space-y-3">
              <a
                href={`https://wa.me/${selectedCustomer?.phone ? selectedCustomer.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(`Hi ${selectedCustomer?.name}, your booking is confirmed! ID: ${lastCreatedBookingIds[0]}. Total Balance Due: ${currencySymbol}${Math.max(0, calculateTotal() - (parseFloat(advanceCollected) || 0)).toFixed(2)}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#128C7E] md:h-13"
              >
                <MessageCircle className="h-5 w-5" /> Send WhatsApp Confirmation
              </a>

              <Button
                type="button"
                variant="primary"
                size="lg"
                icon={<FileText className="h-5 w-5" />}
                onClick={() => {
                  const targetId = lastCreatedBookingIds[0];
                  setShowSuccessScreen(false);
                  resetWizardState();
                  setActiveTab('Upcoming');
                  const found =
                    bookings.find((b: Booking) => b.id === targetId) || lastCreatedBooking;
                  if (found) setViewingBooking(found);
                }}
                className="h-12 w-full md:h-13"
              >
                View Booking Details
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => {
                  setShowSuccessScreen(false);
                  resetWizardState();
                  setActiveTab('Upcoming');
                }}
                className="h-12 w-full md:h-13"
              >
                Back to Bookings
              </Button>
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
                    onClick={() => {
                      setViewingBooking(null);
                      setShowRecordPayment(false);
                      setPaymentAmountInput('');
                    }}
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
                    <div className="flex items-center gap-1.5">
                      {viewingBooking.customerPhone && (
                        <>
                          <a
                            href={`tel:${viewingBooking.customerPhone.replace(/[^\d+]/g, '')}`}
                            className="border-edge bg-surface text-ink-secondary hover:text-brand flex h-8 w-8 items-center justify-center rounded-xl border transition-colors"
                            title={`Call ${viewingBooking.customerName}`}
                            aria-label={`Call ${viewingBooking.customerName}`}
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href={`https://wa.me/${viewingBooking.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${viewingBooking.customerName}, regarding your ${viewingBooking.assetName} booking (${viewingBooking.startDate} - ${viewingBooking.endDate}).`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-green-200 bg-green-50 text-green-700 transition-colors hover:bg-green-100 dark:border-green-900/50 dark:bg-green-950/60 dark:text-green-400"
                            title={`WhatsApp ${viewingBooking.customerName}`}
                            aria-label={`WhatsApp ${viewingBooking.customerName}`}
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        </>
                      )}
                      <StatusBadge status={viewingBooking.status} type="booking" />
                    </div>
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
                          <span>
                            {currencySymbol}
                            {viewingBooking.subtotal.toFixed(2)}
                          </span>
                        </div>
                      )}
                      {viewingBooking.deliveryType === 'Delivery' && (
                        <div className="text-ink-subtle flex items-center justify-between">
                          <span>Delivery Fee</span>
                          <span>{currencySymbol}50.00</span>
                        </div>
                      )}
                      {viewingBooking.insuranceType !== 'None' && (
                        <div className="text-ink-subtle flex items-center justify-between">
                          <span>Insurance ({viewingBooking.insuranceType})</span>
                          <span>
                            {currencySymbol}
                            {(() => {
                              const days = getInclusiveRentalDays(
                                viewingBooking.rawStartDate || viewingBooking.startDate,
                                viewingBooking.rawEndDate || viewingBooking.endDate,
                              );
                              const assetCount = viewingBooking.rentedAssets?.length || 1;
                              return (
                                viewingBooking.insuranceType === 'Premium'
                                  ? 25 * days * assetCount
                                  : 10 * days * assetCount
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

                      {/* Upfront & Balance */}
                      {(viewingBooking.advancePaid !== undefined ||
                        viewingBooking.securityDeposit !== undefined) && (
                        <div className="border-edge mt-2 space-y-2 border-t pt-2">
                          {(viewingBooking.advancePaid || 0) > 0 && (
                            <div className="text-ink-subtle flex items-center justify-between text-xs">
                              <span>Advance Paid Upfront</span>
                              <span>
                                -{currencySymbol}
                                {viewingBooking.advancePaid?.toFixed(2)}
                              </span>
                            </div>
                          )}
                          {(viewingBooking.securityDeposit || 0) > 0 && (
                            <div className="text-ink-subtle flex items-center justify-between text-xs">
                              <span>Refundable Security Deposit</span>
                              <span>
                                {currencySymbol}
                                {viewingBooking.securityDeposit?.toFixed(2)}
                              </span>
                            </div>
                          )}
                          <div className="border-edge-strong flex items-center justify-between border-t border-dashed pt-2 font-bold text-[#93000a]">
                            <span>Balance Rent Pending</span>
                            <span>
                              {currencySymbol}
                              {Math.max(
                                0,
                                viewingBooking.total - (viewingBooking.advancePaid || 0),
                              ).toFixed(2)}
                            </span>
                          </div>
                          {viewingBooking.status !== 'Cancelled' &&
                            viewingBooking.total - (viewingBooking.advancePaid || 0) > 0 && (
                              <div className="pt-2">
                                {!showRecordPayment ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const pending = Math.max(
                                        0,
                                        viewingBooking.total - (viewingBooking.advancePaid || 0),
                                      );
                                      setPaymentAmountInput(pending.toFixed(2));
                                      setShowRecordPayment(true);
                                    }}
                                    className="border-brand text-brand hover:bg-brand-tint w-full rounded-lg border py-2 text-xs font-bold transition-colors"
                                  >
                                    Record Payment
                                  </button>
                                ) : (
                                  <div className="bg-surface-muted border-edge flex items-center gap-2 rounded-xl border p-2">
                                    <input
                                      type="number"
                                      min="1"
                                      step="any"
                                      value={paymentAmountInput}
                                      onChange={(e) => setPaymentAmountInput(e.target.value)}
                                      placeholder="Amount"
                                      className="border-edge-strong bg-surface text-ink h-8 w-full rounded-lg border px-2.5 text-xs outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={handleRecordPayment}
                                      disabled={updateBookingMutation.isPending}
                                      className="bg-brand text-brand-contrast h-8 shrink-0 rounded-lg px-3 text-xs font-bold disabled:opacity-50"
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setShowRecordPayment(false)}
                                      className="text-ink-subtle h-8 shrink-0 rounded-lg px-2 text-xs font-semibold"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-edge bg-surface-alt shrink-0 border-t p-3 sm:p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                    {/* Cancel — left side on desktop, bottom on mobile */}
                    {['Draft', 'Upcoming', 'Ready for Pickup', 'Overdue Payment'].includes(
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
                      <>
                        <button
                          onClick={(e) => handleEditDraft(e, viewingBooking)}
                          className="border-edge-strong text-ink hover:bg-surface-subtle w-full rounded-lg border px-4 py-2.5 text-sm font-bold transition-colors sm:w-auto"
                        >
                          Edit Draft
                        </button>
                        <button
                          onClick={(e) => handleCompleteDraft(e, viewingBooking)}
                          disabled={updateBookingMutation.isPending}
                          className="bg-brand hover:bg-brand-hover text-brand-contrast w-full rounded-lg px-5 py-2.5 text-sm font-bold transition-colors disabled:opacity-50 sm:w-auto"
                        >
                          Confirm
                        </button>
                      </>
                    )}
                    {(viewingBooking.status === 'Ready for Pickup' ||
                      viewingBooking.status === 'Upcoming') && (
                      <button
                        onClick={(e) => handleIssueItem(e, viewingBooking)}
                        disabled={
                          updateBookingMutation.isPending ||
                          isBookingFuture(viewingBooking.rawStartDate)
                        }
                        title={
                          isBookingFuture(viewingBooking.rawStartDate)
                            ? `Scheduled for ${viewingBooking.startDate}`
                            : 'Hand over item to customer'
                        }
                        className="bg-brand hover:bg-brand-hover text-brand-contrast w-full rounded-lg px-5 py-2.5 text-sm font-bold transition-colors disabled:opacity-50 sm:w-auto"
                      >
                        Handover
                      </button>
                    )}
                    {(viewingBooking.status === 'Active' ||
                      viewingBooking.status === 'Out for Delivery') &&
                      !isBookingFuture(viewingBooking.rawStartDate) && (
                        <button
                          onClick={(e) => handleMarkReturned(e, viewingBooking)}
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
                      onClick={() => {
                        setViewingBooking(null);
                        setShowRecordPayment(false);
                        setPaymentAmountInput('');
                      }}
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
          onClick={() => {
            resetWizardState();
            setShowWizard(true);
          }}
          className="bg-brand hover:bg-brand-hover text-brand-contrast fixed right-8 bottom-8 z-30 hidden h-14 w-14 cursor-pointer items-center justify-center rounded-2xl shadow-xl transition-colors md:flex"
          title="Create Booking Wizard"
          aria-label="Create Booking"
        >
          <Plus className="h-7 w-7" />
        </motion.button>
      )}
    </>
  );
}
