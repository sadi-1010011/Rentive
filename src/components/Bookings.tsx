/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useSearchParams } from 'react-router-dom';
import { bookingsApi } from '@/api';
import { getBookingLedger, mapApiCustomer } from '@/api/mappers';
import {
  BookingDetailsModal,
  CancelBookingDialog,
  HandoverConfirmDialog,
  ReturnBookingModal,
} from '@/components/shared';
import {
  Button,
  LoadMoreFooter,
  PageHeader,
  PaginationBar,
  SearchInput,
  Tabs,
} from '@/components/ui';
import { DEFAULT_PAGE_SIZE, SECURITY_DEPOSIT } from '@/constants';
import { useIsMobileViewport } from '@/hooks/useIsMobileViewport';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import {
  queryKeys,
  useAssetsQuery,
  useBookingsQuery,
  useCategoriesQuery,
  useCreateBookingMutation,
  useCreateCustomerMutation,
  useCustomersQuery,
  useReturnBookingMutation,
  useUpdateBookingMutation,
} from '@/hooks/queries';
import { toast } from '@/hooks/useToast';
import {
  calculateBillableDuration,
  calculateBookingPricing,
  filterBookingsByQueryAndTab,
  formatDateTimeLocalInput,
  formatShopDateTime,
  formatShopRange,
  formatShopTime,
  getBookingAssetIssue,
  getConflictingAssetIds,
  getConflictingBookingDetails,
  getDefaultPickupReturn,
  getShopDateKey,
  getShopTimeInput,
  getTimezoneLabel,
  isBookingOverdueReturn,
  resolveGstState,
  resolveShopTimezone,
  safeParseShopLocalToUtcIso,
  type BookingsTab,
  type ConflictSummary,
} from '@/lib/domain';
import { DEMO_READ_ONLY_MESSAGE, isDemoSessionActive } from '@/lib/demoSession';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { downloadInvoice } from '@/lib/pdfGenerator';
import {
  formatCurrency,
  formatDate,
  getCurrencySymbol,
  isBookingCurrentlyActive,
  isBookingFuture,
  isBookingUpcoming,
  parseLocalDate,
  toLocalDateKey,
} from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type {
  Asset,
  Booking,
  Customer,
  DeliveryType,
  DiscountType,
  InsuranceType,
  PaymentMethod,
} from '@/types';
import {
  getErrorMessage,
  type ApiCustomer,
  type CreateBookingPayload,
  type CreateCustomerPayload,
  type ReturnBookingPayload,
  type UpdateBookingPayload,
} from '@/types/api';
import { BookingOperationalStrip } from './bookings/BookingOperationalStrip';
import { BookingsList } from './bookings/BookingsList';
import { BookingSuccessView } from './bookings/BookingSuccessView';
import { CustomerStep } from './bookings/BookingWizard/CustomerStep';
import { DetailsStep } from './bookings/BookingWizard/DetailsStep';
import { ItemsStep } from './bookings/BookingWizard/ItemsStep';
import { ReviewStep } from './bookings/BookingWizard/ReviewStep';
import { WizardStepper, type WizardStepNumber } from './bookings/BookingWizard/WizardStepper';
import { CustomerRegistrationForm } from './bookings/CustomerRegistrationForm';
import { DateRangePickerModal } from './bookings/DateRangePickerModal';

export default function Bookings() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user, setMobileDockHidden } = useAppStore();
  const isDemo = Boolean(user?.isDemo) || isDemoSessionActive();
  const currencySymbol = getCurrencySymbol(user?.currency);

  const bookingsQuery = useBookingsQuery();
  const { data: bookings = [] } = bookingsQuery;
  const isLoadingBookings = bookingsQuery.isLoading;
  const isFetchingBookings = bookingsQuery.isFetching;
  const isBookingsSlow = useSlowLoading(isLoadingBookings, {
    isRetrying: bookingsQuery.failureCount > 0,
  });
  const { data: customers = [] } = useCustomersQuery();
  const { data: assets = [] } = useAssetsQuery();
  const { data: categories = [] } = useCategoriesQuery();
  const assetCategoriesById = useMemo(() => {
    const map: Record<string, { name?: string; categoryId?: string | null }> = {};
    for (const asset of assets) {
      map[asset.id] = { name: asset.category, categoryId: asset.categoryId };
    }
    return map;
  }, [assets]);
  const [isSearchPending, setIsSearchPending] = useState(false);

  const createCustomerMutation = useCreateCustomerMutation();
  const createBookingMutation = useCreateBookingMutation();
  const updateBookingMutation = useUpdateBookingMutation();
  const returnBookingMutation = useReturnBookingMutation();

  const prefillAssetId = searchParams.get('prefillAssetId') || searchParams.get('assetId');
  const prefillCustomerId = searchParams.get('customerId');
  const deepLinkBookingId = searchParams.get('bookingId');

  const [activeTab, setActiveTab] = useState<BookingsTab>('Upcoming');
  const [isTabTransitioning, setIsTabTransitioning] = useState(false);
  const tabTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tabRafRef = useRef<number>(undefined);

  const [searchQuery, setSearchQuery] = useState('');
  const isMobile = useIsMobileViewport();
  const [page, setPage] = useState(1);
  const [mobileVisibleCount, setMobileVisibleCount] = useState(DEFAULT_PAGE_SIZE);

  useEffect(() => {
    setPage(1);
    setMobileVisibleCount(DEFAULT_PAGE_SIZE);
  }, [activeTab, searchQuery]);
  const [showWizard, setShowWizard] = useState(
    () => !isDemo && searchParams.get('openWizard') === 'true',
  );
  const [wizardStep, setWizardStep] = useState<WizardStepNumber>(1);
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(
    () => !isDemo && searchParams.get('openCustomerForm') === 'true',
  );

  const wizardRef = useRef<HTMLDivElement>(null);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedAssets, setSelectedAssets] = useState<Asset[]>(() => {
    if (prefillAssetId) {
      const asset = assets.find((a) => a.id === prefillAssetId);
      if (asset && asset.status !== 'Maintenance' && asset.status !== 'Archived') return [asset];
    }
    return [];
  });

  const shopTzInfo = useMemo(() => resolveShopTimezone(user?.timezone), [user?.timezone]);
  const shopTz = shopTzInfo.timezone;

  const initialDefaults = useMemo(() => {
    const def = getDefaultPickupReturn(new Date(), shopTz);
    const paramStart = searchParams.get('startDate');
    const paramEnd = searchParams.get('endDate');
    let startObj = parseLocalDate(def.pickupDate);
    let endObj = parseLocalDate(def.returnDate);
    if (paramStart) {
      const parsed = parseLocalDate(paramStart);
      if (!isNaN(parsed.getTime())) {
        startObj = parsed;
        if (!paramEnd) {
          endObj = new Date(parsed);
          endObj.setDate(endObj.getDate() + 1);
        }
      }
    }
    if (paramEnd) {
      const parsedEnd = parseLocalDate(paramEnd);
      if (!isNaN(parsedEnd.getTime())) endObj = parsedEnd;
    }
    return {
      startObj,
      endObj,
      pickupTime: def.pickupTime,
      returnTime: def.returnTime,
    };
  }, [searchParams, shopTz]);

  const [currentMonthView, setCurrentMonthView] = useState(
    () => new Date(initialDefaults.startObj.getFullYear(), initialDefaults.startObj.getMonth(), 1),
  );
  const [startDate, setStartDate] = useState(() => formatDate(initialDefaults.startObj));
  const [endDate, setEndDate] = useState(() => formatDate(initialDefaults.endObj));
  const [pickupTime, setPickupTime] = useState(() => initialDefaults.pickupTime);
  const [returnTime, setReturnTime] = useState(() => initialDefaults.returnTime);

  const [deliveryType, setDeliveryType] = useState<DeliveryType>('Delivery');
  const [insuranceType, setInsuranceType] = useState<InsuranceType>('None');
  const [advanceCollected, setAdvanceCollected] = useState('');
  const [depositCollected, setDepositCollected] = useState(String(SECURITY_DEPOSIT));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [discountType, setDiscountType] = useState<DiscountType>('Rupees');
  const [discountValue, setDiscountValue] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [alreadyHandedOver, setAlreadyHandedOver] = useState(false);
  const [actualHandoverAt, setActualHandoverAt] = useState('');
  const defaultShopState = useMemo(
    () => resolveGstState(user?.billing?.businessState, user?.billing?.taxId)?.name || '',
    [user?.billing?.businessState, user?.billing?.taxId],
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(defaultShopState);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);

  useEffect(() => {
    if (!showWizard && !editingDraftId) {
      setPlaceOfSupply(defaultShopState);
    }
  }, [defaultShopState, showWizard, editingDraftId]);

  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [earlyHandoverBooking, setEarlyHandoverBooking] = useState<Booking | null>(null);
  const [returningBooking, setReturningBooking] = useState<Booking | null>(null);
  const [showSuccessScreen, setShowSuccessScreen] = useState(false);
  const [lastCreatedBookingIds, setLastCreatedBookingIds] = useState<string[]>([]);
  const [lastCreatedBooking, setLastCreatedBooking] = useState<Booking | null>(null);
  const [viewingBooking, setViewingBooking] = useState<Booking | null>(null);
  const activeViewingBooking = useMemo(
    () =>
      viewingBooking
        ? (bookings.find((b) => b.id === viewingBooking.id) ?? viewingBooking)
        : null,
    [viewingBooking, bookings],
  );

  useEffect(() => {
    return () => {
      if (tabTimerRef.current) clearTimeout(tabTimerRef.current);
      if (tabRafRef.current) cancelAnimationFrame(tabRafRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showWizard || !wizardRef.current) return;
    const timer = setTimeout(() => {
      wizardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => clearTimeout(timer);
  }, [showWizard]);

  // Only preselect a customer when explicitly opened from a customer context (?customerId=...).
  // Normal "New Booking" always starts with no customer selected.
  useEffect(() => {
    if (!prefillCustomerId || selectedCustomer || customers.length === 0) return;
    const match = customers.find((c) => c.id === prefillCustomerId);
    if (match) {
      setSelectedCustomer(match);
    }
  }, [prefillCustomerId, customers, selectedCustomer]);

  useEffect(() => {
    if (selectedAssets.length === 0 && assets.length > 0 && prefillAssetId) {
      const asset = assets.find((a) => a.id === prefillAssetId);
      if (asset && asset.status !== 'Maintenance' && asset.status !== 'Archived') {
        setSelectedAssets([asset]);
      }
    }
  }, [assets, selectedAssets.length, prefillAssetId]);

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

    const navState = location.state as {
      openWizardRequest?: number;
      openCustomerFormRequest?: number;
    } | null;

    let consumed = false;
    const nextParams = new URLSearchParams(searchParams);

    if (searchParams.get('openWizard') === 'true' || navState?.openWizardRequest) {
      if (isDemo || isDemoSessionActive()) {
        toast.info(DEMO_READ_ONLY_MESSAGE);
        setShowWizard(false);
      } else {
        setShowWizard(true);
        setShowCustomerForm(false);
        setShowSuccessScreen(false);
      }
      if (nextParams.has('openWizard')) {
        nextParams.delete('openWizard');
        consumed = true;
      }
    }
    if (searchParams.get('openCustomerForm') === 'true' || navState?.openCustomerFormRequest) {
      if (isDemo || isDemoSessionActive()) {
        toast.info(DEMO_READ_ONLY_MESSAGE);
        setShowCustomerForm(false);
      } else {
        setShowCustomerForm(true);
        setShowWizard(false);
        setShowSuccessScreen(false);
      }
      if (nextParams.has('openCustomerForm')) {
        nextParams.delete('openCustomerForm');
        consumed = true;
      }
    }

    if (consumed) {
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams, location.state, isDemo]);

  useEffect(() => {
    if (!deepLinkBookingId || bookings.length === 0) return;
    const match = bookings.find((b) => b.id === deepLinkBookingId);
    if (match) {
      if (match.status === 'Draft') setActiveTab('Drafts');
      else if (match.status === 'Completed' || match.status === 'Cancelled')
        setActiveTab('Completed');
      else if (isBookingCurrentlyActive(match.status, match.rawStartDate, undefined, match.actualHandoverAt))
        setActiveTab('Active');
      else setActiveTab('Upcoming');
      setViewingBooking(match);
    }
  }, [deepLinkBookingId, bookings]);

  const isWizardOverlayActive =
    showWizard || showCustomerForm || showCalendarPicker || showSuccessScreen;

  useEffect(() => {
    setMobileDockHidden(isWizardOverlayActive);
    return () => setMobileDockHidden(false);
  }, [isWizardOverlayActive, setMobileDockHidden]);

  const pickupDateKey = useMemo(() => {
    const parsed = parseLocalDate(startDate);
    if (isNaN(parsed.getTime())) return getShopDateKey(new Date(), shopTz);
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }, [startDate, shopTz]);

  const returnDateKey = useMemo(() => {
    const parsed = parseLocalDate(endDate);
    if (isNaN(parsed.getTime())) return getShopDateKey(new Date(), shopTz);
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }, [endDate, shopTz]);

  const parsedPickupIso = useMemo(
    () => safeParseShopLocalToUtcIso(pickupDateKey, pickupTime, shopTz),
    [pickupDateKey, pickupTime, shopTz],
  );
  const parsedReturnIso = useMemo(
    () => safeParseShopLocalToUtcIso(returnDateKey, returnTime, shopTz),
    [returnDateKey, returnTime, shopTz],
  );

  const pickupIso = parsedPickupIso.iso || '';
  const returnIso = parsedReturnIso.iso || '';
  const shopTzLabel = getTimezoneLabel(shopTz, pickupIso ? new Date(pickupIso) : new Date());
  const pickupDisplay = pickupIso ? formatShopDateTime(pickupIso, shopTz) : startDate;
  const returnDisplay = returnIso ? formatShopDateTime(returnIso, shopTz) : endDate;
  const pickupTimeLabel = pickupIso ? formatShopTime(pickupIso, shopTz) : pickupTime;
  const returnTimeLabel = returnIso ? formatShopTime(returnIso, shopTz) : returnTime;

  const wizardConflictingAssetIds = useMemo(() => {
    if (!pickupIso || !returnIso) return new Set<string>();
    return getConflictingAssetIds(bookings, pickupIso, returnIso, editingDraftId);
  }, [bookings, pickupIso, returnIso, editingDraftId]);

  const wizardConflictDetailsByAssetId = useMemo(() => {
    const map = new Map<string, ConflictSummary[]>();
    if (!pickupIso || !returnIso || wizardConflictingAssetIds.size === 0) return map;
    const details = getConflictingBookingDetails(
      bookings,
      Array.from(wizardConflictingAssetIds),
      pickupIso,
      returnIso,
      editingDraftId,
      undefined,
      shopTz,
    );
    for (const d of details) {
      const list = map.get(d.assetId);
      if (list) list.push(d);
      else map.set(d.assetId, [d]);
    }
    return map;
  }, [bookings, wizardConflictingAssetIds, pickupIso, returnIso, editingDraftId, shopTz]);

  // Drop selected items that become unavailable for newly chosen dates (side-effect outside state updater)
  useEffect(() => {
    if (!showWizard || selectedAssets.length === 0) return;
    const removed: Asset[] = [];
    const valid = selectedAssets.filter((a) => {
      const ok =
        a.status !== 'Maintenance' &&
        a.status !== 'Archived' &&
        !wizardConflictingAssetIds.has(a.id);
      if (!ok) removed.push(a);
      return ok;
    });
    if (valid.length !== selectedAssets.length) {
      setSelectedAssets(valid);
      const firstConflict = removed
        .flatMap((a) => wizardConflictDetailsByAssetId.get(a.id) || [])
        .at(0);
      toast.warning(
        firstConflict
          ? `Removed unavailable item: ${firstConflict.message}`
          : 'Removed item(s) unavailable for the newly selected date & time.',
      );
    }
  }, [wizardConflictingAssetIds, wizardConflictDetailsByAssetId, showWizard, selectedAssets]);

  const pricing = useMemo(
    () =>
      calculateBookingPricing({
        assets: selectedAssets,
        startDate: pickupIso || startDate,
        endDate: returnIso || endDate,
        deliveryType,
        insuranceType,
        discountType,
        discountValue,
        taxEnabled: user?.billing?.taxEnabled,
        taxRate: user?.billing?.taxRate,
        deliveryFeeOverride: user?.billing?.defaultDeliveryFee,
        insuranceRatesOverride: user?.billing
          ? {
              Premium: user.billing.insurancePremiumRate,
              Basic: user.billing.insuranceBasicRate,
              None: 0,
            }
          : undefined,
      }),
    [
      selectedAssets,
      pickupIso,
      returnIso,
      startDate,
      endDate,
      deliveryType,
      insuranceType,
      discountType,
      discountValue,
      user?.billing,
    ],
  );

  const isBackdatedStart = useMemo(() => {
    if (pickupIso) {
      return new Date(pickupIso).getTime() < Date.now();
    }
    const startKey = toLocalDateKey(startDate);
    const todayKey = toLocalDateKey();
    return Boolean(startKey && todayKey && startKey < todayKey);
  }, [pickupIso, startDate]);

  // Auto-check "Already handed over" whenever pickup date-time moves into the past (backdated walk-in)
  useEffect(() => {
    if (isBackdatedStart) {
      setAlreadyHandedOver(true);
      const handoverDate = pickupIso ? new Date(pickupIso) : new Date();
      setActualHandoverAt(formatDateTimeLocalInput(handoverDate));
    } else {
      setAlreadyHandedOver(false);
      setActualHandoverAt('');
    }
  }, [isBackdatedStart, pickupIso]);

  const advanceNum = parseFloat(advanceCollected) || 0;
  const depositNum = parseFloat(depositCollected) || 0;
  const payingNow = advanceNum + depositNum;
  const balanceDue = Math.max(0, pricing.total - advanceNum);

  const isSearchActive = searchQuery.trim().length > 0;
  const filteredBookings = useMemo(
    () => filterBookingsByQueryAndTab(bookings, searchQuery, activeTab),
    [bookings, searchQuery, activeTab],
  );

  const bookingSummary = useMemo(() => {
    let upcoming = 0;
    let active = 0;
    let completed = 0;
    let drafts = 0;
    let pendingBalance = 0;
    let todayHandovers = 0;
    let todayReturns = 0;
    let overdueReturns = 0;
    let overduePayments = 0;

    for (const b of bookings) {
      if (b.status === 'Draft') drafts++;
      else if (b.status === 'Completed' || b.status === 'Cancelled') completed++;
      else if (isBookingCurrentlyActive(b.status, b.rawStartDate, undefined, b.actualHandoverAt))
        active++;
      else if (isBookingUpcoming(b.status, b.rawStartDate, undefined, b.actualHandoverAt))
        upcoming++;

      if (b.status !== 'Cancelled' && b.status !== 'Draft') {
        const due = getBookingLedger(b).amountDue;
        if (due > 0) pendingBalance += due;
      }

      if (b.status === 'Completed' || b.status === 'Cancelled' || b.status === 'Draft') continue;

      const bTz = resolveShopTimezone(b.bookingTimezone || shopTz).timezone;
      const bTodayKey = getShopDateKey(new Date(), bTz);
      const sKey = getShopDateKey(b.pickupAt || b.rawStartDate || b.startDate, bTz);
      const eKey = getShopDateKey(b.returnAt || b.rawEndDate || b.endDate, bTz);

      if (sKey === bTodayKey && !['Active', 'Out for Delivery'].includes(b.status)) {
        todayHandovers++;
      }
      if (eKey === bTodayKey && ['Active', 'Out for Delivery'].includes(b.status)) {
        todayReturns++;
      }
      if (isBookingOverdueReturn(b)) {
        overdueReturns++;
      }
      if (b.status === 'Overdue Payment') {
        overduePayments++;
      }
    }

    return {
      upcoming,
      active,
      completed,
      drafts,
      pendingBalance,
      todayTotal: todayHandovers + todayReturns,
      overdueReturns,
      overduePayments,
      urgentCount: overdueReturns + overduePayments,
    };
  }, [bookings, shopTz]);

  const handleTabChange = (tab: BookingsTab) => {
    if (tab === activeTab) return;
    setIsTabTransitioning(true);
    if (tabTimerRef.current) clearTimeout(tabTimerRef.current);
    if (tabRafRef.current) cancelAnimationFrame(tabRafRef.current);

    tabTimerRef.current = setTimeout(() => {
      setActiveTab(tab);
      tabRafRef.current = requestAnimationFrame(() => setIsTabTransitioning(false));
    }, 150);
  };

  const resetWizardState = (explicitCustomer: Customer | null = null) => {
    const def = getDefaultPickupReturn(new Date(), shopTz);
    const startObj = parseLocalDate(def.pickupDate);
    const endObj = parseLocalDate(def.returnDate);
    setEditingDraftId(null);
    setWizardStep(1);
    setSelectedCustomer(explicitCustomer);
    setSelectedAssets([]);
    setStartDate(formatDate(startObj));
    setEndDate(formatDate(endObj));
    setPickupTime(def.pickupTime);
    setReturnTime(def.returnTime);
    setCurrentMonthView(new Date(startObj.getFullYear(), startObj.getMonth(), 1));
    setDeliveryType('Pickup');
    setPaymentMethod('Cash');
    setDiscountType('Percentage');
    setAdvanceCollected('');
    setDepositCollected(String(SECURITY_DEPOSIT));
    setDiscountValue('');
    setSpecialInstructions('');
    setAlreadyHandedOver(false);
    setActualHandoverAt('');
    setPlaceOfSupply(defaultShopState);
    setInsuranceType('None');
  };

  const openNewBookingWizard = () => {
    if (isDemo || isDemoSessionActive()) {
      toast.info(DEMO_READ_ONLY_MESSAGE);
      return;
    }
    resetWizardState(null);
    setShowWizard(true);
  };

  const handleCreateCustomer = (payload: CreateCustomerPayload) => {
    createCustomerMutation.mutate(payload, {
      onSuccess: (data) => {
        const created = mapApiCustomer(data.data as ApiCustomer);
        setSelectedCustomer(created);
        setShowCustomerForm(false);
        toast.success('Customer registered successfully!');
      },
    });
  };

  const handleConfirmBooking = (isDraft: boolean = false) => {
    if (!selectedCustomer || selectedAssets.length === 0) return;

    if (shopTzInfo.requiresConfirmation && !editingDraftId) {
      toast.error(
        shopTzInfo.original
          ? `Your shop timezone (${shopTzInfo.original}) is ambiguous. Confirm an IANA timezone in Settings before creating new bookings.`
          : 'Please confirm your shop timezone in Settings before creating new bookings.',
      );
      return;
    }

    if (parsedPickupIso.error || !pickupIso) {
      toast.error(parsedPickupIso.error || 'Please choose a valid pickup date and time.');
      return;
    }
    if (parsedReturnIso.error || !returnIso) {
      toast.error(parsedReturnIso.error || 'Please choose a valid return date and time.');
      return;
    }
    if (new Date(returnIso).getTime() <= new Date(pickupIso).getTime()) {
      toast.error('Return date & time must be strictly after pickup date & time.');
      return;
    }

    const safeStart = pickupIso;
    const safeEnd = returnIso;
    const shouldHandoverNow = !isDraft && isBackdatedStart && alreadyHandedOver;
    const finalStatus = isDraft
      ? 'Draft'
      : shouldHandoverNow
        ? deliveryType === 'Delivery'
          ? 'Out for Delivery'
          : 'Active'
        : 'Ready for Pickup';
    const resolvedHandoverIso = shouldHandoverNow
      ? (() => {
          const parsed = actualHandoverAt ? new Date(actualHandoverAt) : new Date();
          return isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
        })()
      : null;
    const finalNotes =
      specialInstructions ||
      (isDraft
        ? 'Draft saved.'
        : shouldHandoverNow
          ? 'Backdated walk-in booking recorded as handed over.'
          : 'Booking confirmed. Awaiting pickup or delivery.');

    const payload: CreateBookingPayload = {
      customer_id: selectedCustomer.id,
      asset_ids: selectedAssets.map((a) => a.id),
      start_date: safeStart,
      end_date: safeEnd,
      pickup_at: safeStart,
      return_at: safeEnd,
      booking_timezone: shopTz,
      status: finalStatus,
      total_amount: pricing.total,
      delivery_type: deliveryType,
      insurance_type: insuranceType,
      subtotal: pricing.subtotal,
      discount: pricing.discountAmount,
      discount_type: discountType,
      discount_value: parseFloat(discountValue) || 0,
      advance_paid: advanceNum,
      security_deposit: depositNum,
      payment_method: advanceNum > 0 || depositNum > 0 ? paymentMethod : null,
      notes: finalNotes,
      place_of_supply: placeOfSupply || null,
      ...(resolvedHandoverIso ? { actual_handover_at: resolvedHandoverIso } : {}),
    };

    const buildSnapshot = (bookingId: string, apiBooking?: Partial<import('@/types/api').ApiBooking>): Booking => ({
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
      pickupAt: safeStart,
      returnAt: safeEnd,
      bookingTimezone: apiBooking?.booking_timezone ?? shopTz,
      isLegacyMigrated: false,
      pricingDaysSnapshot: pricing.days,
      actualHandoverAt: resolvedHandoverIso,
      startDate: formatDate(safeStart),
      endDate: formatDate(safeEnd),
      status: finalStatus,
      details: finalNotes,
      total: apiBooking?.total_amount ?? pricing.total,
      subtotal: apiBooking?.subtotal ?? pricing.subtotal,
      discount: apiBooking?.discount ?? pricing.discountAmount,
      taxAmount: apiBooking?.tax_amount ?? pricing.taxAmount,
      taxRate: apiBooking?.tax_rate ?? pricing.taxRate,
      taxName: apiBooking?.tax_name ?? (user?.billing?.taxName || 'GST'),
      taxType: apiBooking?.tax_type ?? null,
      taxMode: apiBooking?.tax_mode ?? 'exclusive',
      shopState: apiBooking?.shop_state ?? defaultShopState ?? null,
      shopGstin: apiBooking?.shop_gstin ?? (user?.billing?.taxId || null),
      shopName: apiBooking?.shop_name ?? (user?.businessName || null),
      shopAddress: apiBooking?.shop_address ?? (user?.billing?.businessAddress || null),
      customerState: apiBooking?.customer_state ?? (placeOfSupply || defaultShopState || null),
      placeOfSupply: apiBooking?.place_of_supply ?? (placeOfSupply || defaultShopState || null),
      advancePaid: advanceNum,
      securityDeposit: depositNum,
      paymentMethod: payload.payment_method,
      discountType,
      discountValue: parseFloat(discountValue) || 0,
      deliveryType,
      insuranceType,
      rentedAssets: selectedAssets.map((a) => ({
        id: a.id,
        name: a.name,
        sku: a.sku,
        rate: a.rate,
      })),
      ledger: apiBooking?.ledger,
    });

    if (editingDraftId) {
      const draftUpdates: UpdateBookingPayload = {
        customer_id: selectedCustomer.id,
        asset_ids: selectedAssets.map((a) => a.id),
        start_date: safeStart,
        end_date: safeEnd,
        pickup_at: safeStart,
        return_at: safeEnd,
        status: finalStatus,
        total_amount: pricing.total,
        delivery_type: deliveryType,
        insurance_type: insuranceType,
        subtotal: pricing.subtotal,
        discount: pricing.discountAmount,
        discount_type: discountType,
        discount_value: parseFloat(discountValue) || 0,
        payment_method: payload.payment_method,
        notes: finalNotes,
        place_of_supply: placeOfSupply || null,
        ...(resolvedHandoverIso ? { actual_handover_at: resolvedHandoverIso } : {}),
      };

      updateBookingMutation.mutate(
        { id: editingDraftId, updates: draftUpdates },
        {
          onSuccess: (res) => {
            const savedId = res.data?.id || editingDraftId;
            setLastCreatedBookingIds([savedId]);
            setLastCreatedBooking(buildSnapshot(savedId, res.data));
            resetWizardState();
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
        setLastCreatedBooking(buildSnapshot(data.data.id, data.data));
        resetWizardState();
        setShowWizard(false);
        setShowSuccessScreen(true);
        toast.success('Booking created successfully!');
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
    const editTz = resolveShopTimezone(booking.bookingTimezone || shopTz).timezone;
    const editPickupIso = booking.pickupAt || booking.rawStartDate;
    const editReturnIso = booking.returnAt || booking.rawEndDate;
    if (editPickupIso) {
      const parsed = parseLocalDate(getShopDateKey(editPickupIso, editTz));
      if (!isNaN(parsed.getTime())) {
        setStartDate(formatDate(parsed));
        setPickupTime(getShopTimeInput(editPickupIso, editTz));
        setCurrentMonthView(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
      }
    }
    if (editReturnIso) {
      const parsedEnd = parseLocalDate(getShopDateKey(editReturnIso, editTz));
      if (!isNaN(parsedEnd.getTime())) {
        setEndDate(formatDate(parsedEnd));
        setReturnTime(getShopTimeInput(editReturnIso, editTz));
      }
    }
    setDeliveryType(booking.deliveryType || 'Pickup');
    setInsuranceType(booking.insuranceType || 'None');
    setAdvanceCollected(booking.advancePaid ? String(booking.advancePaid) : '');
    setDepositCollected(
      booking.securityDeposit !== undefined
        ? String(booking.securityDeposit)
        : String(SECURITY_DEPOSIT),
    );
    if (booking.paymentMethod) setPaymentMethod(booking.paymentMethod);
    if (booking.discountType) setDiscountType(booking.discountType);
    setDiscountValue(booking.discountValue ? String(booking.discountValue) : '');
    setSpecialInstructions(booking.details === 'Draft saved.' ? '' : booking.details || '');
    setPlaceOfSupply(booking.placeOfSupply || defaultShopState);
    setViewingBooking(null);
    setWizardStep(1);
    setShowWizard(true);
  };

  const handleRecordPayment = async (booking: Booking, amount: number) => {
    if (isNaN(amount) || amount <= 0) {
      toast.error('Enter a valid payment amount.');
      return;
    }
    try {
      const res = await bookingsApi.addPayment(booking.id, {
        amount,
        kind: 'balance',
        method: booking.paymentMethod || 'Cash',
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.bookings }),
        queryClient.invalidateQueries({ queryKey: queryKeys.bookingPayments(booking.id) }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.analyticsAll,
          refetchType: 'all',
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.dashboardMetrics,
          refetchType: 'all',
        }),
      ]);
      const remaining = res.summary.amountDue;
      toast.success(
        remaining === 0
          ? 'Full balance recorded.'
          : `Payment recorded. Remaining balance: ${formatCurrency(remaining, currencySymbol)}`,
      );
      setViewingBooking(null);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to record payment.'));
    }
  };

  const handleHandover = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    const issue = getBookingAssetIssue(booking);
    if (issue) {
      toast.error(issue.message);
      return;
    }
    setEarlyHandoverBooking(booking);
  };

  const handleConfirmEarlyHandover = (actualHandoverAtIso: string) => {
    if (!earlyHandoverBooking) return;
    const isEarly = isBookingFuture(earlyHandoverBooking.rawStartDate);
    const nextStatus =
      earlyHandoverBooking.deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';
    updateBookingMutation.mutate(
      {
        id: earlyHandoverBooking.id,
        updates: {
          status: nextStatus,
          actual_handover_at: actualHandoverAtIso,
          ...(isEarly ? { confirm_early_handover: true } : {}),
        },
      },
      {
        onSuccess: () => {
          toast.success(
            isEarly
              ? `Early handover recorded — booking marked ${nextStatus}.`
              : `Booking marked ${nextStatus}.`,
          );
          setEarlyHandoverBooking(null);
          setViewingBooking(null);
        },
      },
    );
  };

  const handleMarkReturned = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    const issue = getBookingAssetIssue(booking);
    if (issue) {
      toast.error(issue.message);
      return;
    }
    setReturningBooking(booking);
  };

  const handleConfirmReturn = (payload: ReturnBookingPayload) => {
    if (!returningBooking) return;
    returnBookingMutation.mutate(
      { id: returningBooking.id, payload },
      {
        onSuccess: (res) => {
          const quarantinedCount = res.quarantinedAssetIds?.length ?? 0;
          const quarantineNote =
            quarantinedCount > 0
              ? ` · ${quarantinedCount} asset${quarantinedCount > 1 ? 's' : ''} quarantined`
              : '';
          if (res.lateFeeApplied > 0) {
            toast.success(
              `Marked returned · ${currencySymbol}${res.lateFeeApplied.toLocaleString('en-IN')} late fee added${quarantineNote}.`,
            );
          } else if (res.lateFeeWaived) {
            toast.success(`Marked returned · late fee waived${quarantineNote}.`);
          } else {
            toast.success(
              quarantinedCount > 0
                ? `Marked returned${quarantineNote}. Clear quarantine after inspection.`
                : 'Item marked returned and inventory released.',
            );
          }
          setReturningBooking(null);
          setViewingBooking(null);
        },
      },
    );
  };

  const handleConfirmDraft = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    updateBookingMutation.mutate(
      { id: booking.id, updates: { status: 'Ready for Pickup' } },
      {
        onSuccess: () => setViewingBooking(null),
      },
    );
  };

  const handleCancelBooking = () => {
    if (!viewingBooking || !cancelReason.trim()) return;
    updateBookingMutation.mutate(
      {
        id: viewingBooking.id,
        updates: { status: 'Cancelled', cancellation_reason: cancelReason.trim() },
      },
      {
        onSuccess: () => {
          setShowCancelConfirm(false);
          setCancelReason('');
          setViewingBooking(null);
        },
      },
    );
  };

  const showMobilePortal = !showCalendarPicker && !showCustomerForm && !showSuccessScreen;
  const wizardMaxWidth = wizardStep === 2 || wizardStep === 4 ? 'max-w-5xl' : 'max-w-2xl';
  const isMainDashboardVisible =
    !showWizard && !showCustomerForm && !showCalendarPicker && !showSuccessScreen;

  return (
    <>
      <div className="animate-fadeIn space-y-4 md:space-y-6 md:pb-28">
        {isMainDashboardVisible && (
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
                    onPendingChange={setIsSearchPending}
                    placeholder="Search all bookings, customer, ID, SKU..."
                    className="w-full md:w-72"
                  />
                  <div className="hidden shrink-0 md:block">
                    <Button
                      variant="primary"
                      size="md"
                      icon={<Plus className="h-4 w-4" />}
                      onClick={openNewBookingWizard}
                    >
                      New Booking
                    </Button>
                  </div>
                </div>
              }
            />

            <BookingOperationalStrip
              summary={bookingSummary}
              currencySymbol={currencySymbol}
              isLoading={isLoadingBookings}
              isError={bookingsQuery.isError}
              onJumpToTab={handleTabChange}
            />

            <Tabs
              layoutId="bookingsTabPill"
              value={isSearchActive ? 'All' : activeTab}
              onChange={(tab) => {
                if (isSearchActive && tab !== 'All') {
                  setSearchQuery('');
                }
                handleTabChange(tab);
              }}
              options={[
                {
                  value: 'All',
                  label: 'All',
                  badge:
                    isLoadingBookings || bookingsQuery.isError ? undefined : bookings.length,
                },
                {
                  value: 'Upcoming',
                  label: 'Upcoming',
                  badge:
                    isLoadingBookings || bookingsQuery.isError
                      ? undefined
                      : bookingSummary.upcoming,
                },
                {
                  value: 'Active',
                  label: 'Active',
                  badge:
                    isLoadingBookings || bookingsQuery.isError
                      ? undefined
                      : bookingSummary.active,
                },
                { value: 'Completed', label: 'Completed' },
                {
                  value: 'Drafts',
                  label: 'Drafts',
                  badge:
                    isLoadingBookings || bookingsQuery.isError
                      ? undefined
                      : bookingSummary.drafts,
                },
              ]}
            />

            {isSearchActive && !isLoadingBookings && !isSearchPending && (
              <div className="bg-brand-tint/60 border-brand/25 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs">
                <span className="text-ink-secondary">
                  Searching <strong className="text-ink">all bookings</strong> (Upcoming, Active,
                  Completed, Cancelled, Drafts) for{' '}
                  <strong className="text-ink">&ldquo;{searchQuery.trim()}&rdquo;</strong> —{' '}
                  <span className="tabular-nums font-semibold">{filteredBookings.length}</span>{' '}
                  match{filteredBookings.length === 1 ? '' : 'es'}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-brand cursor-pointer font-bold hover:underline"
                >
                  Clear search
                </button>
              </div>
            )}

            <motion.div
              key={isSearchActive ? 'All' : activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            >
              <BookingsList
              bookings={
                isMobile
                  ? filteredBookings.slice(0, mobileVisibleCount)
                  : filteredBookings.slice(
                      (page - 1) * DEFAULT_PAGE_SIZE,
                      page * DEFAULT_PAGE_SIZE,
                    )
              }
              isLoading={
                isLoadingBookings ||
                isSearchPending ||
                (isFetchingBookings && filteredBookings.length === 0)
              }
              isSlow={isLoadingBookings && isBookingsSlow}
              retryCount={bookingsQuery.failureCount}
              isError={bookingsQuery.isError}
              isRetrying={isFetchingBookings}
              onRetry={() => void bookingsQuery.refetch()}
              isTransitioning={isTabTransitioning}
              activeTab={isSearchActive ? 'All' : activeTab}
              searchQuery={searchQuery}
              currencySymbol={currencySymbol}
              isUpdating={updateBookingMutation.isPending}
              onCreateBooking={openNewBookingWizard}
              onSelectBooking={setViewingBooking}
              onEditDraft={handleEditDraft}
              onConfirmDraft={handleConfirmDraft}
              onHandover={handleHandover}
              onMarkReturned={handleMarkReturned}
            />
            </motion.div>

            {!isLoadingBookings && !bookingsQuery.isError && filteredBookings.length > 0 && (
              isMobile ? (
                <LoadMoreFooter
                  loadedCount={Math.min(mobileVisibleCount, filteredBookings.length)}
                  total={filteredBookings.length}
                  hasMore={mobileVisibleCount < filteredBookings.length}
                  isLoadingMore={false}
                  onLoadMore={() => setMobileVisibleCount((c) => c + DEFAULT_PAGE_SIZE)}
                  autoLoad
                  label="bookings"
                />
              ) : (
                <PaginationBar
                  page={page}
                  totalPages={Math.max(1, Math.ceil(filteredBookings.length / DEFAULT_PAGE_SIZE))}
                  total={filteredBookings.length}
                  limit={DEFAULT_PAGE_SIZE}
                  className="md:pr-24"
                  onPageChange={(nextPage) => {
                    setPage(nextPage);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )
            )}
          </>
        )}

        {showWizard && !isDemo && (
          <div
            ref={wizardRef}
            className={`mx-auto ${wizardMaxWidth} space-y-4 pb-24 sm:pb-6 md:space-y-6`}
          >
            <WizardStepper
              currentStep={wizardStep}
              isEditingDraft={Boolean(editingDraftId)}
              onStepChange={setWizardStep}
              onBackOrClose={() => {
                if (wizardStep > 1) setWizardStep((wizardStep - 1) as WizardStepNumber);
                else {
                  setShowWizard(false);
                  resetWizardState();
                }
              }}
              onCancel={() => {
                setShowWizard(false);
                resetWizardState();
              }}
            />

            {wizardStep === 1 && (
              <CustomerStep
                customers={customers}
                selectedCustomer={selectedCustomer}
                showMobilePortal={showMobilePortal}
                onSelectCustomer={setSelectedCustomer}
                onOpenNewCustomer={() => setShowCustomerForm(true)}
                onContinue={() => setWizardStep(2)}
              />
            )}

            {wizardStep === 2 && (
              <ItemsStep
                assets={assets}
                conflictingAssetIds={wizardConflictingAssetIds}
                conflictDetailsByAssetId={wizardConflictDetailsByAssetId}
                selectedAssets={selectedAssets}
                startDate={startDate}
                endDate={endDate}
                pickupDisplay={pickupDisplay}
                returnDisplay={returnDisplay}
                durationLabel={pricing.durationLabel}
                durationDays={pricing.days}
                currencySymbol={currencySymbol}
                showMobilePortal={showMobilePortal}
                onOpenCalendarPicker={() => setShowCalendarPicker(true)}
                onAddAsset={(asset) => setSelectedAssets((prev) => [...prev, asset])}
                onRemoveAssetByName={(name) => {
                  setSelectedAssets((prev) => {
                    const index = prev.findIndex((a) => a.name === name);
                    if (index === -1) return prev;
                    const next = [...prev];
                    next.splice(index, 1);
                    return next;
                  });
                }}
                onContinue={() => setWizardStep(3)}
              />
            )}

            {wizardStep === 3 && (
              <DetailsStep
                startDate={startDate}
                endDate={endDate}
                pickupDisplay={pickupDisplay}
                returnDisplay={returnDisplay}
                durationLabel={pricing.durationLabel}
                durationDays={pricing.days}
                deliveryType={deliveryType}
                advanceCollected={advanceCollected}
                depositCollected={depositCollected}
                paymentMethod={paymentMethod}
                discountType={discountType}
                discountValue={discountValue}
                specialInstructions={specialInstructions}
                netTotal={pricing.total}
                balanceDue={balanceDue}
                currencySymbol={currencySymbol}
                currencyCode={user?.currency || 'INR'}
                showMobilePortal={showMobilePortal}
                isBackdated={isBackdatedStart}
                alreadyHandedOver={alreadyHandedOver}
                actualHandoverAt={actualHandoverAt}
                placeOfSupply={placeOfSupply}
                taxEnabled={Boolean(user?.billing?.taxEnabled)}
                shopStateConfigured={Boolean(defaultShopState)}
                onPlaceOfSupplyChange={setPlaceOfSupply}
                onAlreadyHandedOverChange={setAlreadyHandedOver}
                onActualHandoverAtChange={setActualHandoverAt}
                onOpenCalendarPicker={() => setShowCalendarPicker(true)}
                onDeliveryTypeChange={setDeliveryType}
                onAdvanceChange={setAdvanceCollected}
                onDepositChange={setDepositCollected}
                onPaymentMethodChange={setPaymentMethod}
                onDiscountTypeChange={setDiscountType}
                onDiscountValueChange={setDiscountValue}
                onInstructionsChange={setSpecialInstructions}
                onContinue={() => setWizardStep(4)}
              />
            )}

            {wizardStep === 4 && (
              <ReviewStep
                customer={selectedCustomer}
                selectedAssets={selectedAssets}
                startDate={startDate}
                endDate={endDate}
                pickupTimeLabel={pickupTimeLabel}
                returnTimeLabel={returnTimeLabel}
                timezone={shopTz}
                timezoneLabel={shopTzLabel}
                durationLabel={pricing.durationLabel}
                durationDays={pricing.days}
                deliveryType={deliveryType}
                discountType={discountType}
                discountValue={discountValue}
                discountAmount={pricing.discountAmount}
                rentSubtotal={pricing.subtotal}
                deliveryFee={pricing.deliveryFee}
                taxName={user?.billing?.taxName || 'GST'}
                taxRate={pricing.taxRate}
                taxAmount={pricing.taxAmount}
                shopState={user?.billing?.businessState}
                shopGstin={user?.billing?.taxId}
                placeOfSupply={placeOfSupply}
                netTotal={pricing.total}
                advanceNum={advanceNum}
                depositNum={depositNum}
                balanceDue={balanceDue}
                payingNow={payingNow}
                currencySymbol={currencySymbol}
                isEditingDraft={Boolean(editingDraftId)}
                isSubmitting={createBookingMutation.isPending || updateBookingMutation.isPending}
                showMobilePortal={showMobilePortal}
                actualHandoverAt={
                  isBackdatedStart && alreadyHandedOver && actualHandoverAt
                    ? new Date(actualHandoverAt).toISOString()
                    : null
                }
                onEditStep={setWizardStep}
                onConfirmBooking={handleConfirmBooking}
              />
            )}
          </div>
        )}

        {showCustomerForm && (
          <CustomerRegistrationForm
            isSubmitting={createCustomerMutation.isPending}
            onCancel={() => setShowCustomerForm(false)}
            onSubmitPayload={handleCreateCustomer}
          />
        )}

        <DateRangePickerModal
          isOpen={showCalendarPicker}
          startDate={startDate}
          endDate={endDate}
          pickupTime={pickupTime}
          returnTime={returnTime}
          timezone={shopTz}
          currentMonthView={currentMonthView}
          onMonthChange={setCurrentMonthView}
          onChangeRange={(nextStart, nextEnd, times) => {
            setStartDate(nextStart);
            setEndDate(nextEnd);
            if (times) {
              setPickupTime(times.pickupTime);
              setReturnTime(times.returnTime);
            }
          }}
          onClose={() => setShowCalendarPicker(false)}
        />

        {showSuccessScreen && (() => {
          const createdLedger = lastCreatedBooking ? getBookingLedger(lastCreatedBooking) : null;
          const confirmationCustomer = lastCreatedBooking
            ? {
                id: lastCreatedBooking.customerId || '',
                name: lastCreatedBooking.customerName,
                email: lastCreatedBooking.customerEmail,
                phone: lastCreatedBooking.customerPhone || '',
                avatar: lastCreatedBooking.customerAvatar,
                tier: lastCreatedBooking.customerTier,
              }
            : selectedCustomer;
          const successPickup = lastCreatedBooking?.pickupAt || lastCreatedBooking?.rawStartDate;
          const successReturn = lastCreatedBooking?.returnAt || lastCreatedBooking?.rawEndDate;
          const successPeriodLabel =
            successPickup && successReturn
              ? formatShopRange(
                  successPickup,
                  successReturn,
                  lastCreatedBooking?.bookingTimezone || shopTz,
                )
              : undefined;
          const successDurationLabel =
            successPickup && successReturn
              ? calculateBillableDuration(successPickup, successReturn).label
              : undefined;
          return (
            <BookingSuccessView
              customer={confirmationCustomer}
              bookingIds={lastCreatedBookingIds}
              periodLabel={successPeriodLabel}
              durationLabel={successDurationLabel}
              advancePaid={createdLedger?.paymentsCollected ?? lastCreatedBooking?.advancePaid ?? 0}
              securityDeposit={createdLedger?.depositHeld ?? lastCreatedBooking?.securityDeposit ?? 0}
              balanceDue={createdLedger?.amountDue ?? 0}
              currencySymbol={currencySymbol}
              onViewDetails={(targetId) => {
                setShowSuccessScreen(false);
                resetWizardState();
                setActiveTab('Upcoming');
                const found = bookings.find((b) => b.id === targetId) || lastCreatedBooking;
                if (found) setViewingBooking(found);
              }}
              onBackToBookings={() => {
                setShowSuccessScreen(false);
                resetWizardState();
                setActiveTab('Upcoming');
              }}
            />
          );
        })()}

        <BookingDetailsModal
          booking={activeViewingBooking}
          currencySymbol={currencySymbol}
          onClose={() => setViewingBooking(null)}
          isUpdating={updateBookingMutation.isPending}
          onRecordPayment={handleRecordPayment}
          onRequestCancel={() => setShowCancelConfirm(true)}
          onEditDraft={handleEditDraft}
          onConfirmDraft={handleConfirmDraft}
          onHandover={handleHandover}
          onMarkReturned={handleMarkReturned}
          onDownloadInvoice={async (booking) => {
            let freshLedger = booking.ledger;
            if (!freshLedger) {
              try {
                const res = await bookingsApi.listPayments(booking.id);
                freshLedger = res.summary;
              } catch {
                // Fallback handled inside downloadInvoice
              }
            }
            void downloadInvoice(
              booking,
              user?.businessName || 'Rentive',
              user?.currency || 'INR',
              user?.billing,
              freshLedger,
              { phone: user?.phone },
            );
          }}
        />

        <CancelBookingDialog
          isOpen={showCancelConfirm}
          onClose={() => setShowCancelConfirm(false)}
          cancelReason={cancelReason}
          onCancelReasonChange={setCancelReason}
          onConfirm={handleCancelBooking}
          isPending={updateBookingMutation.isPending}
        />

        <HandoverConfirmDialog
          booking={earlyHandoverBooking}
          isEarly={earlyHandoverBooking ? isBookingFuture(earlyHandoverBooking.rawStartDate) : false}
          categories={categories}
          assetCategoriesById={assetCategoriesById}
          onClose={() => setEarlyHandoverBooking(null)}
          onConfirm={handleConfirmEarlyHandover}
          isPending={updateBookingMutation.isPending}
        />

        <ReturnBookingModal
          booking={returningBooking}
          currencySymbol={currencySymbol}
          categories={categories}
          assetCategoriesById={assetCategoriesById}
          onClose={() => setReturningBooking(null)}
          onConfirm={handleConfirmReturn}
          isPending={returnBookingMutation.isPending}
        />
      </div>

      {isMainDashboardVisible && (
        <motion.button
          type="button"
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
