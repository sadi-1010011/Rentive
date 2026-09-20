/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { 
  TrendingUp, 
  Plus, 
  QrCode, 
  UserPlus, 
  FileText, 
  Bell, 
  Search, 
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  FileSearch,
  CalendarDays,
  Store,
  Truck,
  Shield,
  X
} from 'lucide-react';
import type { Booking, Asset } from '@/types';

type RevenuePeriod = 'today' | 'week' | 'month' | 'year';


const periodLabels: Record<RevenuePeriod, string> = {
  today: 'Today',
  week: 'Week',
  month: 'Month',
  year: 'Year',
};

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAppStore();
  const queryClient = useQueryClient();

  const { data: assets = [] } = useQuery<Asset[]>({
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

  const { data: bookings = [] } = useQuery<any[]>({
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
      rawStartDate: b.start_date,
      rawEndDate: b.end_date,
      createdAt: b.created_at,
      status: b.status,
      details: b.notes || '',
      total: b.total_amount || 0,
      advancePaid: b.advance_paid || 0,
      deliveryType: 'Pickup', // Default
      insuranceType: 'None',
    }))
  });

  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string, updates: any }) => {
      return api.put(`/bookings/${id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
  
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>('week');
  const [viewingBooking, setViewingBooking] = useState<any | null>(null);
  const [completedAgendaItems, setCompletedAgendaItems] = useState<Set<string>>(new Set());

  // Dynamic Revenue Data Calculation
  const revenueData = React.useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    
    // Current periods
    const weekAgo = today - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()).getTime();
    const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()).getTime();

    // Previous periods
    const yesterday = today - 24 * 60 * 60 * 1000;
    const twoWeeksAgo = weekAgo - 7 * 24 * 60 * 60 * 1000;
    const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, now.getDate()).getTime();
    const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate()).getTime();

    const data = {
      today: { curr: 0, prev: 0 },
      week: { curr: 0, prev: 0 },
      month: { curr: 0, prev: 0 },
      year: { curr: 0, prev: 0 },
    };

    bookings.forEach(b => {
      const createdTime = new Date(b.createdAt).getTime();
      
      let realizedRevenue = 0;
      if (b.status === 'Completed' || b.status === 'Active') {
        realizedRevenue = b.total;
      } else if (b.status !== 'Cancelled') {
        realizedRevenue = b.advancePaid;
      }
      
      if (createdTime >= today) data.today.curr += realizedRevenue;
      else if (createdTime >= yesterday) data.today.prev += realizedRevenue;

      if (createdTime >= weekAgo) data.week.curr += realizedRevenue;
      else if (createdTime >= twoWeeksAgo) data.week.prev += realizedRevenue;

      if (createdTime >= monthAgo) data.month.curr += realizedRevenue;
      else if (createdTime >= twoMonthsAgo) data.month.prev += realizedRevenue;

      if (createdTime >= yearAgo) data.year.curr += realizedRevenue;
      else if (createdTime >= twoYearsAgo) data.year.prev += realizedRevenue;
    });

    const formatINR = (val: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

    const calculateGrowth = (curr: number, prev: number) => {
      if (prev === 0) return { growth: '+100%', positive: true };
      const pct = ((curr - prev) / prev) * 100;
      return { 
        growth: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`, 
        positive: pct >= 0 
      };
    };

    return {
      today: { amount: formatINR(data.today.curr), ...calculateGrowth(data.today.curr, data.today.prev) },
      week: { amount: formatINR(data.week.curr), ...calculateGrowth(data.week.curr, data.week.prev) },
      month: { amount: formatINR(data.month.curr), ...calculateGrowth(data.month.curr, data.month.prev) },
      year: { amount: formatINR(data.year.curr), ...calculateGrowth(data.year.curr, data.year.prev) },
    } as Record<RevenuePeriod, { amount: string; growth: string; positive: boolean }>;
  }, [bookings]);

  // Dynamic Agenda Generation
  const dynamicAgendaItems = React.useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const items: any[] = [];
    
    bookings.forEach(b => {
      const startStr = b.rawStartDate ? new Date(b.rawStartDate).toISOString().split('T')[0] : '';
      const endStr = b.rawEndDate ? new Date(b.rawEndDate).toISOString().split('T')[0] : '';
      
      if (startStr === todayStr) {
        items.push({
          id: `start-${b.id}`,
          bookingId: b.id,
          actionType: 'start',
          deliveryType: b.deliveryType,
          time: '10:00 AM',
          date: todayStr,
          type: b.deliveryType === 'Delivery' ? 'DELIVERY' : 'SELF PICKUP',
          assetName: b.assetName,
          renter: b.customerName,
          status: 'Ready',
          statusColor: 'bg-green-100 text-green-800',
          actionText: 'Complete Handover',
          actionCompletedText: 'Handover Completed',
          isCompleted: completedAgendaItems.has(`start-${b.id}`) || ['Active', 'Out for Delivery', 'Completed', 'Cancelled'].includes(b.status)
        });
      }
      
      if (endStr === todayStr && startStr !== todayStr) {
        items.push({
          id: `end-${b.id}`,
          bookingId: b.id,
          actionType: 'end',
          deliveryType: b.deliveryType,
          time: '04:00 PM',
          date: todayStr,
          type: 'RETURN',
          assetName: b.assetName,
          renter: b.customerName,
          status: 'In Transit',
          statusColor: 'bg-purple-100 text-purple-800',
          actionText: 'Inspect Return',
          actionCompletedText: 'Return Inspected',
          isCompleted: completedAgendaItems.has(`end-${b.id}`) || ['Completed', 'Cancelled'].includes(b.status)
        });
      }
    });
    
    return items;
  }, [bookings, completedAgendaItems]);

  const handleAgendaAction = (itemId: string, bookingId: string, actionType: 'start' | 'end', deliveryType: string) => {
    // If it's starting today, we issue the item (change status to 'Active' or 'Out for Delivery')
    if (actionType === 'start') {
      const nextStatus = deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';
      updateBookingMutation.mutate({ id: bookingId, updates: { status: nextStatus } });
    } else {
      // Return inspected -> Completed
      updateBookingMutation.mutate({ id: bookingId, updates: { status: 'Completed' } });
    }

    setCompletedAgendaItems(prev => {
      const next = new Set(prev);
      if (!next.has(itemId)) next.add(itemId);
      return next;
    });
  };

  const handleViewDetails = (item: any) => {
    const matchedBooking = bookings.find((b: any) => `start-${b.id}` === item.id || `end-${b.id}` === item.id);
    if (matchedBooking) {
      setViewingBooking(matchedBooking);
    }
  };

  const handleQRScanSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const sku = data.get('sku') as string;
    
    // Check if asset exists
    const match = assets.find((a: Asset) => a.sku.toLowerCase() === sku.toLowerCase() || a.id.toLowerCase() === sku.toLowerCase());
    if (match) {
      setScannedResult(`Found Asset: ${match.name} (${match.id})`);
      setTimeout(() => {
        setShowQRScanner(false);
        setScannedResult(null);
        navigate(`/inventory/asset/${match.id}`);
      }, 1500);
    } else {
      setScannedResult('No asset found with that SKU or Serial Number.');
    }
  };

  // Calculate stats for Inventory Health
  const totalAssets = assets.length || 1;
  const rawAvailable = assets.filter((a: Asset) => a.status === 'Available').length;
  const rawRented = assets.filter((a: Asset) => a.status === 'Rented').length;
  const rawMaintenance = assets.filter((a: Asset) => a.status === 'Maintenance').length;
  
  // Real calculations
  const cleaningCount = 0; // Not tracked via status yet
  const availableCount = rawAvailable;
  const rentedCount = rawRented;
  const maintenanceCount = rawMaintenance;

  const availablePct = Math.round((availableCount / totalAssets) * 100) || 0;
  const rentedPct = Math.round((rentedCount / totalAssets) * 100) || 0;
  const maintenancePct = Math.round((maintenanceCount / totalAssets) * 100) || 0;
  const cleaningPct = 0;

  const utilizationTrend = React.useMemo(() => {
    const now = new Date().getTime();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const twoWeeksAgo = weekAgo - 7 * 24 * 60 * 60 * 1000;

    let currWeek = 0;
    let prevWeek = 0;

    bookings.forEach(b => {
       const createdTime = new Date(b.createdAt).getTime();
       if (createdTime >= weekAgo) currWeek++;
       else if (createdTime >= twoWeeksAgo) prevWeek++;
    });

    if (prevWeek === 0) return { growth: '+100%', positive: true };
    const pct = ((currWeek - prevWeek) / prevWeek) * 100;
    return {
       growth: `${pct > 0 ? '+' : ''}${pct.toFixed(0)}%`,
       positive: pct >= 0
    };
  }, [bookings]);

  return (
    <>
      {assets.length === 0 && bookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4 animate-fadeIn">
          <div className="w-24 h-24 bg-[#fff8e7] text-[#735c00] rounded-full flex items-center justify-center mb-6 shadow-sm border border-[#efeeeb]">
            <Store className="w-12 h-12" />
          </div>
          <h2 className="text-2xl font-bold text-[#1a1c1a] mb-2">Welcome to Rentive!</h2>
          <p className="text-[#4d4635] max-w-md mb-8">
            It looks like you haven't added any assets or bookings yet. Let's get started by setting up your inventory.
          </p>
          <div className="flex gap-4">
            <button onClick={() => navigate('/inventory')} className="px-6 py-3 bg-[#111111] text-white rounded-xl font-bold hover:bg-[#222222] transition-colors shadow-md flex items-center gap-2 cursor-pointer">
              <Plus className="w-5 h-5" /> Add First Asset
            </button>
          </div>
        </div>
      ) : (
      <div className="space-y-8 animate-fadeIn pb-24 md:pb-6">
      {/* Header */}
      <div className="justify-between items-end hidden md:flex">
        <div>
          <h1 className="text-3xl font-semibold text-[#1a1c1a] tracking-tight">
            Welcome, {user?.name || 'User'}
          </h1>
          <p className="text-xs md:text-base text-[#4d4635] mt-1">
            Here's what's happening with your assets today.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => navigate('/inventory')}
            className="w-10 h-10 hidden md:flex items-center justify-center rounded-full bg-[#efeeeb] hover:bg-[#e9e8e5] text-[#1a1c1a] transition-all"
            title="Search Inventory"
          >
            <Search className="w-5 h-5" />
          </button>
          <button 
              onClick={() => navigate('/notifications')}
              className="w-9 h-9 items-center hidden md:flex justify-center rounded-full bg-white hover:bg-[#f4f3f1] border border-[#efeeeb] text-[#735c00] transition-all relative cursor-pointer shadow-sm"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-600 rounded-full border border-white" />
            </button>
        </div>
      </div>

      {/* Metrics Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Revenue Card */}
        <div className="bg-linear-to-br from-[#111111] to-[#1a1a1a] border border-[#2a2a2a] text-white rounded-3xl p-6 flex flex-col justify-between min-h-44 shadow-xl relative overflow-hidden group hover:border-[#d4af37]/30 transition-all duration-500">
          {/* Subtle background effects */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-linear-to-bl from-[#d4af37]/10 to-transparent rounded-full blur-3xl pointer-events-none group-hover:from-[#d4af37]/20 transition-all duration-500 transform translate-x-1/3 -translate-y-1/3" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-linear-to-tr from-[#d4af37]/5 to-transparent rounded-full blur-2xl pointer-events-none group-hover:from-[#d4af37]/10 transition-all duration-500 transform -translate-x-1/3 translate-y-1/3" />

          <div className="flex justify-between items-start z-10">
            <div className="relative">
               <div className="flex bg-[#111111]/80 backdrop-blur-md border border-[#2a2a2a] rounded-full p-1 gap-1 shadow-inner">
                {(Object.keys(periodLabels) as RevenuePeriod[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => setRevenuePeriod(key)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold tracking-wider transition-all duration-300 ${
                      revenuePeriod === key
                        ? 'bg-linear-to-r from-[#d4af37] to-[#b3932e] text-[#111111] shadow-md transform scale-105'
                        : 'text-gray-500 hover:text-gray-300 hover:bg-[#2a2a2a]/50'
                    }`}
                  >
                    {periodLabels[key]}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="z-10 mt-6 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400 font-medium tracking-wide">Total Revenue</p>
            </div>

            <div className='flex items-center justify-between gap-3'>
              <p className="text-4xl md:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-linear-to-r from-white to-gray-400 drop-shadow-sm transition-all duration-300">
                {revenueData[revenuePeriod].amount}
              </p>
              <div className={`${revenueData[revenuePeriod].positive ? 'bg-[#004d25]/80 text-[#00e676] border border-[#00e676]/20' : 'bg-[#4d0000]/80 text-[#ff5252] border border-[#ff5252]/20'} px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all duration-300 shadow-sm backdrop-blur-sm`}>
                <TrendingUp className={`w-3.5 h-3.5 ${!revenueData[revenuePeriod].positive && 'rotate-180'}`} />
                {revenueData[revenuePeriod].growth}
              </div>
            </div>
          </div>
        </div>

        {/* Utilization Card */}
        <div className="hidden md:flex relative overflow-hidden bg-linear-to-br from-[#e8eeff] to-[#c2d3ff] text-[#1a1c1a] rounded-3xl p-6 flex-col justify-between h-full shadow-sm border border-[#a8c1ff]/50 hover:shadow-md transition-all duration-500 group cursor-default hover:-translate-y-1">
          {/* Decorative background glow */}
          <div className="absolute -right-8 -top-8 w-40 h-40 bg-white/50 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700 ease-in-out"></div>
          
          <div className="flex justify-between items-start relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-white/80 backdrop-blur-sm flex items-center justify-center text-[#1a43e5] shadow-xs group-hover:scale-110 transition-transform duration-300 border border-white/60">
              <TrendingUp className="w-6 h-6 group-hover:-translate-y-0.5 transition-transform duration-300" />
            </div>
            <div className="bg-white/60 backdrop-blur-md text-[#1a43e5] border border-white/50 px-3 py-1.5 rounded-full text-xs font-bold shadow-xs flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1a43e5] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1a43e5]"></span>
              </span>
              Optimal
            </div>
          </div>
          <div className="mt-6 relative z-10 flex flex-col gap-3">
            <div>
              <p className="text-xs text-[#1a43e5]/80 uppercase tracking-widest font-bold mb-1">Fleet Utilization</p>
              <div className="flex items-baseline gap-2">
                <p className="text-4xl md:text-5xl font-extrabold text-[#1a43e5] tracking-tight">{rentedPct}%</p>
                <span className="text-sm font-semibold text-[#1a43e5]/70 flex items-center">
                  <TrendingUp className={`w-3 h-3 mr-0.5 ${!utilizationTrend.positive && 'rotate-180'}`} /> {utilizationTrend.growth}
                </span>
              </div>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-white/50 h-2.5 rounded-full overflow-hidden border border-white/60">
              <div 
                className="bg-[#1a43e5] h-full rounded-full relative overflow-hidden group-hover:bg-[#1536b8] transition-colors duration-500 shadow-sm"
                style={{ width: `${rentedPct}%` }}
              >
                <div className="absolute inset-0 w-full h-full bg-linear-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button 
            onClick={() => navigate('/bookings?openWizard=true')}
            className="bg-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-sm hover:shadow-md transition-shadow group border border-[#efeeeb] cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-[#fff8e7] flex items-center justify-center text-[#735c00] group-hover:bg-[#735c00] group-hover:text-white transition-colors">
              <Plus className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-[#1a1c1a] text-center">Add Booking</span>
          </button>

          <button 
            onClick={() => setShowQRScanner(true)}
            className="bg-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-sm hover:shadow-md transition-shadow group border border-[#efeeeb] cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-[#fff8e7] flex items-center justify-center text-[#735c00] group-hover:bg-[#735c00] group-hover:text-white transition-colors">
              <QrCode className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-[#1a1c1a] text-center">Scan QR</span>
          </button>

          <button 
            onClick={() => navigate('/bookings?openCustomerForm=true')}
            className="bg-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-sm hover:shadow-md transition-shadow group border border-[#efeeeb] cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-[#fff8e7] flex items-center justify-center text-[#735c00] group-hover:bg-[#735c00] group-hover:text-white transition-colors">
              <UserPlus className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-[#1a1c1a] text-center">Register Client</span>
          </button>

          <button 
            onClick={() => navigate('/inventory?statusFilter=Available&checkAvailability=true')}
            className="bg-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-sm hover:shadow-md transition-shadow group border border-[#efeeeb] cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-[#fff8e7] flex items-center justify-center text-[#735c00] group-hover:bg-[#735c00] group-hover:text-white transition-colors">
              <FileSearch className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-[#1a1c1a] text-center">Check Availability</span>
          </button>
        </div>
      </div>

      {/* Today's Agenda */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs uppercase tracking-widest text-[#4d4635] font-bold">
            Today's Agenda
          </h3>
          <button 
            onClick={() => navigate('/calendar')}
            className="text-xs text-[#735c00] hover:text-[#d4af37] transition-colors font-bold flex items-center gap-1"
          >
            View Calendar <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-[#efeeeb] divide-y divide-[#efeeeb]">
          {dynamicAgendaItems.map((item) => (
            <div key={item.id} className={`p-4 hover:bg-[#fcfbf9] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${item.isCompleted ? 'opacity-60 bg-[#faf9f6]' : ''}`}>
              <div className="flex items-start gap-4 w-full">
                {/* Time and Status Indicator */}
                <div className="flex flex-col items-center min-w-18.75 pt-0.5 shrink-0">
                  <span className="text-sm font-extrabold text-[#1a1c1a]">{item.time.split(' ')[0]}</span>
                  <span className="text-[10px] font-bold text-[#7f7663]">{item.time.split(' ')[1]}</span>
                  <span className={`text-[9px] font-bold uppercase tracking-wider mt-1.5 px-1.5 py-0.5 rounded-sm ${item.isCompleted ? 'bg-gray-100 text-gray-500' : item.statusColor}`}>
                    {item.isCompleted ? 'Done' : item.status}
                  </span>
                </div>
                
                {/* Info and Actions Container */}
                <div className="flex flex-col md:flex-row md:items-center justify-between w-full gap-3 md:gap-4">
                  {/* Info */}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h4 className="text-sm font-bold text-[#1a1c1a]">{item.assetName}</h4>
                      <span className="hidden md:block text-[9px] text-[#735c00] font-bold tracking-widest uppercase px-2 py-0.5 bg-[#fff8e7] rounded-full border border-[#d0c5af]/30 whitespace-nowrap">
                        {item.type}
                      </span>
                    </div>
                    <p className="text-xs text-[#4d4635] font-medium">
                      Renter: <span className="text-[#1a1c1a] font-semibold">{item.renter}</span>
                    </p>
                  </div>
                  
                  {/* Actions */}
                  <div className="flex items-center gap-2 w-full md:w-auto mt-1 md:mt-0">
                    <button 
                      onClick={() => handleViewDetails(item)}
                      className="p-2 border border-[#efeeeb] hover:bg-[#f4f3f1] hover:border-[#d0c5af] text-[#1a1c1a] rounded-lg transition-all group shrink-0"
                      title="View Details"
                    >
                      <ExternalLink className="w-4 h-4 text-[#7f7663] group-hover:text-[#1a1c1a]" />
                    </button>
                    <button 
                      onClick={() => handleAgendaAction(item.id, item.bookingId, item.actionType, item.deliveryType)}
                      className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 shrink-0 ${
                        item.isCompleted 
                          ? 'bg-[#efeeeb] text-[#5f5e5e] hover:bg-[#e3e2e0]'
                          : item.id === 'agenda-3'
                            ? 'bg-[#e65100] hover:bg-[#bf360c] text-white shadow-sm'
                            : 'bg-[#111111] hover:bg-[#222222] text-white shadow-sm'
                      }`}
                    >
                      {item.isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                      {item.isCompleted ? item.actionCompletedText : item.actionText}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          
          {dynamicAgendaItems.length === 0 && (
            <div className="p-8 text-center text-sm text-[#7f7663] italic">
              No items on the agenda for today.
            </div>
          )}
        </div>
      </div>

      {/* Inventory Health */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#efeeeb] relative overflow-hidden flex flex-col h-full">
        <div className="flex-1">
          <h4 className="text-lg font-bold text-[#1a1c1a] mb-1">Inventory Status</h4>
          <p className="text-sm text-[#4d4635] mb-6">
            Real-time status of your assets.
          </p>
          
          <div className="space-y-4 mb-6">
            {/* Available */}
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#4d4635]">Available</span>
                <span className="text-[#1a1c1a]">{availablePct}%</span>
              </div>
              <div className="w-full bg-[#efeeeb] rounded-full h-2 overflow-hidden">
                <div className="bg-[#00e676] h-full rounded-full transition-all duration-500" style={{ width: `${availablePct}%` }}></div>
              </div>
            </div>

            {/* Rented Out */}
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#4d4635]">Rented Out</span>
                <span className="text-[#1a1c1a]">{rentedPct}%</span>
              </div>
              <div className="w-full bg-[#efeeeb] rounded-full h-2 overflow-hidden">
                <div className="bg-[#2979ff] h-full rounded-full transition-all duration-500" style={{ width: `${rentedPct}%` }}></div>
              </div>
            </div>

            {/* In Cleaning */}
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#4d4635]">In Cleaning</span>
                <span className="text-[#1a1c1a]">{cleaningPct}%</span>
              </div>
              <div className="w-full bg-[#efeeeb] rounded-full h-2 overflow-hidden">
                <div className="bg-[#ff9100] h-full rounded-full transition-all duration-500" style={{ width: `${cleaningPct}%` }}></div>
              </div>
            </div>

            {/* Maintenance */}
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <span className="text-[#4d4635]">Maintenance</span>
                <span className="text-[#1a1c1a]">{maintenancePct}%</span>
              </div>
              <div className="w-full bg-[#efeeeb] rounded-full h-2 overflow-hidden">
                <div className="bg-[#ff1744] h-full rounded-full transition-all duration-500" style={{ width: `${maintenancePct}%` }}></div>
              </div>
            </div>
          </div>
        </div>

        <button 
          onClick={() => navigate('/inventory')}
          className="w-full bg-[#111111] hover:bg-[#222222] text-white text-sm py-3.5 rounded-xl transition-colors font-bold min-h-12 mt-auto"
        >
          Manage Inventory
        </button>
      </div>

      {/* Interactive QR Scanner Modal */}
      {showQRScanner && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-slideUp">
            <div className="p-6 border-b border-[#efeeeb] flex justify-between items-center bg-[#faf9f6]">
              <h3 className="text-lg font-bold text-[#735c00] flex items-center gap-2">
                <QrCode className="w-5 h-5" /> QR Code Scanner Simulator
              </h3>
              <button 
                onClick={() => { setShowQRScanner(false); setScannedResult(null); }}
                className="text-gray-400 hover:text-[#1a1c1a] text-2xl font-light"
              >
                &times;
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="border-4 border-dashed border-[#d0c5af] p-8 rounded-xl bg-gray-50 flex flex-col items-center justify-center text-center relative overflow-hidden min-h-40">
                <QrCode className="w-16 h-16 text-[#735c00]/60 mb-2 animate-pulse" />
                <p className="text-xs text-[#7f7663] font-medium">Position asset code inside framework</p>
                <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-[#735c00]" />
                <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-[#735c00]" />
                <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-[#735c00]" />
                <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-[#735c00]" />
              </div>

              <form onSubmit={handleQRScanSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#4d4635] uppercase">
                    Simulate scan by entering Asset SKU / ID:
                  </label>
                  <input
                    name="sku"
                    required
                    placeholder="e.g. CAM-7829 or CAM-A74-001"
                    className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-2 focus:ring-[#735c00]/20 focus:border-[#735c00] outline-none text-sm transition-all"
                  />
                </div>
                {scannedResult && (
                  <div className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                    scannedResult.startsWith('Found') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                  }`}>
                    {scannedResult.startsWith('Found') ? <CheckCircle2 className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                    {scannedResult}
                  </div>
                )}
                <div className="flex gap-2 justify-end pt-2">
                  <button 
                    type="button"
                    onClick={() => { setShowQRScanner(false); setScannedResult(null); }}
                    className="px-4 py-2 border border-[#d0c5af] text-[#5f5e5e] text-xs font-semibold rounded-lg hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="px-4 py-2 bg-[#735c00] hover:bg-[#5a4500] text-white text-xs font-semibold rounded-lg shadow-sm"
                  >
                    Simulate Scan
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}
      {viewingBooking && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-slideUp">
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

            <div className="p-6 space-y-6">
              {/* Customer Info */}
              <div className="flex items-center gap-4 bg-[#faf9f6] p-4 rounded-2xl border border-[#efeeeb]">
                {viewingBooking.customerAvatar ? (
                  <img src={viewingBooking.customerAvatar} alt={viewingBooking.customerName} className="w-12 h-12 rounded-full object-cover shadow-sm" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#d0c5af] flex items-center justify-center text-white font-bold text-lg">
                    {viewingBooking.customerName.charAt(0)}
                  </div>
                )}
                <div>
                  <h4 className="font-bold text-[#1a1c1a]">{viewingBooking.customerName}</h4>
                  <p className="text-xs text-[#5f5e5e]">{viewingBooking.customerEmail}</p>
                </div>
                <div className="ml-auto">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${viewingBooking.status === 'Ready for Pickup' ? 'bg-[#fff8e7] text-[#735c00]' :
                    viewingBooking.status === 'Overdue Payment' ? 'bg-[#ffdad6] text-[#93000a]' : 'bg-[#e8eeff] text-[#1a43e5]'
                    }`}>
                    {viewingBooking.status}
                  </span>
                </div>
              </div>

              {/* Asset & Dates */}
              <div className="space-y-4">
                <div>
                  <label className="text-xs uppercase tracking-widest font-bold text-gray-400 mb-2 block">
                    {viewingBooking.rentedAssets && viewingBooking.rentedAssets.length > 1 ? 'Assets Reserved' : 'Asset Reserved'}
                  </label>
                  {viewingBooking.rentedAssets && viewingBooking.rentedAssets.length > 0 ? (
                    <div className="space-y-1">
                      {viewingBooking.rentedAssets.map((asset: any, idx: number) => (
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
                        return (viewingBooking.insuranceType === 'Premium' ? 25 * days : 0 * days).toFixed(2);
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

            <div className="p-4 border-t border-[#efeeeb] bg-[#faf9f6] flex justify-end gap-3">
              <button
                onClick={() => setViewingBooking(null)}
                className="px-6 py-2.5 rounded-lg border border-[#d0c5af] text-[#1a1c1a] font-bold text-sm hover:bg-[#efeeeb] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      </div>
      )}
    </>
  );
}
