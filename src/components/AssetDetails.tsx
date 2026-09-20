/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import {
  ArrowLeft,
  Share2,
  MoreVertical,
  Wrench,
  CheckCircle,
  Clock,
  Calendar as CalendarIcon,
  QrCode,
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  Heart
} from 'lucide-react';
import type { MaintenanceLog } from '@/types';
import { INITIAL_LOGS } from '@/data/maintenance';

export default function AssetDetails() {
  const { assetId } = useParams<{ assetId: string }>();
  const navigate = useNavigate();

  const { data: asset, isLoading } = useQuery({
    queryKey: ['asset', assetId],
    queryFn: async () => {
      if (!assetId) return null;
      const { data } = await api.get(`/assets/${assetId}`);
      return {
        id: data.id,
        name: data.name,
        category: data.categories?.name || 'Uncategorized',
        categoryId: data.category_id,
        sku: data.sku,
        image: data.image_url,
        rate: data.daily_rate,
        replacementValue: data.replacement_value,
        healthScore: data.health_score,
        status: data.status,
        utilization: 0,
      };
    },
    enabled: !!assetId
  });

  const queryClient = useQueryClient();

  const { data: bookings = [] } = useQuery({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await api.get('/bookings');
      return data || [];
    },
    select: (data) => data.map((b: any) => ({
      id: b.id,
      customerName: b.customers?.name || 'Unknown',
      assetName: b.booking_assets?.[0]?.assets?.name || 'Multiple Items',
      assetId: b.booking_assets?.[0]?.assets?.id,
      startDate: new Date(b.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      endDate: new Date(b.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      rawStartDate: b.start_date,
      rawEndDate: b.end_date,
      createdAt: b.created_at,
      status: b.status,
    }))
  });

  const { data: maintenanceLogs = [], isLoading: isLoadingLogs } = useQuery({
    queryKey: ['maintenance_logs', assetId],
    queryFn: async () => {
      if (!assetId) return [];
      const { data } = await api.get(`/maintenance?asset_id=${assetId}`);
      return data.map((log: any) => ({
        id: log.id,
        title: log.description || 'Maintenance Task',
        date: new Date(log.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        status: log.status,
        technician: log.technician || 'Unassigned',
        cost: log.cost || 0,
        description: log.description || '',
      }));
    },
    enabled: !!assetId
  });

  const createMaintenanceMutation = useMutation({
    mutationFn: (newLog: any) => api.post('/maintenance', newLog),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['maintenance_logs', assetId] })
  });

  const [activeTab, setActiveTab] = useState<'Overview' | 'Calendar' | 'Maintenance' | 'History'>('Overview');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showAvailabilityModal, setShowAvailabilityModal] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [selectedDates, setSelectedDates] = useState<number[]>([]);
  const [calendarDate, setCalendarDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const assetImages = asset ? [asset.image] : [];

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#735c00]"></div>
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Asset not found.</p>
        <button onClick={() => navigate('/inventory')} className="mt-4 text-[#735c00] underline">Go Back</button>
      </div>
    );
  }

  const assetBookings = bookings.filter((b: any) => b.assetId === assetId && b.status !== 'Cancelled');

  const getDateStatus = (day: number) => {
    const checkDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), day);
    
    const maintenanceLog = maintenanceLogs.find((log: any) => new Date(log.date).toDateString() === checkDate.toDateString());
    if (maintenanceLog) return 'Maintenance';

    for (const b of assetBookings) {
      const start = new Date(b.rawStartDate);
      const end = new Date(b.rawEndDate);
      start.setHours(0,0,0,0);
      end.setHours(0,0,0,0);
      
      if (checkDate >= start && checkDate <= end) {
        if (b.status === 'Active' || b.status === 'Out for Delivery') return 'Rented';
        if (b.status === 'Completed') return 'Cleaning';
        return 'Rented';
      }
    }
    
    const today = new Date();
    today.setHours(0,0,0,0);
    if (checkDate < today) return 'Past';
    return 'Available';
  };

  const handleDateClick = (date: number) => {
    if (getDateStatus(date) !== 'Available') return;

    if (selectedDates.length === 0 || selectedDates.length > 1) {
      setSelectedDates([date]);
    } else {
      const first = selectedDates[0];
      if (date === first) {
        setSelectedDates([]);
      } else {
        const start = Math.min(first, date);
        const end = Math.max(first, date);
        
        let hasUnavailable = false;
        for (let i = start; i <= end; i++) {
          if (getDateStatus(i) !== 'Available') {
            hasUnavailable = true;
            break;
          }
        }
        
        if (hasUnavailable) {
          setSelectedDates([date]);
        } else {
          const newRange = Array.from({ length: end - start + 1 }, (_, i) => start + i);
          setSelectedDates(newRange);
        }
      }
    }
  };

  const handleScheduleMaintenance = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const serviceTitle = data.get('title') as string;
    const date = data.get('date') as string;
    const tech = data.get('technician') as string;

    await createMaintenanceMutation.mutateAsync({
      asset_id: assetId,
      description: serviceTitle,
      date,
      technician: tech,
      status: 'Pending'
    });

    setShowScheduleModal(false);
  };
  
  const upcomingMaintenance = [...maintenanceLogs].filter((l: any) => new Date(l.date) > new Date()).sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const nextServiceDate = upcomingMaintenance.length > 0 ? upcomingMaintenance[0].date : 'No upcoming service';

  // Calculate utilization (simplistic: days booked in current year vs 365)
  const currentYear = new Date().getFullYear();
  const daysInYear = 365;
  const bookedDaysThisYear = assetBookings.reduce((acc: number, b: any) => {
    const start = new Date(b.rawStartDate);
    const end = new Date(b.rawEndDate);
    if (start.getFullYear() === currentYear || end.getFullYear() === currentYear) {
      const duration = (end.getTime() - start.getTime()) / (1000 * 3600 * 24) + 1;
      return acc + duration;
    }
    return acc;
  }, 0);
  const calculatedUtilization = Math.min(100, Math.round((bookedDaysThisYear / daysInYear) * 100));



  return (
    <>
      <div className="max-w-4xl mx-auto space-y-6 md:pb-24 pb-24 mb-10 md:mb-0 animate-fadeIn">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Left column: Hero Image Section */}
          <div className="space-y-4">
            <section className="relative w-full aspect-square bg-gray-100 rounded-2xl overflow-hidden shadow-sm border border-[#efeeeb] group">
              <div
                className="flex w-full h-full transition-transform duration-500 ease-in-out"
                style={{ transform: `translateX(-${currentImageIndex * 100}%)` }}
              >
                {assetImages.map((img, idx) => (
                  <div key={idx} className="w-full h-full shrink-0">
                    <img
                      alt={`${asset.name} - view ${idx + 1}`}
                      className="w-full h-full object-cover"
                      src={img}
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ))}
              </div>

              {/* Navigation Arrows */}
              <button
                onClick={() => setCurrentImageIndex(prev => Math.max(0, prev - 1))}
                className={`absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/80 backdrop-blur flex items-center justify-center shadow-md transition-all duration-300 ${currentImageIndex === 0 ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover:opacity-100 hover:bg-white text-[#1a1c1a]'}`}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => setCurrentImageIndex(prev => Math.min(assetImages.length - 1, prev + 1))}
                className={`absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/80 backdrop-blur flex items-center justify-center shadow-md transition-all duration-300 ${currentImageIndex === assetImages.length - 1 ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover:opacity-100 hover:bg-white text-[#1a1c1a]'}`}
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Pagination Dots */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
                {assetImages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentImageIndex(idx)}
                    className={`transition-all duration-300 rounded-full ${currentImageIndex === idx
                        ? 'w-6 h-2 bg-white shadow-sm'
                        : 'w-2 h-2 bg-white/50 hover:bg-white/80'
                      }`}
                    aria-label={`Go to slide ${idx + 1}`}
                  />
                ))}
              </div>
            </section>

            {/* Product Header */}
            <section className="p-1" data-purpose="product-info">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-2xl font-bold text-[#1a1c1a]">{asset.name}</h2>
                  <p className="text-sm text-[#5f5e5e] mt-1">SKU: <span className="font-bold text-[#1a1c1a]">{asset.sku}</span></p>
                </div>
                <div className="flex">
                  {asset.status === 'Available' ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-100">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-2"></span>
                      Available
                    </span>
                  ) : asset.status === 'Rented' ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#ffdfa0] text-[#5c4300] border border-[#ffe088]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#795900] mr-2"></span>
                      Rented
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-100">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 mr-2"></span>
                      Maintenance
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* Stats Cards */}
            <section className="grid grid-cols-3 gap-3" data-purpose="stats-summary">
              <div className="bg-white p-4 rounded-xl border border-[#efeeeb] shadow-sm flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-[#735c00]">₹{asset.rate}</span>
                <span className="text-[10px] uppercase tracking-wider text-[#7f7663] font-bold mt-1">Daily Rate</span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-[#efeeeb] shadow-sm flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-[#1a1c1a]">{calculatedUtilization}%</span>
                <span className="text-[10px] uppercase tracking-wider text-[#7f7663] font-bold mt-1">Utilization</span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-[#efeeeb] shadow-sm flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-[#1a1c1a]">{asset.healthScore}%</span>
                <span className="text-[10px] uppercase tracking-wider text-[#7f7663] font-bold mt-1">Health Score</span>
              </div>
            </section>
          </div>

          {/* Right column: Interactive Tabs & Details */}
          <div className="space-y-6">
            {/* Navigation Tabs */}
            <nav className="border-b border-[#efeeeb]" data-purpose="section-tabs">
              <ul className="flex justify-between px-1 overflow-x-auto no-scrollbar">
                {(['Overview', 'Calendar', 'Maintenance', 'History'] as const).map(tab => (
                  <li key={tab}>
                    <button
                      onClick={() => setActiveTab(tab)}
                      className={`px-3 py-3 text-sm font-semibold transition-all border-b-2 whitespace-nowrap cursor-pointer ${activeTab === tab
                          ? 'border-[#735c00] text-[#735c00] font-bold'
                          : 'border-transparent text-[#5f5e5e] hover:text-[#1a1c1a]'
                        }`}
                    >
                      {tab}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Tab Contents */}
            <div className="space-y-6">
              {activeTab === 'Maintenance' && (
                <div className="space-y-6">
                  {/* Maintenance Health Status Card */}
                  <section data-purpose="health-summary">
                    <div className="bg-[#e8eeff] rounded-2xl p-5 border border-[#d0ddff] space-y-4">
                      <div className="flex gap-4 items-start">
                        <div className="bg-white p-3 rounded-full flex items-center justify-center text-[#1a43e5] shadow-sm">
                          <Wrench className="w-6 h-6 stroke-[1.5]" />
                        </div>
                        <div>
                          <h3 className="text-[#1a43e5] font-semibold text-lg">Maintenance Health</h3>
                          <p className="text-gray-800 mt-1">
                            Next Service Due: <span className="font-bold text-[#1a43e5]">{nextServiceDate}</span>
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setShowScheduleModal(true)}
                        className="w-full bg-[#1a43e5] hover:bg-[#1231be] text-white font-bold py-3.5 rounded-full shadow-md transition-all active:scale-95 text-sm cursor-pointer"
                      >
                        Schedule Maintenance
                      </button>
                    </div>
                  </section>

                  {/* Maintenance Logs */}
                  <section data-purpose="maintenance-history" className="space-y-4">
                    <h3 className="text-lg font-bold text-[#1a1c1a]">Maintenance Logs</h3>
                    <div className="relative border-l-2 border-[#efeeeb] ml-4 pl-6 space-y-6">
                      {maintenanceLogs.map((log: any) => (
                        <div key={log.id} className="relative group">
                          {/* Bullet indicator */}
                          <div className="absolute -left-7.75 top-1 bg-[#faf9f6] rounded-full p-1 border-2 border-white text-green-600">
                            {log.status === 'Completed' ? (
                              <CheckCircle className="w-5 h-5 text-green-600 bg-white" />
                            ) : (
                              <Clock className="w-5 h-5 text-orange-500 bg-white animate-pulse" />
                            )}
                          </div>

                          {/* Log card */}
                          <div className="bg-white p-4 rounded-xl border border-[#efeeeb] shadow-sm space-y-2 hover:border-[#d0c5af] transition-all">
                            <div className="flex justify-between items-start gap-2">
                              <div>
                                <h4 className="font-semibold text-[#1a1c1a]">{log.title}</h4>
                                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mt-1 ${log.status === 'Completed' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                                  }`}>
                                  {log.status}
                                </span>
                              </div>
                              <span className="text-[10px] text-[#7f7663] font-bold uppercase font-mono whitespace-nowrap">{log.date}</span>
                            </div>
                            <p className="text-xs text-[#5f5e5e] leading-relaxed">{log.description}</p>
                            <p className="text-xs text-[#4d4635] pt-1">
                              Technician: <strong className="text-[#1a1c1a] font-semibold">{log.technician}</strong> • Cost:{' '}
                              <strong className="text-[#1a1c1a] font-semibold">₹{Number(log.cost).toFixed(2)}</strong>
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {activeTab === 'Overview' && (
                <div className="space-y-6">
                  <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] space-y-4 shadow-sm text-sm text-[#4d4635]">
                    <h3 className="font-semibold text-base text-[#1a1c1a] border-b border-[#efeeeb] pb-2">Asset Overview</h3>
                    <p>The {asset.name} represents high-quality standards within the {asset.category} category. It is highly demanded across high-end production environments, retaining a continuous {asset.healthScore}% optimal metric index score.</p>
                    <div className="grid grid-cols-2 gap-4 pt-2">
                      <div className="p-3 bg-[#f4f3f1] rounded-lg">
                        <span className="block text-xs text-[#5f5e5e]">Replacement Value</span>
                        <strong className="text-sm text-[#1a1c1a]">₹{asset.replacementValue} INR</strong>
                      </div>
                      <div className="p-3 bg-[#f4f3f1] rounded-lg">
                        <span className="block text-xs text-[#5f5e5e]">Primary Category</span>
                        <strong className="text-sm text-[#1a1c1a]">{asset.category}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] space-y-4 shadow-sm text-sm text-[#4d4635]">
                    <h3 className="font-semibold text-base text-[#1a1c1a] border-b border-[#efeeeb] pb-2">Current Status</h3>
                    <p className="text-xs text-[#5f5e5e]">Real-time tracking status for this specific unit.</p>

                    <div className="pt-2">
                       {asset.status === 'Available' && (
                         <div className="p-4 bg-[#f8fdf8] rounded-xl border border-[#e2f0e3] flex items-center gap-4">
                           <CheckCircle className="w-8 h-8 text-[#2e6b34]" />
                           <div>
                             <strong className="text-lg text-[#1a4a20] block">Available</strong>
                             <span className="text-[#2e6b34] text-xs">Ready for immediate rental booking.</span>
                           </div>
                         </div>
                       )}
                       {asset.status === 'Rented' && (
                         <div className="p-4 bg-[#fffbf2] rounded-xl border border-[#f3ead3] flex items-center gap-4">
                           <Clock className="w-8 h-8 text-[#7a5910]" />
                           <div>
                             <strong className="text-lg text-[#5c4007] block">Rented</strong>
                             <span className="text-[#7a5910] text-xs">Currently in use by a customer.</span>
                           </div>
                         </div>
                       )}
                       {asset.status === 'Maintenance' && (
                         <div className="p-4 bg-[#fff5f5] rounded-xl border border-[#fbe0e0] flex items-center gap-4">
                           <Wrench className="w-8 h-8 text-[#912f2f]" />
                           <div>
                             <strong className="text-lg text-[#6b1e1e] block">In Maintenance</strong>
                             <span className="text-[#912f2f] text-xs">Unit is undergoing scheduled service or repairs.</span>
                           </div>
                         </div>
                       )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'Calendar' && (
                <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] space-y-6 shadow-sm">
                  <div className="flex justify-between items-center border-b border-[#efeeeb] pb-4">
                    <h3 className="font-bold text-lg text-[#1a1c1a]">
                      {calendarDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                    </h3>
                    <div className="flex gap-2">
                      <button onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1))} className="p-1.5 rounded hover:bg-[#f4f3f1] text-[#5f5e5e] transition-colors cursor-pointer"><ChevronLeft className="w-5 h-5" /></button>
                      <button onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1))} className="p-1.5 rounded hover:bg-[#f4f3f1] text-[#5f5e5e] transition-colors cursor-pointer"><ChevronRight className="w-5 h-5" /></button>
                    </div>
                  </div>
                  
                  {/* Calendar Legend */}
                  <div className="flex flex-wrap gap-4 text-xs font-medium">
                    <div className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-sm bg-white border border-[#efeeeb]"></span> <span className="text-[#5f5e5e]">Available</span></div>
                    <div className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-sm bg-[#fffbf2] border border-[#f3ead3]"></span> <span className="text-[#5f5e5e]">Rented</span></div>
                    <div className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-sm bg-[#f2f7ff] border border-[#d6e3f8]"></span> <span className="text-[#5f5e5e]">Cleaning</span></div>
                    <div className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-sm bg-[#fff5f5] border border-[#fbe0e0]"></span> <span className="text-[#5f5e5e]">Maintenance</span></div>
                  </div>

                  {/* Calendar Grid */}
                  <div>
                    <div className="grid grid-cols-7 gap-1 text-center mb-2">
                      {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                        <div key={day} className="text-xs font-semibold text-[#7f7663] py-1 uppercase">{day}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {/* Empty days for start of month */}
                      {Array.from({ length: new Date(calendarDate.getFullYear(), calendarDate.getMonth(), 1).getDay() }).map((_, i) => (
                        <div key={`empty-${i}`} className="aspect-square"></div>
                      ))}
                      
                      {Array.from({ length: new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 0).getDate() }, (_, i) => i + 1).map(date => {
                        let statusClass = "bg-white hover:border-[#d0c5af] border border-[#efeeeb] text-[#1a1c1a]";
                        let tooltip = "Available";
                        
                        const status = getDateStatus(date);
                        const isUnavailable = status !== 'Available';
                        
                        if (status === 'Rented') {
                           statusClass = "bg-[#fffbf2] border-[#f3ead3] text-[#7a5910] font-bold";
                           tooltip = "Rented";
                        } else if (status === 'Cleaning') {
                           statusClass = "bg-[#f2f7ff] border-[#d6e3f8] text-[#225091] font-bold";
                           tooltip = "Scheduled Cleaning";
                        } else if (status === 'Maintenance') {
                           statusClass = "bg-[#fff5f5] border-[#fbe0e0] text-[#912f2f] font-bold";
                           tooltip = "Maintenance";
                        } else if (status === 'Past') {
                           statusClass = "bg-[#fcfbf9] border-[#efeeeb] text-[#c5c1b7] pointer-events-none";
                           tooltip = "Past Date";
                        }
                        
                        const isSelected = selectedDates.includes(date);
                        if (isSelected) {
                          statusClass = "bg-[#735c00] border-[#735c00] text-white font-bold shadow-md transform scale-[1.02] z-10";
                          tooltip = "Selected for booking";
                        }
                        
                        return (
                          <div 
                            key={date} 
                            onClick={() => handleDateClick(date)}
                            className={`aspect-square rounded-lg flex items-center justify-center text-sm transition-all ${!isUnavailable ? 'cursor-pointer hover:bg-[#f4f3f1]' : ''} ${statusClass}`}
                            title={tooltip}
                          >
                            {date}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  
                  <div className="bg-[#f8fdf8] p-4 rounded-xl border border-[#e2f0e3] text-sm flex items-start gap-3">
                     <CheckCircle className="w-5 h-5 text-[#2e6b34] shrink-0 mt-0.5" />
                     <p className="text-[#2e6b34] leading-relaxed"><strong className="font-semibold">Tip:</strong> You can select multiple consecutive available dates to create a booking cycle directly from this view.</p>
                  </div>

                  {selectedDates.length > 0 && (
                    <div className="pt-4 border-t border-[#efeeeb] animate-slideUp">
                      <div className="flex justify-between items-center bg-[#f4f3f1] p-4 rounded-xl border border-[#d0c5af]">
                        <div>
                          <span className="block text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Selected Duration</span>
                          <strong className="text-[#1a1c1a]">{selectedDates.length} {selectedDates.length === 1 ? 'Day' : 'Days'}</strong>
                        </div>
                        <button 
                          onClick={() => {
                            navigate(`/bookings?openWizard=true&prefillAssetId=${asset.id}`);
                            setSelectedDates([]);
                          }}
                          className="bg-[#1a1c1a] hover:bg-black text-white px-6 py-2.5 rounded-full font-bold text-sm shadow-sm transition-all active:scale-95 cursor-pointer"
                        >
                          Book Selected
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'History' && (
                <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] space-y-4 shadow-sm text-sm">
                  <h3 className="font-bold text-[#1a1c1a] border-b border-[#efeeeb] pb-2">Rental Cycle History</h3>
                  <ul className="space-y-4">
                    {assetBookings.length === 0 ? (
                      <li className="text-gray-500 py-4 text-center">No bookings found for this asset.</li>
                    ) : (
                      assetBookings.sort((a: any, b: any) => new Date(b.rawStartDate).getTime() - new Date(a.rawStartDate).getTime()).map((b: any) => (
                        <li key={b.id} className="flex justify-between items-center text-xs">
                          <div>
                            <span className="font-semibold text-[#1a1c1a] block">Booking {b.id.split('-')[0]} by {b.customerName}</span>
                            <span className="text-[#5f5e5e]">{b.startDate} - {b.endDate}</span>
                          </div>
                          <strong className={b.status === 'Completed' ? 'text-green-700' : (b.status === 'Cancelled' ? 'text-red-700' : 'text-[#735c00]')}>
                            {b.status}
                          </strong>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Actions Fixed Footer */}
      <footer className="fixed bottom-14 md:bottom-0 left-0 right-0 max-w-md mx-auto bg-white/95 backdrop-blur-md p-4 flex gap-4 items-center border-t border-[#efeeeb] z-40 shadow-lg rounded-t-2xl">
        <button
          onClick={() => navigate(`/bookings?openWizard=true&prefillAssetId=${asset.id}`)}
          className="flex-1 bg-[#735c00] hover:bg-[#5a4500] text-white h-14 rounded-full font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 text-sm cursor-pointer"
        >
          <CalendarIcon className="w-4.5 h-4.5" />
          Book Now
        </button>
        <button 
          onClick={() => setShowAvailabilityModal(true)}
          className="flex-1 border border-[#d0c5af] bg-white hover:bg-[#f4f3f1] h-14 rounded-full font-bold flex items-center justify-center gap-2 text-[#1a1c1a] active:bg-[#efeeeb] transition-colors shadow-sm cursor-pointer text-sm"
        >
          <CalendarDays className="w-4.5 h-4.5" />
          Availability
        </button>
      </footer>

      {/* Interactive Schedule Maintenance Modal */}
      {showScheduleModal && createPortal(
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-slideUp">
            <div className="p-6 border-b border-[#efeeeb] bg-[#faf9f6]">
              <h3 className="text-lg font-bold text-[#735c00] flex items-center gap-2">
                <Wrench className="w-5 h-5" /> Schedule Maintenance Task
              </h3>
            </div>
            <form onSubmit={handleScheduleMaintenance} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#4d4635] uppercase">Service / Task Title</label>
                <input
                  name="title"
                  required
                  placeholder="e.g. Laser Alignment, Shutter Tuning"
                  className="w-full px-4 py-3 rounded-lg border border-[#d0c5af] outline-none text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#4d4635] uppercase">Technician</label>
                <input
                  name="technician"
                  placeholder="e.g. Alex Rivera"
                  className="w-full px-4 py-3 rounded-lg border border-[#d0c5af] outline-none text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#4d4635] uppercase">Target Date</label>
                <input
                  name="date"
                  type="date"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-[#d0c5af] outline-none text-sm"
                />
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-4 py-2 border border-[#d0c5af] text-[#5f5e5e] text-xs rounded-lg hover:bg-gray-50 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#735c00] hover:bg-[#5a4500] text-white text-xs rounded-lg font-bold shadow-sm"
                >
                  Confirm Schedule
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Availability Checking Modal */}
      {showAvailabilityModal && createPortal(
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-slideUp">
            <div className="p-6 border-b border-[#efeeeb] bg-[#faf9f6]">
              <h3 className="text-lg font-bold text-[#1a1c1a] flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-[#735c00]" /> Availability Schedule
              </h3>
            </div>
            <div className="p-6 space-y-6">
              <div className="bg-[#f8fdf8] p-4 rounded-xl border border-[#e2f0e3]">
                 <h4 className="font-semibold text-[#1a4a20] flex items-center gap-1.5"><CheckCircle className="w-4 h-4" /> Currently Available</h4>
                 <p className="text-sm text-[#2e6b34] mt-1">There are 12 units available for immediate rental today across all depot locations.</p>
              </div>
              
              <div>
                <h4 className="font-bold text-[#1a1c1a] mb-3 text-sm">Upcoming Return Dates</h4>
                <div className="space-y-0">
                  <div className="flex justify-between items-center text-sm border-b border-[#efeeeb] py-3">
                    <span className="text-[#5f5e5e]">Tomorrow (Before 12:00 PM)</span>
                    <strong className="text-[#1a1c1a] bg-[#f4f3f1] px-2 py-1 rounded-md text-xs">+2 units</strong>
                  </div>
                  <div className="flex justify-between items-center text-sm border-b border-[#efeeeb] py-3">
                    <span className="text-[#5f5e5e]">Oct 28, 2024</span>
                    <strong className="text-[#1a1c1a] bg-[#f4f3f1] px-2 py-1 rounded-md text-xs">+1 unit</strong>
                  </div>
                  <div className="flex justify-between items-center text-sm py-3">
                    <span className="text-[#5f5e5e]">Nov 02, 2024</span>
                    <strong className="text-[#1a1c1a] bg-[#f4f3f1] px-2 py-1 rounded-md text-xs">+2 units</strong>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button 
                  onClick={() => setShowAvailabilityModal(false)}
                  className="w-full px-4 py-3 border border-[#d0c5af] text-[#1a1c1a] bg-[#f4f3f1] rounded-xl hover:bg-[#efeeeb] font-bold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
