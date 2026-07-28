/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  ArrowLeft, 
  Share2, 
  MoreVertical, 
  Wrench, 
  CheckCircle, 
  Clock, 
  Calendar as CalendarIcon, 
  QrCode, 
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  Heart
} from 'lucide-react';
import type { Asset, MaintenanceLog } from '@/types';

// Dummy Maintenance Logs
const INITIAL_LOGS: MaintenanceLog[] = [
  { id: 'ML-001', title: 'Routine Servicing', date: 'Oct 1, 2024', technician: 'Alex T.', status: 'Completed', cost: 1500, description: 'Standard checkup and cleaning.' },
  { id: 'ML-002', title: 'Firmware Update', date: 'Sep 15, 2024', technician: 'System', status: 'Completed', cost: 0, description: 'Updated system firmware to latest stable version.' },
];

interface AssetDetailsProps {
  assetId: string;
  assets: Asset[];
  onBack: () => void;
  onBookNow: (assetId: string) => void;
}

export default function AssetDetails({ assetId, assets, onBack, onBookNow }: AssetDetailsProps) {
  const [activeTab, setActiveTab] = useState<'Overview' | 'Calendar' | 'Maintenance' | 'History'>('Maintenance');
  const [logs, setLogs] = useState<MaintenanceLog[]>(INITIAL_LOGS);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [nextServiceDate, setNextServiceDate] = useState('Oct 28, 2024');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const asset = assets.find(a => a.id === assetId) || assets[0];

  const mockImages = asset ? [
    asset.image, 
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=2940&auto=format&fit=crop', 
    'https://images.unsplash.com/photo-1605901309584-818e25960b8f?q=80&w=2838&auto=format&fit=crop'
  ] : [];

  if (!asset) {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Asset not found.</p>
        <button onClick={onBack} className="mt-4 text-[#735c00] underline">Go Back</button>
      </div>
    );
  }

  const handleScheduleMaintenance = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const serviceTitle = data.get('title') as string;
    const date = data.get('date') as string;
    const tech = data.get('technician') as string;

    const formattedDate = new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    const newLog: MaintenanceLog = {
      id: `L-${Date.now()}`,
      title: serviceTitle,
      date: formattedDate,
      status: 'Pending',
      technician: tech || 'Alex Rivera',
      cost: 0.00,
      description: 'Scheduled maintenance task.'
    };

    setLogs(prev => [newLog, ...prev]);
    setNextServiceDate(formattedDate);
    setShowScheduleModal(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 md:pb-24 pb-20 mb-10 md:mb-0 animate-fadeIn">
      {/* Top Navigation */}
      {/* <header className="flex items-center justify-between -mt-1  md:border-b border-[#efeeeb]">
        <button 
          onClick={onBack} 
          className="p-2 -ml-2 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center text-[#735c00] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-xl font-semibold text-[#1a1c1a]">Asset Details</h1>
        <div className="flex gap-2">
          <button className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-[#efeeeb] text-[#5f5e5e] transition-colors">
            <Share2 className="w-5 h-5" />
          </button>
          <button className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-[#efeeeb] text-[#5f5e5e] transition-colors">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </header> */}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        {/* Left column: Hero Image Section */}
        <div className="space-y-4">
          <section className="relative w-full aspect-square bg-gray-100 rounded-2xl overflow-hidden shadow-sm border border-[#efeeeb] group">
            <div 
              className="flex w-full h-full transition-transform duration-500 ease-in-out" 
              style={{ transform: `translateX(-${currentImageIndex * 100}%)` }}
            >
              {mockImages.map((img, idx) => (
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
              onClick={() => setCurrentImageIndex(prev => Math.min(mockImages.length - 1, prev + 1))}
              className={`absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/80 backdrop-blur flex items-center justify-center shadow-md transition-all duration-300 ${currentImageIndex === mockImages.length - 1 ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover:opacity-100 hover:bg-white text-[#1a1c1a]'}`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Pagination Dots */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
              {mockImages.map((_, idx) => (
                <button 
                  key={idx}
                  onClick={() => setCurrentImageIndex(idx)}
                  className={`transition-all duration-300 rounded-full ${
                    currentImageIndex === idx 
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
                    3 Units Available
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
              <span className="text-2xl font-bold text-[#1a1c1a]">{asset.utilization}%</span>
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
                    className={`px-3 py-3 text-sm font-semibold transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                      activeTab === tab 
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
                    {logs.map(log => (
                      <div key={log.id} className="relative group">
                        {/* Bullet indicator */}
                        <div className="absolute -left-[31px] top-1 bg-[#faf9f6] rounded-full p-1 border-2 border-white text-green-600">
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
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mt-1 ${
                                log.status === 'Completed' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                              }`}>
                                {log.status}
                              </span>
                            </div>
                            <span className="text-[10px] text-[#7f7663] font-bold uppercase font-mono whitespace-nowrap">{log.date}</span>
                          </div>
                          <p className="text-xs text-[#5f5e5e] leading-relaxed">{log.description}</p>
                          <p className="text-xs text-[#4d4635] pt-1">
                            Technician: <strong className="text-[#1a1c1a] font-semibold">{log.technician}</strong> • Cost:{' '}
                            <strong className="text-[#1a1c1a] font-semibold">₹{log.cost.toFixed(2)}</strong>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'Overview' && (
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
            )}

            {activeTab === 'Calendar' && (
              <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] space-y-4 shadow-sm text-center">
                <CalendarIcon className="w-12 h-12 text-[#735c00] mx-auto opacity-70" />
                <h3 className="font-bold text-[#1a1c1a]">Active Booking Cycles</h3>
                <p className="text-xs text-[#5f5e5e]">Currently tracked schedules are integrated with client checkout records. Select dates dynamically during the wizard process.</p>
              </div>
            )}

            {activeTab === 'History' && (
              <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] space-y-4 shadow-sm text-sm">
                <h3 className="font-bold text-[#1a1c1a] border-b border-[#efeeeb] pb-2">Rental Cycle History</h3>
                <ul className="space-y-4">
                  <li className="flex justify-between items-center text-xs">
                    <div>
                      <span className="font-semibold text-[#1a1c1a] block">Checkout #9021 by Marcus Chen</span>
                      <span className="text-[#5f5e5e]">Oct 15, 2024 - Oct 22, 2024</span>
                    </div>
                    <strong className="text-green-700">Completed</strong>
                  </li>
                  <li className="flex justify-between items-center text-xs">
                    <div>
                      <span className="font-semibold text-[#1a1c1a] block">Checkout #8911 by Elena Vance</span>
                      <span className="text-[#5f5e5e]">Aug 12, 2024 - Aug 19, 2024</span>
                    </div>
                    <strong className="text-[#735c00]">Pre-Approved</strong>
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Actions Fixed Footer */}
      <footer className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white/95 backdrop-blur-md p-4 flex gap-4 items-center border-t border-[#efeeeb] z-40 shadow-lg rounded-t-2xl">
        <button 
          onClick={() => onBookNow(asset.id)}
          className="flex-1 bg-[#735c00] hover:bg-[#5a4500] text-white h-14 rounded-full font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 text-sm cursor-pointer"
        >
          <CalendarIcon className="w-4.5 h-4.5" />
          Book Now
        </button>
        <button className="w-14 h-14 border border-[#d0c5af] hover:bg-[#f4f3f1] rounded-full flex items-center justify-center text-[#5f5e5e] active:bg-[#efeeeb] transition-colors shadow-sm">
          <QrCode className="w-6 h-6" />
        </button>
      </footer>

      {/* Interactive Schedule Maintenance Modal */}
      {showScheduleModal && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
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
    </div>
  );
}
