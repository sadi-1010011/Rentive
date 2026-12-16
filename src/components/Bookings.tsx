/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {

  Search,
  Calendar as CalendarIcon,
  ArrowLeft,
  X,
  UserPlus,
  CheckCircle,
  AlertCircle,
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
  Filter,
  Download,
  CalendarDays
} from 'lucide-react';
import html2pdf from 'html2pdf.js';
import type { Booking, Customer, Asset } from '@/types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { downloadInvoice } from '@/utils/pdfGenerator';
import { useAppStore } from '@/store/useAppStore';
import { toast } from '@/hooks/useToast';

export default function Bookings() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAppStore();

  const { data: bookings = [], isLoading: isLoadingBookings } = useQuery({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await api.get('/bookings');
      return data || [];
    },
    select: (data) => data.map((b: any) => ({
      id: b.id,
      customerName: b.customers?.name || 'Unknown',
      customerEmail: b.customers?.email || '',
      customerAvatar: b.customers?.avatar_url || '',
      customerTier: b.customers?.tier || 'Standard',
      assetName: b.booking_assets?.[0]?.assets?.name || 'Multiple Items',
      startDate: new Date(b.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      endDate: new Date(b.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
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
      rentedAssets: b.booking_assets?.map((ba: any) => ({
        id: ba.assets?.id,
        name: ba.assets?.name,
        rate: ba.assets?.daily_rate,
      })) || [],
      cancellationReason: b.cancellation_reason || undefined
    }))
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: async () => {
      const { data } = await api.get('/customers');
      return data;
    }
  });

  const { data: assets = [] } = useQuery({
    queryKey: ['assets'],
    queryFn: async () => {
      const { data } = await api.get('/assets');
      return data.map((a: any) => ({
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
    }
  });

  const createCustomerMutation = useMutation({
    mutationFn: (newCustomer: any) => api.post('/customers', newCustomer),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customers'] })
  });

  const createBookingMutation = useMutation({
    mutationFn: (newBooking: any) => api.post('/bookings', newBooking),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Booking created successfully!');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Failed to create booking.');
    }
  });

  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string, updates: any }) => {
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
    prefillAssetId: searchParams.get('prefillAssetId') || searchParams.get('assetId')
  };

  // Navigation states
  const [activeTab, setActiveTab] = useState<'Upcoming' | 'Active' | 'Completed' | 'Drafts'>('Upcoming');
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
  const [showCustomerForm, setShowCustomerForm] = useState(initialSubView?.openCustomerForm || false);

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
    return searchParams.get('startDate') || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  });
  const [endDate, setEndDate] = useState(() => {
    if (searchParams.get('endDate')) return searchParams.get('endDate')!;
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  });
  const [isSelectingEndDate, setIsSelectingEndDate] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'Delivery' | 'Pickup'>('Delivery');
  const [insuranceType, setInsuranceType] = useState<'Premium' | 'Basic' | 'None'>('None');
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

  const [filterMode, setFilterMode] = useState<'All' | 'Delivery' | 'Pickup'>('All');

  // Filter regular bookings list
  const filteredBookings = bookings.filter((b: Booking) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      b.id.toLowerCase().includes(query) ||
      b.customerName.toLowerCase().includes(query) ||
      b.customerEmail.toLowerCase().includes(query) ||
      b.assetName.toLowerCase().includes(query) ||
      (b.rentedAssets?.some((asset: any) => asset.name.toLowerCase().includes(query)));

    const matchesFilter = filterMode === 'All' || b.deliveryType === filterMode;

    if (!matchesSearch || !matchesFilter) return false;

    if (activeTab === 'Upcoming') {
      return (b.status === 'Ready for Pickup' || b.status === 'Overdue Payment');
    }
    if (activeTab === 'Active') {
      return (b.status === 'Out for Delivery' || b.status === 'Active');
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
      avatar_url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDZ-QNSbU7zsrjDUfOIDTLY8PKHHR_Ugng3szzCxAmrc_H0Zp-3bUU4YpgNo4XEY3pByPzrR7jGjmyBIJoG0Fvm0JTZrvFsgyc-bhYbCz-3obwRMeX5gUDNPBat18xytZudURSNUg9WYwLCgEMYHiwAXn3Z2qRPoswVv5hzT4k59d0O3vT8URLtyoucfikm0ezq8-ESsB18MXvB6VjESHH9gadfWECpElTL9CO2QL7aYbubQRy1INc9',
      kyc_status: newCustTier === 'VIP Gold' ? 'Verified' : 'Pending',
      id_url: newCustIdUrl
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
      }
    });
  };

  // Handle creating booking
  const handleConfirmBooking = (isDraft: boolean = false) => {
    if (!selectedCustomer || selectedAssets.length === 0) return;

    const days = getDuration();
    let totalSubtotal = 0;
    let totalInsurance = 0;

    const assetIds = selectedAssets.map(asset => {
      const itemSub = asset.rate * days;
      totalSubtotal += itemSub;
      totalInsurance += insuranceType === 'Premium' ? 25 * days : insuranceType === 'Basic' ? 10 * days : 0;
      return asset.id;
    });

    const deliveryFee = deliveryType === 'Delivery' ? 50 : 0;
    const itemDiscount = getDiscountAmount(totalSubtotal);
    const itemTotal = totalSubtotal + deliveryFee + totalInsurance - itemDiscount;

    const newBooking = {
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
      payment_method: ((parseFloat(advanceCollected) || 0) > 0 || (parseFloat(depositCollected) || 0) > 0) ? paymentMethod : null,
      notes: specialInstructions || (isDraft ? 'Draft saved.' : 'Self-checkout pending. Completed booking details compiled successfully.'),
    };

    createBookingMutation.mutate(newBooking, {
      onSuccess: (data) => {
        setLastCreatedBookingIds([data.data.id]);
        setShowWizard(false);
        setShowSuccessScreen(true);
      }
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
      updates: { status: nextStatus }
    });
  };

  const handleCompleteDraft = (e: React.MouseEvent, booking: Booking) => {
    e.stopPropagation();
    updateBookingMutation.mutate({
      id: booking.id,
      updates: { status: 'Ready for Pickup' }
    });
  };

  const handleCancelBooking = () => {
    if (!viewingBooking || !cancelReason.trim()) return;
    updateBookingMutation.mutate({
      id: viewingBooking.id,
      updates: { status: 'Cancelled', cancellation_reason: cancelReason.trim() }
    });
  };

  const calculateTotal = () => {
    const dailyRate = selectedAssets.reduce((sum, a) => sum + a.rate, 0);
    const days = getDuration();
    const subtotal = dailyRate * days;
    const deliveryFee = deliveryType === 'Delivery' ? 50 : 0;
    const insuranceFee = insuranceType === 'Premium' ? 25 * days * selectedAssets.length : insuranceType === 'Basic' ? 10 * days * selectedAssets.length : 0;

    let total = subtotal + deliveryFee + insuranceFee;
    total -= getDiscountAmount(subtotal);
    return Math.max(0, total);
  };

  return (
    <>
      <div className="space-y-6 pb-24 md:pb-6 animate-fadeIn">
        {/* 1. Main Bookings Dashboard Grid */}
        {!showWizard && !showCustomerForm && !showCalendarPicker && !showSuccessScreen && (
          <>
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className='hidden md:block'>
                <h1 className="text-3xl font-semibold text-[#1a1c1a] tracking-tight">Bookings</h1>
                <p className="text-sm text-[#5f5e5e] mt-1">Manage your property and asset reservations.</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                <div className="w-full sm:w-80 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
                  <input
                    type="text"
                    placeholder="Search bookings, ID, assets..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-12 pl-10 pr-4 rounded-2xl border border-[#d0c5af] bg-white focus:border-[#735c00] focus:ring-2 focus:ring-[#735c00]/20 transition-all text-sm outline-none shadow-sm"
                  />
                </div>
                {/* <div className="relative w-full sm:w-auto">
                <select
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value as any)}
                  className="w-full sm:w-auto h-12 pl-4 pr-10 rounded-2xl border border-[#d0c5af] bg-white text-[#4d4635] text-sm font-semibold outline-none shadow-sm appearance-none cursor-pointer focus:border-[#735c00]"
                >
                  <option value="All">All Fulfillments</option>
                  <option value="Delivery">Delivery Only</option>
                  <option value="Pickup">Pickup Only</option>
                </select>
                <Filter className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
              </div> */}
              </div>
            </div>

            {/* Segmented Control */}
            <div className="inline-flex bg-[#efeeeb] rounded-xl p-1 w-full md:w-auto overflow-x-auto no-scrollbar">
              {(['Upcoming', 'Active', 'Completed', 'Drafts'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => handleTabChange(tab)}
                  className={`flex-1 md:flex-none md:px-6 px-4 py-2.5 rounded-lg text-xs font-bold transition-all  ${activeTab === tab
                    ? 'bg-white text-[#735c00] shadow-sm'
                    : 'text-[#4d4635] hover:bg-[#e3e2e0]'
                    }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Bookings Lists */}
            <div
              className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 transition-all duration-300 ease-out ${isTabTransitioning ? 'opacity-0 translate-y-3' : 'opacity-100 translate-y-0'}`}
            >
              {filteredBookings.length === 0 ? (
                <div className="col-span-full py-16 text-center text-gray-500 bg-white rounded-2xl border border-dashed border-[#d0c5af]">
                  <CalendarIcon className="w-12 h-12 mx-auto text-gray-300 mb-2" />
                  <p className="text-sm font-semibold">No bookings found in this section.</p>
                </div>
              ) : (
                filteredBookings.map((booking: Booking) => (
                  <div
                    key={booking.id}
                    className="bg-white rounded-[20px] shadow-sm overflow-hidden flex flex-col border border-[#e3e2e0] hover:border-[#d0c5af] transition-all"
                  >
                    <div className="p-4 border-b border-[#efeeeb] flex justify-between items-center bg-[#faf9f6]">
                      <div className="flex items-center gap-3">
                        {booking.customerAvatar ? (
                          <img
                            src={booking.customerAvatar}
                            alt={booking.customerName}
                            className="w-8 h-8 rounded-full object-cover shadow-sm"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#e4e2e1] text-[#1a1c1a] flex items-center justify-center font-bold text-xs uppercase">
                            {booking.customerName.split(' ').map((n: string) => n[0]).join('')}
                          </div>
                        )}
                        <span className="font-semibold text-sm text-[#1a1c1a]">{booking.customerName}</span>
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${booking.status === 'Ready for Pickup' ? 'bg-[#fff8e7] text-[#735c00]' :
                        (booking.status === 'Overdue Payment' || booking.status === 'Cancelled') ? 'bg-[#ffdad6] text-[#93000a]' : 'bg-[#e8eeff] text-[#1a43e5]'
                        }`}>
                        {booking.status}
                      </span>
                    </div>
                    <div className="p-5 grow space-y-3">
                      <h3 className="font-semibold text-[#1a1c1a] text-lg leading-snug">{booking.assetName}</h3>
                      <div className="flex items-center gap-2 text-[#5f5e5e] text-xs font-medium">
                        <CalendarDays className="w-4 h-4 text-[#735c00]" />
                        <span>{booking.startDate} - {booking.endDate}</span>
                      </div>
                      <p className="text-xs text-[#5f5e5e] leading-relaxed line-clamp-2">{booking.details}</p>
                    </div>
                    <div className="p-4 bg-[#f4f3f1] flex justify-between items-center">
                      <span className="text-xs font-bold text-[#1a1c1a]">Est. Total: ₹{booking.total}</span>
                      <div className="flex gap-2">
                        {booking.status === 'Draft' && (
                          <button
                            onClick={(e) => handleCompleteDraft(e, booking)}
                            disabled={updateBookingMutation.isPending}
                            className="px-4 py-1.5 rounded-lg bg-[#735c00] hover:bg-[#5a4500] text-white font-semibold text-xs transition-all shadow-sm disabled:opacity-50"
                          >
                            Complete
                          </button>
                        )}
                        {booking.status === 'Ready for Pickup' && (
                          <button
                            onClick={(e) => handleIssueItem(e, booking)}
                            disabled={updateBookingMutation.isPending}
                            className="px-4 py-1.5 rounded-lg bg-[#735c00] hover:bg-[#5a4500] text-white font-semibold text-xs transition-all shadow-sm disabled:opacity-50"
                          >
                            Issue Item
                          </button>
                        )}
                        <button
                          onClick={() => setViewingBooking(booking)}
                          className="px-4 py-1.5 rounded-lg bg-white hover:bg-[#e9e8e5] text-[#735c00] border border-[#d0c5af] font-semibold text-xs transition-all shadow-sm"
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

          </>
        )}

        {/* 2. Create Booking Wizard Container */}
        {showWizard && (
          <div ref={wizardRef} className="max-w-2xl mx-auto space-y-6 pt-4">
            {/* Header */}
            <header className="flex items-center justify-between md:py-4 md:border-b border-[#efeeeb]">
              <button
                onClick={() => {
                  if (wizardStep > 1) setWizardStep((wizardStep - 1) as any);
                  else setShowWizard(false);
                }}
                className="p-2 -ml-2 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center text-[#735c00]"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-xl font-bold text-[#1a1c1a]">New Booking</h1>
              <button
                onClick={() => setShowWizard(false)}
                className="p-2 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center text-[#5f5e5e]"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {/* Stepper progress indicator bar */}
            <div className="bg-[#f4f3f1] p-4 rounded-xl border border-[#efeeeb]">
              <div className="relative flex justify-between items-center text-center max-w-sm mx-auto">
                <div className="absolute top-4 left-6 right-6 h-0.5 bg-[#d0c5af] z-0">
                  <div className="h-full bg-[#735c00] transition-all duration-300" style={{ width: `${(wizardStep - 1) * 33.33}%` }}></div>
                </div>

                <div className="relative z-10 flex flex-col items-center gap-1.5 bg-[#f4f3f1] px-2">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${wizardStep >= 1 ? 'bg-[#735c00] text-white shadow-sm' : 'bg-[#e3e2e0] text-[#5f5e5e]'}`}>1</div>
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${wizardStep >= 1 ? 'text-[#735c00]' : 'text-gray-400'}`}>Customer</span>
                </div>
                <div className="relative z-10 flex flex-col items-center gap-1.5 bg-[#f4f3f1] px-2">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${wizardStep >= 2 ? 'bg-[#735c00] text-white shadow-sm' : 'bg-[#e3e2e0] text-[#5f5e5e]'}`}>2</div>
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${wizardStep >= 2 ? 'text-[#735c00]' : 'text-gray-400'}`}>Items</span>
                </div>
                <div className="relative z-10 flex flex-col items-center gap-1.5 bg-[#f4f3f1] px-2">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${wizardStep >= 3 ? 'bg-[#735c00] text-white shadow-sm' : 'bg-[#e3e2e0] text-[#5f5e5e]'}`}>3</div>
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${wizardStep >= 3 ? 'text-[#735c00]' : 'text-gray-400'}`}>Details</span>
                </div>
                <div className="relative z-10 flex flex-col items-center gap-1.5 bg-[#f4f3f1] px-2">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${wizardStep >= 4 ? 'bg-[#735c00] text-white shadow-sm' : 'bg-[#e3e2e0] text-[#5f5e5e]'}`}>4</div>
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${wizardStep >= 4 ? 'text-[#735c00]' : 'text-gray-400'}`}>Review</span>
                </div>
              </div>
            </div>

            {/* STEP 1: Select Customer */}
            {wizardStep === 1 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
                    <input
                      type="text"
                      placeholder="Search recent customer roster..."
                      className="w-full h-12 pl-10 pr-4 bg-white rounded-xl border border-[#d0c5af] outline-none text-sm focus:border-[#735c00] focus:ring-1 focus:ring-[#735c00]"
                    />
                  </div>
                  <button
                    onClick={() => setShowCustomerForm(true)}
                    className="w-full h-12 rounded-xl border border-dashed border-[#735c00] text-[#735c00] hover:bg-[#fff8e7] flex items-center justify-center gap-2 font-bold text-sm bg-white"
                  >
                    <UserPlus className="w-5 h-5" />
                    Create New Customer Profile
                  </button>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">Recent Customers</h3>

                  {customers.map((cust: Customer) => {
                    const isSelected = selectedCustomer?.id === cust.id;
                    return (
                      <div
                        key={cust.id}
                        onClick={() => setSelectedCustomer(cust)}
                        className={`rounded-2xl p-4 shadow-sm border flex items-center justify-between cursor-pointer transition-all ${isSelected
                          ? 'border-[#735c00] bg-[#fff8e7]'
                          : 'border-[#efeeeb] bg-white hover:border-[#d0c5af]'
                          }`}
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={cust.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(cust.name || 'C')}&background=F3F4F6&color=4B5563`}
                            alt={cust.name}
                            className="w-12 h-12 rounded-full object-cover shadow-sm border-2 border-white"
                            referrerPolicy="no-referrer"
                          />
                          <div>
                            <h4 className="font-bold text-sm text-[#1a1c1a]">{cust.name}</h4>
                            <p className="text-xs text-[#5f5e5e]">{cust.email}</p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${cust.tier === 'VIP Gold' ? 'bg-[#ffe088] text-[#554300]' :
                            cust.tier === 'Premium' ? 'bg-[#e4e2e1] text-[#1b1c1c]' : 'bg-[#f4f3f1] text-[#5f5e5e]'
                            }`}>
                            {cust.tier}
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-[#735c00] font-bold" />}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Sticky Action Footer */}
                <div className="pt-6 border-t border-[#efeeeb]">
                  <button
                    onClick={() => setWizardStep(2)}
                    disabled={!selectedCustomer}
                    className="w-full h-12 bg-[#735c00] hover:bg-[#5a4500] disabled:bg-gray-200 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    Continue to Items <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Select Items */}
            {wizardStep === 2 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
                    <input
                      type="text"
                      value={assetSearchQuery}
                      onChange={(e) => setAssetSearchQuery(e.target.value)}
                      placeholder="Search equipment category catalog..."
                      className="w-full h-12 pl-10 pr-4 bg-white rounded-xl border border-[#d0c5af] outline-none text-sm"
                    />
                  </div>
                </div>

                {/* Asset Grid Selection */}
                <div className="grid grid-cols-2 gap-4">
                  {Object.values(assets.reduce((acc: any, asset: Asset) => {
                    if (!acc[asset.name]) acc[asset.name] = { ...asset, quantity: 0, availableAssets: [] };
                    if (asset.status === 'Available') {
                      acc[asset.name].quantity += 1;
                      acc[asset.name].availableAssets.push(asset);
                    }
                    return acc;
                  }, {} as Record<string, Asset & { quantity: number; availableAssets: Asset[] }>))
                    .filter((group: any) => {
                      const isSelected = selectedAssets.some(a => a.name === group.name);
                      const matchesSearch = group.name.toLowerCase().includes(assetSearchQuery.toLowerCase()) ||
                        group.category.toLowerCase().includes(assetSearchQuery.toLowerCase());
                      return matchesSearch || isSelected;
                    })
                    .map((group: any) => {
                      const selectedCount = selectedAssets.filter(a => a.name === group.name).length;
                      const isSelected = selectedCount > 0;
                      const isUnavailable = group.quantity === 0;

                      return (
                        <div
                          key={group.id}
                          onClick={() => {
                            if (isUnavailable) return;
                            if (selectedCount < group.quantity) {
                              const unselected = group.availableAssets.find((a: Asset) => !selectedAssets.some((sa: Asset) => sa.id === a.id));
                              if (unselected) setSelectedAssets(prev => [...prev, unselected]);
                            }
                          }}
                          className={`bg-white rounded-2xl shadow-sm overflow-hidden relative border transition-all ${isUnavailable ? 'opacity-50 grayscale cursor-not-allowed' :
                            `cursor-pointer ${isSelected ? 'border-2 border-[#735c00] scale-[1.01]' : 'border-[#efeeeb] hover:border-[#d0c5af]'}`
                            }`}
                        >
                          {/* Checkbox / Quantity indicator */}
                          <div className="absolute top-2 right-2 z-20">
                            {isSelected ? (
                              <div className="flex items-center bg-white rounded-lg shadow-md border border-[#735c00] overflow-hidden" onClick={(e) => e.stopPropagation()}>
                                <button
                                  onClick={() => {
                                    setSelectedAssets(prev => {
                                      const index = prev.findIndex(a => a.name === group.name);
                                      if (index !== -1) {
                                        const next = [...prev];
                                        next.splice(index, 1);
                                        return next;
                                      }
                                      return prev;
                                    });
                                  }}
                                  className="px-2.5 py-1.5 hover:bg-[#efeeeb] text-[#735c00] font-bold transition-colors"
                                >-</button>
                                <span className="px-2 font-bold text-sm text-[#1a1c1a]">{selectedCount}</span>
                                <button
                                  onClick={() => {
                                    if (selectedCount < group.quantity) {
                                      const unselected = group.availableAssets.find((a: Asset) => !selectedAssets.some((sa: Asset) => sa.id === a.id));
                                      if (unselected) setSelectedAssets(prev => [...prev, unselected]);
                                    }
                                  }}
                                  disabled={selectedCount >= group.quantity}
                                  className="px-2.5 py-1.5 hover:bg-[#efeeeb] text-[#735c00] font-bold transition-colors disabled:opacity-50"
                                >+</button>
                              </div>
                            ) : (
                              <div className={`w-6 h-6 rounded-full border bg-white/80 flex items-center justify-center ${isUnavailable ? 'border-gray-200' : 'border-gray-300'}`}>
                                {!isUnavailable && <Plus className="w-4 h-4 text-gray-400" />}
                              </div>
                            )}
                          </div>

                          <div className="h-32 bg-gray-50 w-full relative">
                            <img
                              src={group.image}
                              alt={group.name}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="p-3 space-y-1">
                            <span className="text-[10px] uppercase font-bold text-[#5f5e5e] tracking-wider">{group.category}</span>
                            <h3 className="font-bold text-sm text-[#1a1c1a] truncate">{group.name}</h3>
                            <div className="flex justify-between items-center pt-1">
                              <span className="text-xs text-[#5f5e5e] font-semibold">₹{group.rate}/day</span>
                              <span className={`text-[10px] font-bold ${isUnavailable ? 'text-gray-500' : 'text-green-700'}`}>
                                {isUnavailable ? 'Unavailable' : `${group.quantity} Available`}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Bottom Sticky Action Footer */}
                <div className="pt-6 border-t border-[#efeeeb] flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">{selectedAssets.length} Item{selectedAssets.length !== 1 ? 's' : ''} Selected</p>
                    <p className="text-lg font-bold text-[#1a1c1a]">₹{selectedAssets.reduce((sum, a) => sum + a.rate, 0)} <span className="text-xs text-gray-400 font-normal">/day</span></p>
                  </div>
                  <button
                    onClick={() => setWizardStep(3)}
                    disabled={selectedAssets.length === 0}
                    className="px-8 h-12 bg-[#735c00] hover:bg-[#5a4500] disabled:bg-gray-200 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Booking Details */}
            {wizardStep === 3 && (
              <div className="space-y-6 animate-fadeIn">
                {/* Rental Period */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-[#1a1c1a]">Rental Period</h2>
                  <div
                    onClick={() => setShowCalendarPicker(true)}
                    className="bg-white rounded-2xl p-5 shadow-sm border border-[#efeeeb] hover:border-[#735c00] flex gap-4 cursor-pointer relative"
                  >
                    <div className="flex-1 flex flex-col gap-1">
                      <label className="text-xs font-bold uppercase tracking-wider text-[#5f5e5e]">Start Date</label>
                      <div className="flex items-center gap-2 text-[#1a1c1a] font-semibold">
                        <CalendarIcon className="w-4 h-4 text-[#735c00]" />
                        <span>{startDate}</span>
                      </div>
                    </div>
                    <div className="w-px bg-[#efeeeb]" />
                    <div className="flex-1 flex flex-col gap-1">
                      <label className="text-xs font-bold uppercase tracking-wider text-[#5f5e5e]">End Date</label>
                      <div className="flex items-center gap-2 text-[#1a1c1a] font-semibold">
                        <CalendarIcon className="w-4 h-4 text-[#735c00]" />
                        <span>{endDate}</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-[10px] text-gray-400 text-center font-medium">Click on dates summary to select custom durations dynamically</p>
                </section>

                {/* Delivery Type */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-[#1a1c1a]">Delivery Type</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <label className="cursor-pointer">
                      <input
                        type="radio"
                        name="delivery_type"
                        checked={deliveryType === 'Delivery'}
                        onChange={() => setDeliveryType('Delivery')}
                        className="sr-only"
                      />
                      <div className={`rounded-2xl p-5 border-2 flex flex-col items-center justify-center gap-2 h-32 transition-all ${deliveryType === 'Delivery' ? 'border-[#735c00] bg-[#fff8e7] shadow-sm' : 'border-[#efeeeb] bg-white'
                        }`}>
                        <Truck className="w-8 h-8 text-[#735c00]" />
                        <span className="font-bold text-sm text-[#1a1c1a]">Delivery</span>
                        <span className="text-xs text-[#5f5e5e]">+₹50.00</span>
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
                      <div className={`rounded-2xl p-5 border-2 flex flex-col items-center justify-center gap-2 h-32 transition-all ${deliveryType === 'Pickup' ? 'border-[#735c00] bg-[#fff8e7] shadow-sm' : 'border-[#efeeeb] bg-white'
                        }`}>
                        <Store className="w-8 h-8 text-[#5f5e5e]" />
                        <span className="font-bold text-sm text-[#1a1c1a]">Pickup</span>
                        <span className="text-xs text-[#735c00] font-semibold">Free</span>
                      </div>
                    </label>
                  </div>
                </section>

                {/* Payment Details */}
                <section className="space-y-4">
                  <h2 className="text-lg font-bold text-[#1a1c1a]">Payment Details</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold capitalize tracking-wider text-[#5f5e5e]">Advance Collected</label>
                      <input type="number" value={advanceCollected} onChange={(e) => setAdvanceCollected(e.target.value)} placeholder="₹0.00" className="w-full h-12 px-4 rounded-xl border border-[#d0c5af] outline-none focus:border-[#735c00] focus:ring-1 focus:ring-[#735c00]" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold capitalize tracking-wider text-[#5f5e5e]">Security Deposit</label>
                      <input type="number" value={depositCollected} onChange={(e) => setDepositCollected(e.target.value)} placeholder="₹500" className="w-full h-12 px-4 rounded-xl border border-[#d0c5af] outline-none focus:border-[#735c00] focus:ring-1 focus:ring-[#735c00]" />
                    </div>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-[#efeeeb]">
                    <label className="text-xs font-bold capitalize tracking-wider text-[#5f5e5e]">Payment Method</label>
                    <div className="grid grid-cols-4 gap-2">
                      {['Cash', 'UPI', 'Card', 'Bank'].map(method => {
                        const isDisabled = (parseFloat(advanceCollected) || 0) === 0 && (parseFloat(depositCollected) || 0) === 0;
                        return (
                          <button
                            key={method}
                            disabled={isDisabled}
                            onClick={() => setPaymentMethod(method as any)}
                            className={`h-10 rounded-lg border text-xs font-bold transition-all ${isDisabled ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed' : paymentMethod === method ? 'bg-[#735c00] text-white border-[#735c00] shadow-sm' : 'bg-white border-[#d0c5af] text-[#1a1c1a] hover:border-[#735c00]'}`}
                          >
                            {method}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-[#efeeeb]">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold capitalize tracking-wider text-[#5f5e5e]">Apply Discount</label>
                      <div className="flex bg-[#f4f3f1] p-1 rounded-lg">
                        <button onClick={() => setDiscountType('Rupees')} className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${discountType === 'Rupees' ? 'bg-white shadow-sm text-[#735c00]' : 'text-[#5f5e5e]'}`}>₹</button>
                        <button onClick={() => setDiscountType('Percentage')} className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${discountType === 'Percentage' ? 'bg-white shadow-sm text-[#735c00]' : 'text-[#5f5e5e]'}`}>%</button>
                      </div>
                    </div>
                    <input type="number" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder={discountType === 'Percentage' ? '10%' : '₹50'} className="w-full h-12 px-4 rounded-xl border border-[#d0c5af] outline-none focus:border-[#735c00] focus:ring-1 focus:ring-[#735c00]" />
                  </div>
                </section>

                {/* Insurance */}
                {/* <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#1a1c1a]">Insurance Protection</h2>
                  <button
                    onClick={() => setInsuranceType(insuranceType === 'None' ? 'Premium' : 'None')}
                    className={`w-12 h-6 rounded-full transition-colors relative flex items-center ${insuranceType !== 'None' ? 'bg-[#735c00]' : 'bg-gray-200'}`}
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
                    <div className={`rounded-2xl p-4 border-2 flex items-start gap-4 transition-all ${insuranceType === 'Premium' ? 'border-[#735c00] bg-[#fff8e7]' : 'border-[#efeeeb] bg-white hover:bg-[#faf9f6]'
                      }`}>
                      <div className="w-5 h-5 rounded-full border-2 border-[#735c00] flex items-center justify-center mt-1">
                        {insuranceType === 'Premium' && <div className="w-2.5 h-2.5 rounded-full bg-[#735c00]" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-sm text-[#1a1c1a]">Premium Coverage</span>
                          <span className="text-xs font-bold text-[#735c00]">+₹25/day</span>
                        </div>
                        <p className="text-xs text-[#5f5e5e] leading-relaxed">Full protection against damage, theft, and accidental loss. Zero deductible.</p>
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
                    <div className={`rounded-2xl p-4 border-2 flex items-start gap-4 transition-all ${insuranceType === 'Basic' ? 'border-[#735c00] bg-[#fff8e7]' : 'border-[#efeeeb] bg-white hover:bg-[#faf9f6]'
                      }`}>
                      <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex items-center justify-center mt-1">
                        {insuranceType === 'Basic' && <div className="w-2.5 h-2.5 rounded-full bg-[#735c00]" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-sm text-[#1a1c1a]">Basic Coverage</span>
                          <span className="text-xs font-semibold text-[#5f5e5e]">+₹10/day</span>
                        </div>
                        <p className="text-xs text-[#5f5e5e] leading-relaxed">Protection against major damage. ₹500 deductible applies.</p>
                      </div>
                    </div>
                  </label>
                  </div>
                )}
              </section> */}

                {/* Instructions */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-[#1a1c1a]">Further Instructions</h2>
                  <textarea
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    placeholder="Add any special notes or instructions for this booking..."
                    className="w-full h-24 p-4 rounded-xl border border-[#d0c5af] outline-none focus:border-[#735c00] focus:ring-1 focus:ring-[#735c00] resize-none text-sm"
                  />
                </section>

                {/* Bottom Sticky Action Footer */}
                <div className="pt-6 border-t border-[#efeeeb] flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Total Est.</p>
                    <p className="text-xl font-bold text-[#1a1c1a]">₹{calculateTotal()}</p>
                  </div>
                  <button
                    onClick={() => setWizardStep(4)}
                    className="px-8 h-12 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    Review Booking <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Review Booking */}
            {wizardStep === 4 && (
              <div className="space-y-6 animate-fadeIn">
                {/* Customer summary */}
                <section className="bg-white rounded-2xl p-5 border border-[#efeeeb] shadow-sm space-y-4">
                  <div className="flex justify-between items-center border-b border-[#efeeeb] pb-3">
                    <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">Client Information</h3>
                    <button onClick={() => setWizardStep(1)} className="text-[#735c00] hover:underline text-xs font-bold">Edit</button>
                  </div>
                  <div className="flex items-center gap-4">
                    <img
                      src={selectedCustomer?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedCustomer?.name || 'C')}&background=F3F4F6&color=4B5563`}
                      alt={selectedCustomer?.name}
                      className="w-12 h-12 rounded-full object-cover shadow-sm"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <h4 className="font-bold text-base text-[#1a1c1a]">{selectedCustomer?.name}</h4>
                      <span className="inline-flex items-center gap-1 text-[#735c00] text-xs font-semibold mt-0.5">
                        <Shield className="w-3.5 h-3.5" /> {selectedCustomer?.tier} Member
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 pt-2 border-t border-[#f4f3f1] text-xs text-[#5f5e5e]">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-gray-400" />
                      <span>{selectedCustomer?.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-gray-400" />
                      <span>{selectedCustomer?.phone}</span>
                    </div>
                  </div>
                </section>

                {/* Rental Dates Card */}
                <section className="bg-white rounded-2xl p-5 border border-[#efeeeb] shadow-sm space-y-4">
                  <div className="flex justify-between items-center border-b border-[#efeeeb] pb-3">
                    <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">Rental Period</h3>
                    <button onClick={() => setWizardStep(3)} className="text-[#735c00] hover:underline text-xs font-bold">Edit</button>
                  </div>
                  <div className="flex justify-between items-center relative pt-2">
                    <div className="flex flex-col gap-1 z-10 bg-white pr-4">
                      <span className="text-[10px] uppercase font-bold text-gray-400">Pickup</span>
                      <span className="text-xl font-bold text-[#1a1c1a]">{startDate}</span>
                      <span className="text-xs text-[#5f5e5e]">10:00 AM</span>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-[#efeeeb] flex items-center justify-center z-10 text-[#5f5e5e]">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col gap-1 z-10 bg-white pl-4 text-right">
                      <span className="text-[10px] uppercase font-bold text-gray-400">Return</span>
                      <span className="text-xl font-bold text-[#1a1c1a]">{endDate}</span>
                      <span className="text-xs text-[#5f5e5e]">12:00 PM</span>
                    </div>
                  </div>
                  <div className="bg-[#efeeeb] rounded-lg p-3 flex items-center justify-center gap-2">
                    <CalendarIcon className="w-4 h-4 text-[#735c00]" />
                    <span className="text-xs font-bold text-[#1a1c1a]">Total Duration: {getDuration()} Days</span>
                  </div>
                </section>

                {/* Equipment Card */}
                <section className="bg-white rounded-2xl p-5 border border-[#efeeeb] shadow-sm space-y-4">
                  <div className="flex justify-between items-center border-b border-[#efeeeb] pb-3">
                    <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">Selected Equipment</h3>
                    <button onClick={() => setWizardStep(2)} className="text-[#735c00] hover:underline text-xs font-bold">Edit</button>
                  </div>
                  <div className="space-y-4">
                    {Object.values(selectedAssets.reduce((acc, asset) => {
                      if (!acc[asset.name]) acc[asset.name] = { ...asset, quantity: 1 };
                      else acc[asset.name].quantity += 1;
                      return acc;
                    }, {} as Record<string, Asset & { quantity: number }>)).map(group => (
                      <div key={group.id} className="flex gap-4">
                        <img
                          src={group.image}
                          alt={group.name}
                          className="w-16 h-16 rounded-lg object-cover border border-[#e3e2e0]"
                          referrerPolicy="no-referrer"
                        />
                        <div className="flex-1 flex flex-col justify-between py-1">
                          <div>
                            <span className="font-bold text-sm text-[#1a1c1a] block">{group.name}</span>
                            <span className="text-xs text-[#5f5e5e] block">{group.sku} {group.quantity > 1 && '(Multiple)'}</span>
                          </div>
                          <div className="flex justify-between items-end text-xs text-[#5f5e5e] pt-1">
                            <span>{group.quantity}x @ ₹{group.rate}/day</span>
                            <strong className="text-[#1a1c1a]">₹{group.rate * group.quantity * getDuration()}.00</strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Payment Summary */}
                <section className="bg-[#f4f3f1] rounded-2xl p-5 border border-[#d0c5af] space-y-3 relative overflow-hidden">
                  <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">Payment Summary</h3>

                  {/* Rent Subtotal */}
                  <div className="flex justify-between items-center text-sm text-[#5f5e5e]">
                    <span>Total Rent ({selectedAssets.length} item{selectedAssets.length !== 1 ? 's' : ''} x {getDuration()} days)</span>
                    <span>₹{selectedAssets.reduce((sum, a) => sum + (a.rate * getDuration()), 0).toFixed(2)}</span>
                  </div>

                  {/* Delivery */}
                  {deliveryType === 'Delivery' && (
                    <div className="flex justify-between items-center text-sm text-[#5f5e5e]">
                      <span>Delivery Courier Fee</span>
                      <span>₹50.00</span>
                    </div>
                  )}

                  {/* Discount */}
                  {parseFloat(discountValue) > 0 && (
                    <div className="flex justify-between items-center text-sm text-green-700 font-bold">
                      <span>Discount ({discountType === 'Percentage' ? `${discountValue}%` : `₹${discountValue}`})</span>
                      <span>-₹{getDiscountAmount(selectedAssets.reduce((sum, a) => sum + (a.rate * getDuration()), 0)).toFixed(2)}</span>
                    </div>
                  )}

                  {/* Net Rent Payable */}
                  <div className="flex justify-between items-center text-sm text-[#1a1c1a] font-bold border-t border-[#d0c5af] pt-2">
                    <span>Net Rent Payable</span>
                    <span>₹{calculateTotal().toFixed(2)}</span>
                  </div>

                  {/* Advance Collected */}
                  {parseFloat(advanceCollected) > 0 && (
                    <div className="flex justify-between items-center text-sm text-[#5f5e5e]">
                      <span>Advance Collected</span>
                      <span>-₹{parseFloat(advanceCollected).toFixed(2)}</span>
                    </div>
                  )}

                  {/* Balance Rent */}
                  <div className="flex justify-between items-center text-sm text-red-600 font-bold border-b border-[#d0c5af] pb-2">
                    <span>Balance Rent Pending</span>
                    <span>₹{Math.max(0, calculateTotal() - (parseFloat(advanceCollected) || 0)).toFixed(2)}</span>
                  </div>

                  {/* Security Deposit */}
                  <div className="flex justify-between items-center text-sm text-[#5f5e5e] pt-1">
                    <div className="flex items-center gap-1">
                      <span>Refundable Security Deposit</span>
                      <Info className="w-3.5 h-3.5 text-[#5f5e5e] cursor-help" />
                    </div>
                    <span>₹{(parseFloat(depositCollected) || 0).toFixed(2)}</span>
                  </div>

                  {/* Total Paying Now */}
                  <div className="flex justify-between items-end pt-2 mt-2 border-t border-dashed border-[#d0c5af]">
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-[#1a1c1a]">Total Paying Now</span>
                      <span className="text-[10px] text-[#5f5e5e]">Advance + Security Deposit</span>
                    </div>
                    <span className="text-2xl font-bold text-[#735c00]">
                      ₹{((parseFloat(advanceCollected) || 0) + (parseFloat(depositCollected) || 0)).toFixed(2)}
                    </span>
                  </div>
                </section>

                {/* Confirm Booking */}
                <div className="space-y-3 pt-4">
                  <button
                    onClick={() => handleConfirmBooking(false)}
                    className="w-full bg-[#735c00] hover:bg-[#5a4500] text-white h-14 rounded-full font-bold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98]"
                  >
                    <CheckCircle className="w-5 h-5" /> Confirm Booking
                  </button>
                  <button
                    onClick={() => handleConfirmBooking(true)}
                    className="w-full bg-transparent text-[#5f5e5e] border border-[#d0c5af] hover:bg-gray-50 h-12 rounded-full font-bold text-xs"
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
          <div ref={customerFormRef} className="max-w-2xl mx-auto space-y-6 animate-fadeIn pb-24 mt-8 pt-4">
            <div className="flex items-center md:pb-4 md:border-b border-[#efeeeb]">
              <button
                onClick={() => setShowCustomerForm(false)}
                className="p-2 mr-3 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center text-[#735c00]"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-2xl font-semibold text-[#735c00]">New Customer</h1>
            </div>

            <form onSubmit={handleCreateCustomer} className="space-y-6">
              {/* Personal Details */}
              <section className="bg-white rounded-2xl p-6 border border-[#efeeeb] space-y-4 shadow-sm">
                <h2 className="text-lg font-bold text-[#1a1c1a] border-b border-[#f4f3f1] pb-2">Personal Details</h2>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="block text-sm font-semibold text-[#4d4635]">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Enter full name"
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-sm font-semibold text-[#4d4635]">Date of Birth (Optional)</label>
                    <input
                      type="date"
                      value={newCustDob}
                      onChange={(e) => setNewCustDob(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
                    />
                  </div>
                </div>
              </section>

              {/* Contact Information */}
              <section className="bg-white rounded-2xl p-6 border border-[#efeeeb] space-y-4 shadow-sm">
                <h2 className="text-lg font-bold text-[#1a1c1a] border-b border-[#f4f3f1] pb-2">Contact Information</h2>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="block text-sm font-semibold text-[#4d4635]">Email Address</label>
                    <input
                      type="email"
                      required
                      placeholder="customer@example.com"
                      value={newCustEmail}
                      onChange={(e) => setNewCustEmail(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-sm font-semibold text-[#4d4635]">Phone Number</label>
                    <input
                      type="tel"
                      placeholder="+1 (555) 000-0000"
                      value={newCustPhone}
                      onChange={(e) => setNewCustPhone(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-sm font-semibold text-[#4d4635]">Membership Tier</label>
                    <select
                      value={newCustTier}
                      onChange={(e) => setNewCustTier(e.target.value as any)}
                      className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm bg-white"
                    >
                      <option value="Standard">Standard</option>
                      <option value="Premium">Premium</option>
                      <option value="VIP Gold">VIP Gold</option>
                    </select>
                  </div>
                </div>
              </section>

              {/* Identity Verification */}
              <section className="bg-white rounded-2xl p-6 border border-[#efeeeb] space-y-4 shadow-sm">
                <h2 className="text-lg font-bold text-[#1a1c1a]">Identity Verification</h2>
                <p className="text-xs text-[#5f5e5e]">Provide a public URL to a government-issued ID for verification clearance checks.</p>
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-[#4d4635]">Document URL</label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={newCustIdUrl}
                    onChange={(e) => setNewCustIdUrl(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
                  />
                  <span className="text-[10px] text-gray-400 mt-1 block">Supports direct links to JPEG, PNG, or PDF files. Full upload system coming soon.</span>
                </div>
              </section>

              <div className="pt-4 flex gap-4">
                <button
                  type="button"
                  onClick={() => setShowCustomerForm(false)}
                  className="flex-1 py-4 border border-[#5f5e5e] text-[#5f5e5e] rounded-full text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-2 py-4 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-full text-sm font-bold shadow-md transition-all active:scale-95"
                >
                  Register Customer
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 4. Calendar Picker Overlay view (Range selection) */}
        {showCalendarPicker && (
          <div className="fixed inset-0 z-100 bg-[#faf9f6]/80 backdrop-blur-sm overflow-y-auto">
            <div ref={calendarRef} className="max-w-2xl mx-auto bg-white min-h-screen shadow-2xl p-4 md:p-8 space-y-6 animate-slideUp">
              <header className="flex items-center justify-between py-4 border-b border-[#efeeeb]">
                <button
                  onClick={() => setShowCalendarPicker(false)}
                  className="p-2 -ml-2 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center text-[#735c00]"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h1 className="text-xl font-bold text-[#735c00]">Select Dates</h1>
                <div className="w-10" />
              </header>

              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-4">
                  <h2 className="text-2xl font-bold text-[#1a1c1a]">
                    {currentMonthView.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </h2>
                  <div className="flex gap-1 border border-[#efeeeb] rounded-full p-1 bg-[#faf9f6]">
                    <button
                      onClick={() => {
                        const newDate = new Date(currentMonthView);
                        newDate.setMonth(newDate.getMonth() - 1);
                        setCurrentMonthView(newDate);
                      }}
                      disabled={currentMonthView.getFullYear() === new Date().getFullYear() && currentMonthView.getMonth() === new Date().getMonth()}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[#1a1c1a] hover:bg-white hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        const newDate = new Date(currentMonthView);
                        newDate.setMonth(newDate.getMonth() + 1);
                        setCurrentMonthView(newDate);
                      }}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[#1a1c1a] hover:bg-white hover:shadow-sm transition-all"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const today = new Date();
                    setCurrentMonthView(new Date(today.getFullYear(), today.getMonth(), 1));
                    const dateStr = today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                    setStartDate(dateStr);
                    setEndDate(dateStr);
                    setIsSelectingEndDate(true);
                  }}
                  className="px-4 py-2 rounded-full border border-[#d0c5af] text-[#1a1c1a] text-xs font-bold bg-white hover:bg-gray-50"
                >
                  Today
                </button>
              </div>

              {/* Days of Week Header */}
              <div className="grid grid-cols-7 text-center mb-2 text-xs font-bold text-[#5f5e5e]">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
                  <div key={idx}>{day}</div>
                ))}
              </div>

              {/* Dynamic Calendar Grid */}
              <div className="grid grid-cols-7 gap-y-2 mb-8 text-center text-sm font-semibold">
                {/* Blank previous month slots */}
                {Array.from({ length: new Date(currentMonthView.getFullYear(), currentMonthView.getMonth(), 1).getDay() }).map((_, i) => (
                  <div key={`blank-${i}`} className="h-12" />
                ))}

                {/* Days in month */}
                {Array.from({ length: new Date(currentMonthView.getFullYear(), currentMonthView.getMonth() + 1, 0).getDate() }, (_, i) => {
                  const day = i + 1;
                  const cellDate = new Date(currentMonthView.getFullYear(), currentMonthView.getMonth(), day);

                  const today = new Date();
                  today.setHours(0, 0, 0, 0);

                  const isPast = cellDate < today;
                  const isReservedDisabled = isPast;

                  const startD = new Date(startDate);
                  startD.setHours(0, 0, 0, 0);
                  const endD = new Date(endDate);
                  endD.setHours(0, 0, 0, 0);

                  const isSelectedRange = !isNaN(startD.getTime()) && !isNaN(endD.getTime()) && cellDate >= startD && cellDate <= endD;
                  const isStart = !isNaN(startD.getTime()) && cellDate.getTime() === startD.getTime();
                  const isEnd = !isNaN(endD.getTime()) && cellDate.getTime() === endD.getTime();

                  return (
                    <div
                      key={day}
                      className={`h-12 flex items-center justify-center relative cursor-pointer ${isSelectedRange ? 'bg-[#fff8e7]' : ''
                        } ${isStart ? 'rounded-l-full' : ''} ${isEnd ? 'rounded-r-full' : ''}`}
                      onClick={() => {
                        if (!isReservedDisabled) {
                          const dateStr = cellDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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
                      <span className={`w-10 h-10 flex items-center justify-center rounded-full transition-all ${isStart || isEnd ? 'bg-[#735c00] text-white font-bold shadow-md' :
                        isReservedDisabled ? 'text-gray-300 line-through cursor-not-allowed bg-gray-50' :
                          isSelectedRange ? 'text-[#735c00] font-bold' : 'hover:bg-gray-100 text-[#1a1c1a]'
                        }`}>
                        {day}
                      </span>
                      {!isReservedDisabled && !isSelectedRange && (
                        <div className="w-1.5 h-1.5 bg-[#735c00]/30 rounded-full absolute bottom-1.5 opacity-0 hover:opacity-100 transition-opacity" />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Next Month Header (scrolling visual context) */}
              {/* <div className="opacity-40 pointer-events-none mt-10">
            <h2 className="text-xl font-bold text-[#1a1c1a] mb-4">
              {new Date(currentMonthView.getFullYear(), currentMonthView.getMonth() + 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="grid grid-cols-7 gap-y-2 text-center text-sm font-semibold">
              {Array.from({ length: new Date(currentMonthView.getFullYear(), currentMonthView.getMonth() + 1, 1).getDay() }).map((_, i) => (
                <div key={`next-blank-${i}`} className="h-12" />
              ))}
              {Array.from({ length: Math.min(14, new Date(currentMonthView.getFullYear(), currentMonthView.getMonth() + 2, 0).getDate()) }, (_, i) => (
                <div key={`next-day-${i}`} className="h-12 flex items-center justify-center text-gray-400">
                  {i + 1}
                </div>
              ))}
            </div>
          </div> */}

              {/* Bottom Fixed Dates Card */}
              <div className="bg-white border border-[#d0c5af]/50 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <CalendarIcon className="w-4 h-4 text-[#735c00]" />
                    <span className="text-[#5f5e5e]">Start Date: <strong>{startDate}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <CalendarIcon className="w-4 h-4 text-[#735c00]" />
                    <span className="text-[#5f5e5e]">End Date: <strong>{endDate}</strong></span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="bg-[#fff8e7] text-[#735c00] px-3.5 py-1.5 rounded-full text-xs font-bold border border-[#735c00]/20">
                    {(() => {
                      const s = new Date(startDate);
                      const e = new Date(endDate);
                      if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
                        const days = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                        return `${days} Day${days !== 1 ? 's' : ''} Total`;
                      }
                      return 'Select Range';
                    })()}
                  </span>
                  <button
                    onClick={() => setShowCalendarPicker(false)}
                    className="bg-[#735c00] hover:bg-[#5a4500] text-white px-6 h-12 rounded-xl text-xs font-bold transition-all"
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
          <div className="max-w-xl mx-auto flex flex-col items-center text-center pt-8 animate-slideUp pb-24 md:pb-6">
            <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center mb-6 shadow-sm border border-green-100">
              <CheckCircle2 className="w-12 h-12 text-green-600" />
            </div>
            <h2 className="text-3xl font-bold text-[#1a1c1a] tracking-tight mb-2">Booking Confirmed!</h2>
            <p className="text-[#5f5e5e] mb-8">
              Your booking for {selectedCustomer?.name} has been successfully created.
            </p>

            <div className="w-full bg-white rounded-2xl border border-[#d0c5af] p-6 space-y-4 mb-8 text-left shadow-sm">
              <h3 className="text-sm uppercase tracking-widest text-[#5f5e5e] font-bold pb-2 border-b border-[#efeeeb]">
                Transaction Details
              </h3>
              <div className="space-y-3">
                {lastCreatedBookingIds.map((id) => (
                  <div key={id} className="flex justify-between items-center">
                    <span className="text-sm font-semibold text-[#1a1c1a]">Booking ID</span>
                    <span className="text-sm font-mono text-[#735c00] bg-[#fff8e7] px-2 py-0.5 rounded border border-[#735c00]/20">{id}</span>
                  </div>
                ))}
                <div className="flex justify-between items-center pt-2">
                  <span className="text-sm font-semibold text-[#1a1c1a]">Amount Paid Upfront</span>
                  <span className="text-sm font-bold text-green-700">
                    ₹{((parseFloat(advanceCollected) || 0) + (parseFloat(depositCollected) || 0)).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2">
                  <span className="text-sm font-semibold text-[#1a1c1a]">Total Balance Due</span>
                  <span className="text-sm font-bold text-red-600">
                    ₹{Math.max(0, calculateTotal() - (parseFloat(advanceCollected) || 0)).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3 w-full max-w-md mx-auto">
              <a
                href={`https://wa.me/?text=Hi ${selectedCustomer?.name}, your booking is confirmed! ID: ${lastCreatedBookingIds[0]}. Total Balance Due: ₹${Math.max(0, calculateTotal() - (parseFloat(advanceCollected) || 0)).toFixed(2)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-14 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <MessageCircle className="w-5 h-5" /> Send WhatsApp Confirmation
              </a>

              <button
                onClick={() => {
                  setShowSuccessScreen(false);
                  setWizardStep(1);
                  setActiveTab('Upcoming');
                  if (lastCreatedBookingIds.length > 0) {
                    const booking = bookings.find((b: Booking) => b.id === lastCreatedBookingIds[0]);
                    if (booking) setViewingBooking(booking);
                  }
                }}
                className="w-full h-14 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <FileText className="w-5 h-5" /> View Booking Details
              </button>

              <button
                onClick={() => {
                  setShowSuccessScreen(false);
                  setWizardStep(1);
                  setActiveTab('Upcoming');
                }}
                className="w-full h-14 bg-transparent border border-[#d0c5af] text-[#5f5e5e] hover:bg-[#f4f3f1] rounded-xl font-bold transition-colors"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        )}

        {/* Read-Only Modal */}
        {viewingBooking && createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white w-full max-w-lg max-h-[90vh] rounded-3xl shadow-2xl overflow-hidden animate-slideUp flex flex-col">
              <div className="p-6 border-b border-[#efeeeb] flex justify-between items-center bg-[#faf9f6]">
                <div>
                  <h3 className="text-xl font-bold text-[#1a1c1a]">Booking Details</h3>
                  <span className="text-xs font-mono text-[#735c00]">{viewingBooking.id}</span>
                </div>
                <button
                  onClick={() => setViewingBooking(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#e9e8e5] text-gray-400 hover:text-[#1a1c1a] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 overflow-y-auto flex-1 min-h-0">
                {/* Customer Info */}
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 bg-[#faf9f6] p-3 sm:p-4 rounded-2xl border border-[#efeeeb]">
                  {viewingBooking.customerAvatar ? (
                    <img src={viewingBooking.customerAvatar} alt={viewingBooking.customerName} className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover shadow-sm" />
                  ) : (
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#d0c5af] flex items-center justify-center text-white font-bold text-base sm:text-lg">
                      {viewingBooking.customerName.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-[#1a1c1a] truncate">{viewingBooking.customerName}</h4>
                    <p className="text-xs text-[#5f5e5e] truncate">{viewingBooking.customerEmail}</p>
                  </div>
                  <span className={`shrink-0 px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-bold uppercase tracking-wider ${viewingBooking.status === 'Ready for Pickup' ? 'bg-[#fff8e7] text-[#735c00]' :
                    (viewingBooking.status === 'Overdue Payment' || viewingBooking.status === 'Cancelled') ? 'bg-[#ffdad6] text-[#93000a]' : 'bg-[#e8eeff] text-[#1a43e5]'
                    }`}>
                    {viewingBooking.status}
                  </span>
                </div>

                {viewingBooking.status === 'Cancelled' && viewingBooking.cancellationReason && (
                  <div className="bg-[#ffdad6]/50 p-4 rounded-xl border border-[#93000a]/20">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-[#93000a] mb-1 block">Cancellation Reason</label>
                    <p className="font-medium text-[#1a1c1a] text-sm">{viewingBooking.cancellationReason}</p>
                  </div>
                )}

                {/* Asset & Dates */}
                <div className="space-y-4">
                  <div>
                    <label className="text-xs uppercase tracking-widest font-bold text-gray-400 mb-2 block">
                      {viewingBooking.rentedAssets && viewingBooking.rentedAssets.length > 1 ? 'Assets Reserved' : 'Asset Reserved'}
                    </label>
                    {viewingBooking.rentedAssets && viewingBooking.rentedAssets.length > 0 ? (
                      <div className="space-y-1">
                        {viewingBooking.rentedAssets.map((asset, idx) => (
                          <div key={idx} className="flex justify-between items-center text-sm">
                            <span className="font-semibold text-[#1a1c1a]">{asset.name}</span>
                            <span className="text-[#5f5e5e] text-xs">₹{asset.rate}/day</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="font-semibold text-[#1a1c1a]">{viewingBooking.assetName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4 bg-[#fff8e7] p-4 rounded-xl border border-[#735c00]/20">
                    <div>
                      <label className="text-[10px] uppercase tracking-widest font-bold text-[#735c00] mb-1 block">Start Date</label>
                      <div className="flex items-center gap-1.5 font-bold text-[#1a1c1a] text-sm">
                        <CalendarDays className="w-4 h-4 text-[#735c00]" /> {viewingBooking.startDate}
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest font-bold text-[#735c00] mb-1 block">End Date</label>
                      <div className="flex items-center gap-1.5 font-bold text-[#1a1c1a] text-sm">
                        <CalendarDays className="w-4 h-4 text-[#735c00]" /> {viewingBooking.endDate}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Extras */}
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="text-xs uppercase tracking-widest font-bold text-gray-400 mb-1 block">Fulfillment</label>
                    <p className="font-semibold text-[#1a1c1a] flex items-center gap-2">
                      {viewingBooking.deliveryType === 'Delivery' ? <Truck className="w-4 h-4" /> : <Store className="w-4 h-4" />}
                      {viewingBooking.deliveryType}
                    </p>
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-widest font-bold text-gray-400 mb-1 block">Insurance</label>
                    <p className="font-semibold text-[#1a1c1a] flex items-center gap-2">
                      <Shield className="w-4 h-4" /> {viewingBooking.insuranceType}
                    </p>
                  </div>
                </div>

                {/* Financials */}
                <div className="bg-white rounded-xl p-5 border border-[#efeeeb] mt-2 shadow-sm">
                  <h4 className="text-xs uppercase tracking-widest font-bold text-[#735c00] mb-3 border-b border-[#efeeeb] pb-2">Payment Summary</h4>
                  <div className="space-y-2.5 text-sm">
                    {viewingBooking.subtotal !== undefined && (
                      <div className="flex justify-between items-center text-[#5f5e5e]">
                        <span>Rental Subtotal</span>
                        <span>₹{viewingBooking.subtotal.toFixed(2)}</span>
                      </div>
                    )}
                    {viewingBooking.deliveryType === 'Delivery' && (
                      <div className="flex justify-between items-center text-[#5f5e5e]">
                        <span>Delivery Fee</span>
                        <span>₹50.00</span>
                      </div>
                    )}
                    {viewingBooking.insuranceType !== 'None' && (
                      <div className="flex justify-between items-center text-[#5f5e5e]">
                        <span>Insurance ({viewingBooking.insuranceType})</span>
                        <span>₹{(() => {
                          const days = Math.max(1, (parseInt(viewingBooking.endDate.split(' ')[1]) || 15) - (parseInt(viewingBooking.startDate.split(' ')[1]) || 12) + 1);
                          return (viewingBooking.insuranceType === 'Premium' ? 25 * days : 10 * days).toFixed(2);
                        })()}</span>
                      </div>
                    )}
                    {(viewingBooking.discount || 0) > 0 && (
                      <div className="flex justify-between items-center text-[#25D366] font-semibold">
                        <span>Discount Applied</span>
                        <span>-₹{viewingBooking.discount?.toFixed(2)}</span>
                      </div>
                    )}

                    <div className="flex justify-between items-center font-bold text-[#1a1c1a] pt-2 border-t border-dashed border-[#d0c5af]">
                      <span>Total Rent</span>
                      <span className="text-lg text-[#735c00]">₹{viewingBooking.total.toFixed(2)}</span>
                    </div>

                    {/* Upfront & Balance */}
                    {(viewingBooking.advancePaid !== undefined || viewingBooking.securityDeposit !== undefined) && (
                      <div className="pt-2 mt-2 space-y-2 border-t border-[#efeeeb]">
                        {(viewingBooking.advancePaid || 0) > 0 && (
                          <div className="flex justify-between items-center text-[#5f5e5e] text-xs">
                            <span>Advance Paid Upfront</span>
                            <span>-₹{viewingBooking.advancePaid?.toFixed(2)}</span>
                          </div>
                        )}
                        {(viewingBooking.securityDeposit || 0) > 0 && (
                          <div className="flex justify-between items-center text-[#5f5e5e] text-xs">
                            <span>Refundable Security Deposit</span>
                            <span>₹{viewingBooking.securityDeposit?.toFixed(2)}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center font-bold text-[#93000a] pt-2 border-t border-dashed border-[#d0c5af]">
                          <span>Balance Rent Pending</span>
                          <span>₹{Math.max(0, viewingBooking.total - (viewingBooking.advancePaid || 0)).toFixed(2)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 sm:p-4 border-t border-[#efeeeb] bg-[#faf9f6] shrink-0">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                  {/* Cancel — left side on desktop, bottom on mobile */}
                  {['Draft', 'Ready for Pickup', 'Overdue Payment'].includes(viewingBooking.status) && (
                    <button
                      onClick={() => setShowCancelConfirm(true)}
                      className="order-last sm:order-first w-full sm:w-auto px-4 py-2.5 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition-colors text-center"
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
                      className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#735c00] hover:bg-[#5a4500] text-white font-bold text-sm transition-colors disabled:opacity-50"
                    >
                      Complete
                    </button>
                  )}
                  {viewingBooking.status === 'Ready for Pickup' && (
                    <button
                      onClick={(e) => handleIssueItem(e, viewingBooking)}
                      disabled={updateBookingMutation.isPending}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#735c00] hover:bg-[#5a4500] text-white font-bold text-sm transition-colors disabled:opacity-50"
                    >
                      Issue Item
                    </button>
                  )}
                  {(viewingBooking.status === 'Active' || viewingBooking.status === 'Out for Delivery') && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateBookingMutation.mutate({
                          id: viewingBooking.id,
                          updates: { status: 'Completed' }
                        });
                      }}
                      disabled={updateBookingMutation.isPending}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#2e6b34] hover:bg-[#1a4a20] text-white font-bold text-sm transition-colors disabled:opacity-50"
                    >
                      Mark Returned
                    </button>
                  )}
                  <button
                    onClick={() => handleDownloadInvoice(viewingBooking)}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-lg border border-[#735c00] bg-[#fffcf5] text-[#735c00] font-bold text-sm hover:bg-[#fff8e7] transition-colors flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" /> Invoice
                  </button>
                  {/* Close — hidden on mobile, X button in header handles it */}
                  <button
                    onClick={() => setViewingBooking(null)}
                    className="hidden sm:inline-flex px-5 py-2.5 rounded-lg border border-[#d0c5af] text-[#1a1c1a] font-bold text-sm hover:bg-[#efeeeb] transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>

            {/* Cancel Confirmation Dialog */}
            {showCancelConfirm && (
              <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
                <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden p-6">
                  <h3 className="text-xl font-bold text-[#1a1c1a] mb-2">Cancel Booking</h3>
                  <p className="text-sm text-[#5f5e5e] mb-4">Are you sure you want to cancel this booking? This action cannot be undone.</p>
                  <div className="space-y-1 mb-6">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#5f5e5e]">Reason for cancellation <span className="text-red-500">*</span></label>
                    <textarea
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="E.g., Customer changed their mind..."
                      className="w-full h-24 p-3 rounded-xl border border-[#d0c5af] outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 resize-none text-sm"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => setShowCancelConfirm(false)} className="flex-1 py-3 rounded-xl border border-[#d0c5af] font-bold text-[#1a1c1a] hover:bg-[#efeeeb] transition-colors">Go Back</button>
                    <button
                      onClick={handleCancelBooking}
                      disabled={!cancelReason.trim() || updateBookingMutation.isPending}
                      className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-colors disabled:opacity-50"
                    >
                      {updateBookingMutation.isPending ? 'Cancelling...' : 'Confirm'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
      </div>

      {!showWizard && !showCustomerForm && !showCalendarPicker && !showSuccessScreen && (
        <button
          onClick={() => setShowWizard(true)}
          className="fixed right-6 bottom-24 md:right-10 md:bottom-10 w-14 h-14 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-2xl shadow-lg flex items-center justify-center z-40 transition-all hover:scale-105 active:scale-95 duration-100 cursor-pointer animate-bounce"
          title="Create Booking Wizard"
        >
          <Plus className="w-7 h-7" />
        </button>
      )}
    </>
  );
}
