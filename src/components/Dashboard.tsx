/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ArrowLeftRight, 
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
  CheckCircle2
} from 'lucide-react';
import type { Asset, Booking } from '@/types';

interface DashboardProps {
  onNavigate: (tab: string, subView?: any) => void;
  assets: Asset[];
  bookings: Booking[];
  updateBookingStatus: (id: string, status: any) => void;
}

export default function Dashboard({ onNavigate, assets, bookings, updateBookingStatus }: DashboardProps) {
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [scannedResult, setScannedResult] = useState<string | null>(null);

  // Hardcoded agenda actions to keep high accuracy with the screens
  const [agendaItems, setAgendaItems] = useState([
    {
      id: 'agenda-1',
      time: '09:30 AM',
      type: 'SELF PICKUP',
      assetId: 'CAM-7829',
      assetName: 'Sony FX3 Cinema',
      renter: 'Marcus Chen',
      status: 'Ready',
      statusColor: 'bg-green-100 text-green-800',
      actionText: 'Complete Handover',
      actionCompletedText: 'Handover Completed',
      isCompleted: false,
    },
    {
      id: 'agenda-2',
      time: '11:15 AM',
      type: 'DELIVERY',
      assetId: 'CAM-7840',
      assetName: 'Aputure 300d Kit',
      renter: 'Elena Rodriguez',
      status: 'Reserved',
      statusColor: 'bg-blue-100 text-blue-800',
      actionText: 'Prepare Handover',
      actionCompletedText: 'Handover Prepared',
      isCompleted: false,
    },
    {
      id: 'agenda-3',
      time: '04:30 PM',
      type: 'SELF PICKUP',
      assetId: 'FUR-1044',
      assetName: 'Eames Lounge Chair',
      renter: 'David Wilson',
      status: 'In Transit',
      statusColor: 'bg-purple-100 text-purple-800',
      actionText: 'Inspect Return',
      actionCompletedText: 'Return Inspected',
      isCompleted: false,
    }
  ]);

  const handleAgendaAction = (itemId: string) => {
    setAgendaItems(prev => prev.map(item => {
      if (item.id === itemId) {
        return { ...item, isCompleted: !item.isCompleted };
      }
      return item;
    }));
  };

  const handleQRScanSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const sku = data.get('sku') as string;
    
    // Check if asset exists
    const match = assets.find(a => a.sku.toLowerCase() === sku.toLowerCase() || a.id.toLowerCase() === sku.toLowerCase());
    if (match) {
      setScannedResult(`Found Asset: ${match.name} (${match.id})`);
      setTimeout(() => {
        setShowQRScanner(false);
        setScannedResult(null);
        onNavigate('inventory', { viewAssetId: match.id });
      }, 1500);
    } else {
      setScannedResult('No asset found with that SKU or Serial Number.');
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn pb-24 md:pb-6">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-semibold text-[#1a1c1a] tracking-tight">
            Welcome, Sadiq
          </h1>
          <p className="text-base text-[#4d4635] mt-1">
            Here's what's happening with your assets today.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onNavigate('inventory')}
            className="w-10 h-10 hidden md:flex items-center justify-center rounded-full bg-[#efeeeb] hover:bg-[#e9e8e5] text-[#1a1c1a] transition-all"
            title="Search Inventory"
          >
            <Search className="w-5 h-5" />
          </button>
          <button className="w-10 h-10 flex items-center justify-center rounded-full bg-[#efeeeb] hover:bg-[#e9e8e5] text-[#735c00] transition-all relative">
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-600 rounded-full border-2 border-white" />
          </button>
        </div>
      </div>

      {/* Metrics Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Revenue Card */}
        <div className="bg-[#111111] text-white rounded-2xl p-6 flex flex-col justify-between h-40 shadow-sm relative overflow-hidden group">
          <div className="flex justify-between items-start z-10">
            <div className="w-10 h-10 rounded-full bg-[#2a2a2a] flex items-center justify-center text-[#d4af37]">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div className="bg-[#004d25] text-[#00e676] px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              +12.5%
            </div>
          </div>
          <div className="z-10 mt-4">
            <p className="text-xs text-gray-400 uppercase tracking-widest font-semibold mb-1">Revenue</p>
            <p className="text-3xl md:text-4xl font-bold tracking-tight">₹12,450</p>
          </div>
          {/* Subtle gold grid element */}
          <div className="absolute right-0 bottom-0 w-32 h-32 bg-[#735c00] opacity-5 rounded-full blur-3xl pointer-events-none group-hover:opacity-10 transition-opacity duration-300" />
        </div>

        {/* Utilization Card */}
        <div className="bg-[#e8eeff] text-[#1a1c1a] rounded-2xl p-6 flex flex-col justify-between h-40 shadow-sm border border-[#d0ddff]">
          <div className="flex justify-between items-start">
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#1a43e5] shadow-sm">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="bg-[#d0ddff] text-[#1a43e5] px-3 py-1 rounded-full text-xs font-semibold">
              Optimal
            </div>
          </div>
          <div className="mt-4">
            <p className="text-xs text-[#1a43e5] uppercase tracking-widest font-bold mb-1">Utilization</p>
            <p className="text-3xl md:text-4xl font-bold text-[#1a43e5] tracking-tight">88%</p>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h3 className="text-xs uppercase tracking-widest text-[#4d4635] mb-4 font-bold">
          Quick Actions
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button 
            onClick={() => onNavigate('bookings', { openWizard: true })}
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
            onClick={() => onNavigate('bookings', { openCustomerForm: true })}
            className="bg-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-sm hover:shadow-md transition-shadow group border border-[#efeeeb] cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-[#fff8e7] flex items-center justify-center text-[#735c00] group-hover:bg-[#735c00] group-hover:text-white transition-colors">
              <UserPlus className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-[#1a1c1a] text-center">Register Customer</span>
          </button>

          <button 
            onClick={() => onNavigate('analytics')}
            className="bg-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-sm hover:shadow-md transition-shadow group border border-[#efeeeb] cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-[#fff8e7] flex items-center justify-center text-[#735c00] group-hover:bg-[#735c00] group-hover:text-white transition-colors">
              <FileText className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-[#1a1c1a] text-center">Reports</span>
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
            onClick={() => onNavigate('bookings')}
            className="text-xs text-[#735c00] hover:text-[#d4af37] transition-colors font-bold flex items-center gap-1"
          >
            View Calendar <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white rounded-2xl p-2 shadow-sm border border-[#efeeeb] space-y-2">
          {agendaItems.map((item, index) => (
            <React.Fragment key={item.id}>
              {index > 0 && <div className="h-px bg-[#efeeeb] mx-4" />}
              <div className={`p-4 rounded-xl hover:bg-[#f4f3f1] transition-all border border-transparent ${item.isCompleted ? 'opacity-70 bg-[#faf9f6]' : ''}`}>
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs text-[#735c00] font-bold tracking-wide uppercase">
                    {item.time} • {item.type}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${item.isCompleted ? 'bg-gray-100 text-gray-500' : item.statusColor}`}>
                    {item.isCompleted ? 'Completed' : item.status}
                  </span>
                </div>
                <h4 className="text-lg font-semibold text-[#1a1c1a] mb-1 flex items-center gap-2">
                  {item.assetName}
                  <button 
                    onClick={() => onNavigate('inventory', { viewAssetId: item.assetId })}
                    className="text-[#735c00] hover:underline text-xs flex items-center gap-0.5 ml-2 font-normal"
                  >
                    View Asset <ExternalLink className="w-3 h-3" />
                  </button>
                </h4>
                <p className="text-sm text-[#4d4635] mb-4">Renter: {item.renter}</p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleAgendaAction(item.id)}
                    className={`flex-1 py-3 rounded-lg text-sm font-bold transition-all min-h-[48px] ${
                      item.isCompleted 
                        ? 'bg-[#efeeeb] text-[#5f5e5e] hover:bg-[#e3e2e0]'
                        : item.id === 'agenda-3'
                          ? 'bg-[#e65100] hover:bg-[#bf360c] text-white'
                          : 'bg-[#111111] hover:bg-[#222222] text-white'
                    }`}
                  >
                    {item.isCompleted ? item.actionCompletedText : item.actionText}
                  </button>
                  <button 
                    onClick={() => onNavigate('inventory', { viewAssetId: item.assetId })}
                    className="px-4 border border-[#d0c5af] hover:bg-[#f4f3f1] text-[#1a1c1a] text-sm rounded-lg transition-colors font-semibold min-h-[48px]"
                  >
                    Details
                  </button>
                </div>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Inventory Health */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#efeeeb] relative overflow-hidden">
        <h4 className="text-lg font-bold text-[#1a1c1a] mb-1">Inventory Health</h4>
        <p className="text-sm text-[#4d4635] mb-6">
          92% of high-demand assets are currently active.
        </p>
        <div className="w-full bg-[#efeeeb] rounded-full h-3 mb-6 overflow-hidden">
          <div className="bg-[#00e676] h-3 rounded-full transition-all duration-500" style={{ width: '92%' }}></div>
        </div>
        <button 
          onClick={() => onNavigate('inventory')}
          className="w-full bg-[#111111] hover:bg-[#222222] text-white text-sm py-3.5 rounded-xl transition-colors font-bold min-h-[48px]"
        >
          Manage Inventory
        </button>
      </div>

      {/* Interactive QR Scanner Modal */}
      {showQRScanner && (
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
              <div className="border-4 border-dashed border-[#d0c5af] p-8 rounded-xl bg-gray-50 flex flex-col items-center justify-center text-center relative overflow-hidden min-h-[160px]">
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
        </div>
      )}
    </div>
  );
}
