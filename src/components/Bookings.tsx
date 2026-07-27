/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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
  CalendarDays,
  Plus
} from 'lucide-react';
import { Booking, Customer, Asset } from '../types';

interface BookingsProps {
  bookings: Booking[];
  customers: Customer[];
  assets: Asset[];
  onAddBooking: (booking: Booking) => void;
  onAddCustomer: (customer: Customer) => void;
  initialSubView?: any;
}

export default function Bookings({ 
  bookings, 
  customers, 
  assets, 
  onAddBooking, 
  onAddCustomer,
  initialSubView 
}: BookingsProps) {
  // Navigation states
  const [activeTab, setActiveTab] = useState<'Upcoming' | 'Active' | 'Completed'>('Upcoming');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Wizard States
  const [showWizard, setShowWizard] = useState(initialSubView?.openWizard || false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);

  // Sub-forms states
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(initialSubView?.openCustomerForm || false);

  // Wizard selections
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(customers[0]);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(assets[0]);
  const [startDate, setStartDate] = useState('Oct 12, 2024');
  const [endDate, setEndDate] = useState('Oct 15, 2024');
  const [deliveryType, setDeliveryType] = useState<'Delivery' | 'Pickup'>('Delivery');
  const [insuranceType, setInsuranceType] = useState<'Premium' | 'Basic' | 'None'>('Premium');

  // New Customer Form states
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustDob, setNewCustDob] = useState('');
  const [newCustTier, setNewCustTier] = useState<'Standard' | 'Premium' | 'VIP Gold'>('Standard');

  // Filter regular bookings list
  const filteredBookings = bookings.filter(b => {
    const matchesSearch = b.customerName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          b.assetName.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (activeTab === 'Upcoming') {
      return matchesSearch && (b.status === 'Ready for Pickup' || b.status === 'Overdue Payment');
    }
    if (activeTab === 'Active') {
      return matchesSearch && (b.status === 'Out for Delivery' || b.status === 'Active');
    }
    return matchesSearch && b.status === 'Completed';
  });

  // Handle adding customer
  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName || !newCustEmail) return;

    const newCust: Customer = {
      id: `C-${Date.now()}`,
      name: newCustName,
      email: newCustEmail,
      phone: newCustPhone || '+1 (555) 000-0000',
      tier: newCustTier,
      dob: newCustDob,
      avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDZ-QNSbU7zsrjDUfOIDTLY8PKHHR_Ugng3szzCxAmrc_H0Zp-3bUU4YpgNo4XEY3pByPzrR7jGjmyBIJoG0Fvm0JTZrvFsgyc-bhYbCz-3obwRMeX5gUDNPBat18xytZudURSNUg9WYwLCgEMYHiwAXn3Z2qRPoswVv5hzT4k59d0O3vT8URLtyoucfikm0ezq8-ESsB18MXvB6VjESHH9gadfWECpElTL9CO2QL7aYbubQRy1INc9'
    };

    onAddCustomer(newCust);
    setSelectedCustomer(newCust); // Pre-select
    setShowCustomerForm(false);
    
    // Clear forms
    setNewCustName('');
    setNewCustEmail('');
    setNewCustPhone('');
    setNewCustDob('');
  };

  // Handle creating booking
  const handleConfirmBooking = () => {
    if (!selectedCustomer || !selectedAsset) return;

    const newBooking: Booking = {
      id: `B-${Date.now()}`,
      customerName: selectedCustomer.name,
      customerEmail: selectedCustomer.email,
      customerAvatar: selectedCustomer.avatar,
      customerTier: selectedCustomer.tier,
      assetName: selectedAsset.name,
      assetId: selectedAsset.id,
      startDate: startDate,
      endDate: endDate,
      status: 'Ready for Pickup',
      details: 'Self-checkout pending. Completed booking details compiled successfully.',
      total: calculateTotal(),
      deliveryType: deliveryType,
      insuranceType: insuranceType
    };

    onAddBooking(newBooking);
    
    // Reset and exit
    setShowWizard(false);
    setWizardStep(1);
    setActiveTab('Upcoming');
  };

  // Helper pricing
  const calculateTotal = () => {
    const dailyRate = selectedAsset ? selectedAsset.rate : 85;
    const days = 4; // Simulated 4 days from Oct 12 to Oct 15
    const subtotal = dailyRate * days;
    const deliveryFee = deliveryType === 'Delivery' ? 50 : 0;
    const insuranceFee = insuranceType === 'Premium' ? 25 * days : insuranceType === 'Basic' ? 10 * days : 0;
    return subtotal + deliveryFee + insuranceFee;
  };

  const calculateTaxes = () => {
    return Math.round(calculateTotal() * 0.085);
  };

  return (
    <div className="space-y-6 pb-24 md:pb-6 animate-fadeIn">
      {/* 1. Main Bookings Dashboard Grid */}
      {!showWizard && !showCustomerForm && !showCalendarPicker && (
        <>
          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="text-3xl font-semibold text-[#1a1c1a] tracking-tight">Bookings</h1>
              <p className="text-sm text-[#5f5e5e] mt-1">Manage your property and asset reservations.</p>
            </div>
            <div className="w-full md:w-96 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
              <input 
                type="text"
                placeholder="Search bookings, tenants, assets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-12 pl-10 pr-4 rounded-2xl border border-[#d0c5af] bg-white focus:border-[#735c00] focus:ring-2 focus:ring-[#735c00]/20 transition-all text-sm outline-none shadow-sm"
              />
            </div>
          </div>

          {/* Segmented Control */}
          <div className="inline-flex bg-[#efeeeb] rounded-xl p-1 w-full md:w-auto">
            {(['Upcoming', 'Active', 'Completed'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 md:flex-none px-6 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === tab 
                    ? 'bg-white text-[#735c00] shadow-sm'
                    : 'text-[#4d4635] hover:bg-[#e3e2e0]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Bookings Lists */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBookings.length === 0 ? (
              <div className="col-span-full py-16 text-center text-gray-500 bg-white rounded-2xl border border-dashed border-[#d0c5af]">
                <CalendarIcon className="w-12 h-12 mx-auto text-gray-300 mb-2" />
                <p className="text-sm font-semibold">No bookings found in this section.</p>
              </div>
            ) : (
              filteredBookings.map(booking => (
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
                          {booking.customerName.split(' ').map(n=>n[0]).join('')}
                        </div>
                      )}
                      <span className="font-semibold text-sm text-[#1a1c1a]">{booking.customerName}</span>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      booking.status === 'Ready for Pickup' ? 'bg-[#fff8e7] text-[#735c00]' :
                      booking.status === 'Overdue Payment' ? 'bg-[#ffdad6] text-[#93000a]' : 'bg-[#e8eeff] text-[#1a43e5]'
                    }`}>
                      {booking.status}
                    </span>
                  </div>
                  <div className="p-5 flex-grow space-y-3">
                    <h3 className="font-semibold text-[#1a1c1a] text-lg leading-snug">{booking.assetName}</h3>
                    <div className="flex items-center gap-2 text-[#5f5e5e] text-xs font-medium">
                      <CalendarDays className="w-4 h-4 text-[#735c00]" />
                      <span>{booking.startDate} - {booking.endDate}</span>
                    </div>
                    <p className="text-xs text-[#5f5e5e] leading-relaxed line-clamp-2">{booking.details}</p>
                  </div>
                  <div className="p-4 bg-[#f4f3f1] flex justify-between items-center">
                    <span className="text-xs font-bold text-[#1a1c1a]">Est. Total: ${booking.total}</span>
                    <button 
                      onClick={() => {
                        setSelectedCustomer(customers.find(c => b => b.name === booking.customerName) || customers[0]);
                        setSelectedAsset(assets.find(a => a.name === booking.assetName) || assets[0]);
                        setWizardStep(4);
                        setShowWizard(true);
                      }}
                      className="px-4 py-1.5 rounded-lg bg-white hover:bg-[#e9e8e5] text-[#735c00] border border-[#d0c5af] font-semibold text-xs transition-all shadow-sm"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Quick Booking FAB */}
          <button 
            onClick={() => setShowWizard(true)}
            className="fixed right-6 bottom-24 md:right-10 md:bottom-10 w-14 h-14 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-2xl shadow-lg flex items-center justify-center z-40 transition-all hover:scale-105 active:scale-95 duration-100 cursor-pointer animate-bounce"
            title="Create Booking Wizard"
          >
            <Plus className="w-7 h-7" />
          </button>
        </>
      )}

      {/* 2. Create Booking Wizard Container */}
      {showWizard && (
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header */}
          <header className="flex items-center justify-between py-4 border-b border-[#efeeeb]">
            <button 
              onClick={() => {
                if (wizardStep > 1) setWizardStep((wizardStep - 1) as any);
                else setShowWizard(false);
              }}
              className="p-2 -ml-2 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center text-[#735c00]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-xl font-bold text-[#1a1c1a]">New Booking Wizard</h1>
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
              <div className="absolute top-4 left-4 right-4 h-[2px] bg-[#d0c5af] -z-0"></div>
              <div className="absolute top-4 left-4 right-4 h-[2px] bg-[#735c00] -z-0 transition-all duration-300" style={{ width: `${(wizardStep - 1) * 33.3}%` }}></div>
              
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
                
                {customers.map(cust => {
                  const isSelected = selectedCustomer?.id === cust.id;
                  return (
                    <div 
                      key={cust.id}
                      onClick={() => setSelectedCustomer(cust)}
                      className={`rounded-2xl p-4 shadow-sm border flex items-center justify-between cursor-pointer transition-all ${
                        isSelected 
                          ? 'border-[#735c00] bg-[#fff8e7]' 
                          : 'border-[#efeeeb] bg-white hover:border-[#d0c5af]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <img 
                          src={cust.avatar} 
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
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                          cust.tier === 'VIP Gold' ? 'bg-[#ffe088] text-[#554300]' :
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
                    placeholder="Search equipment category catalog..."
                    className="w-full h-12 pl-10 pr-4 bg-white rounded-xl border border-[#d0c5af] outline-none text-sm"
                  />
                </div>
              </div>

              {/* Asset Grid Selection */}
              <div className="grid grid-cols-2 gap-4">
                {assets.map(asset => {
                  const isSelected = selectedAsset?.id === asset.id;
                  return (
                    <div 
                      key={asset.id}
                      onClick={() => {
                        if (asset.status === 'Available') setSelectedAsset(asset);
                      }}
                      className={`bg-white rounded-2xl shadow-sm overflow-hidden relative border transition-all ${
                        asset.status !== 'Available' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        isSelected 
                          ? 'border-2 border-[#735c00] scale-[1.01]' 
                          : 'border-[#efeeeb] hover:border-[#d0c5af]'
                      }`}
                    >
                      {/* Checkbox indicator */}
                      <div className="absolute top-2 right-2 z-10">
                        {isSelected ? (
                          <div className="w-6 h-6 rounded-full bg-[#735c00] text-white flex items-center justify-center font-bold">
                            <Check className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-full border border-gray-300 bg-white/80" />
                        )}
                      </div>

                      <div className="h-32 bg-gray-50 w-full relative">
                        <img 
                          src={asset.image} 
                          alt={asset.name} 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="p-3 space-y-1">
                        <span className="text-[10px] uppercase font-bold text-[#5f5e5e] tracking-wider">{asset.category}</span>
                        <h3 className="font-bold text-sm text-[#1a1c1a] truncate">{asset.name}</h3>
                        <div className="flex justify-between items-center pt-1">
                          <span className="text-xs text-[#5f5e5e] font-semibold">${asset.rate}/day</span>
                          <span className={`text-[10px] font-bold ${asset.status === 'Available' ? 'text-green-700' : 'text-red-700'}`}>
                            {asset.status === 'Available' ? 'Available' : asset.status}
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
                  <p className="text-xs text-gray-500">1 Item Selected</p>
                  <p className="text-lg font-bold text-[#1a1c1a]">${selectedAsset ? selectedAsset.rate : 85} <span className="text-xs text-gray-400 font-normal">/day</span></p>
                </div>
                <button 
                  onClick={() => setWizardStep(3)}
                  disabled={!selectedAsset}
                  className="px-8 h-12 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  Next Step <ArrowRight className="w-4 h-4" />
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
                    <div className={`rounded-2xl p-5 border-2 flex flex-col items-center justify-center gap-2 h-32 transition-all ${
                      deliveryType === 'Delivery' ? 'border-[#735c00] bg-[#fff8e7] shadow-sm' : 'border-[#efeeeb] bg-white'
                    }`}>
                      <Truck className="w-8 h-8 text-[#735c00]" />
                      <span className="font-bold text-sm text-[#1a1c1a]">Delivery</span>
                      <span className="text-xs text-[#5f5e5e]">+$50.00</span>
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
                    <div className={`rounded-2xl p-5 border-2 flex flex-col items-center justify-center gap-2 h-32 transition-all ${
                      deliveryType === 'Pickup' ? 'border-[#735c00] bg-[#fff8e7] shadow-sm' : 'border-[#efeeeb] bg-white'
                    }`}>
                      <Store className="w-8 h-8 text-[#5f5e5e]" />
                      <span className="font-bold text-sm text-[#1a1c1a]">Pickup</span>
                      <span className="text-xs text-[#735c00] font-semibold">Free</span>
                    </div>
                  </label>
                </div>
              </section>

              {/* Insurance */}
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-[#1a1c1a]">Insurance Protection</h2>
                <div className="space-y-3">
                  <label className="cursor-pointer block">
                    <input 
                      type="radio" 
                      name="insurance_type"
                      checked={insuranceType === 'Premium'}
                      onChange={() => setInsuranceType('Premium')}
                      className="sr-only"
                    />
                    <div className={`rounded-2xl p-4 border-2 flex items-start gap-4 transition-all ${
                      insuranceType === 'Premium' ? 'border-[#735c00] bg-[#fff8e7]' : 'border-[#efeeeb] bg-white hover:bg-[#faf9f6]'
                    }`}>
                      <div className="w-5 h-5 rounded-full border-2 border-[#735c00] flex items-center justify-center mt-1">
                        {insuranceType === 'Premium' && <div className="w-2.5 h-2.5 rounded-full bg-[#735c00]" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-sm text-[#1a1c1a]">Premium Coverage</span>
                          <span className="text-xs font-bold text-[#735c00]">+$25/day</span>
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
                    <div className={`rounded-2xl p-4 border-2 flex items-start gap-4 transition-all ${
                      insuranceType === 'Basic' ? 'border-[#735c00] bg-[#fff8e7]' : 'border-[#efeeeb] bg-white hover:bg-[#faf9f6]'
                    }`}>
                      <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex items-center justify-center mt-1">
                        {insuranceType === 'Basic' && <div className="w-2.5 h-2.5 rounded-full bg-[#735c00]" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-sm text-[#1a1c1a]">Basic Coverage</span>
                          <span className="text-xs font-semibold text-[#5f5e5e]">+$10/day</span>
                        </div>
                        <p className="text-xs text-[#5f5e5e] leading-relaxed">Protection against major damage. $500 deductible applies.</p>
                      </div>
                    </div>
                  </label>
                </div>
              </section>

              {/* Bottom Sticky Action Footer */}
              <div className="pt-6 border-t border-[#efeeeb] flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Total Est.</p>
                  <p className="text-xl font-bold text-[#1a1c1a]">${calculateTotal()}</p>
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
                    src={selectedCustomer?.avatar} 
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
                  <span className="text-xs font-bold text-[#1a1c1a]">Total Duration: 4 Days</span>
                </div>
              </section>

              {/* Equipment Card */}
              <section className="bg-white rounded-2xl p-5 border border-[#efeeeb] shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-[#efeeeb] pb-3">
                  <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">Selected Equipment</h3>
                  <button onClick={() => setWizardStep(2)} className="text-[#735c00] hover:underline text-xs font-bold">Edit</button>
                </div>
                <div className="flex gap-4">
                  <img 
                    src={selectedAsset?.image} 
                    alt={selectedAsset?.name} 
                    className="w-16 h-16 rounded-lg object-cover border border-[#e3e2e0]"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex-1 flex flex-col justify-between py-1">
                    <div>
                      <span className="font-bold text-sm text-[#1a1c1a] block">{selectedAsset?.name}</span>
                      <span className="text-xs text-[#5f5e5e] block">{selectedAsset?.sku}</span>
                    </div>
                    <div className="flex justify-between items-end text-xs text-[#5f5e5e] pt-1">
                      <span>1x @ ${selectedAsset?.rate}/day</span>
                      <strong className="text-[#1a1c1a]">${selectedAsset ? selectedAsset.rate * 4 : 340}.00</strong>
                    </div>
                  </div>
                </div>
              </section>

              {/* Payment Summary */}
              <section className="bg-[#f4f3f1] rounded-2xl p-5 border border-[#d0c5af] space-y-3 relative overflow-hidden">
                <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">Payment Summary</h3>
                <div className="flex justify-between items-center text-sm text-[#5f5e5e]">
                  <span>Subtotal (4 days)</span>
                  <span>${selectedAsset ? selectedAsset.rate * 4 : 340}.00</span>
                </div>
                <div className="flex justify-between items-center text-sm text-[#5f5e5e]">
                  <span>Taxes & Fees (8.5%)</span>
                  <span>${calculateTaxes()}.00</span>
                </div>
                {deliveryType === 'Delivery' && (
                  <div className="flex justify-between items-center text-sm text-[#5f5e5e]">
                    <span>Delivery Courier Fee</span>
                    <span>$50.00</span>
                  </div>
                )}
                {insuranceType !== 'None' && (
                  <div className="flex justify-between items-center text-sm text-[#5f5e5e]">
                    <span>Insurance ({insuranceType} Coverage)</span>
                    <span>${insuranceType === 'Premium' ? 100 : 40}.00</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-sm text-[#5f5e5e] border-b border-[#d0c5af] pb-2">
                  <div className="flex items-center gap-1">
                    <span>Refundable Security Deposit</span>
                    <Info className="w-3.5 h-3.5 text-[#5f5e5e] cursor-help" />
                  </div>
                  <span>$500.00</span>
                </div>
                <div className="flex justify-between items-end pt-2">
                  <span className="text-sm font-semibold text-[#1a1c1a]">Total Due Now</span>
                  <span className="text-2xl font-bold text-[#735c00]">${calculateTotal() + calculateTaxes() + 500}</span>
                </div>
              </section>

              {/* Confirm Booking */}
              <div className="space-y-3 pt-4">
                <button 
                  onClick={handleConfirmBooking}
                  className="w-full bg-[#735c00] hover:bg-[#5a4500] text-white h-14 rounded-full font-bold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98]"
                >
                  <CheckCircle className="w-5 h-5" /> Confirm Booking
                </button>
                <button 
                  onClick={() => setShowWizard(false)}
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
        <div className="max-w-2xl mx-auto space-y-6 animate-fadeIn">
          <div className="flex items-center pb-4 border-b border-[#efeeeb]">
            <button 
              onClick={() => setShowCustomerForm(false)}
              className="p-2 mr-3 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center text-[#735c00]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-semibold text-[#735c00]">New Customer Registration</h1>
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
              <p className="text-xs text-[#5f5e5e]">Upload a government-issued ID for verification clearance checks.</p>
              <div className="w-full border-2 border-dashed border-[#d0c5af] hover:border-[#735c00] transition-colors rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer bg-gray-50">
                <Shield className="w-10 h-10 text-[#735c00] mb-2" />
                <span className="text-sm font-bold text-[#1a1c1a]">Tap to Upload ID Document</span>
                <span className="text-[10px] text-gray-400 mt-1">Supports JPEG, PNG, or PDF up to 10MB</span>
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
                className="flex-[2] py-4 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-full text-sm font-bold shadow-md transition-all active:scale-95"
              >
                Register Customer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. Calendar Picker Overlay view (October range selection) */}
      {showCalendarPicker && (
        <div className="max-w-2xl mx-auto space-y-6 animate-fadeIn pb-16">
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
            <h2 className="text-2xl font-bold text-[#1a1c1a]">October 2024</h2>
            <button className="px-4 py-2 rounded-full border border-[#d0c5af] text-[#1a1c1a] text-xs font-bold bg-white hover:bg-gray-50">
              Today
            </button>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 text-center mb-2 text-xs font-bold text-[#5f5e5e]">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
              <div key={idx}>{day}</div>
            ))}
          </div>

          {/* October Calendar Grid */}
          <div className="grid grid-cols-7 gap-y-2 mb-8 text-center text-sm font-semibold">
            {/* Blank previous month slots */}
            <div className="h-12" />
            <div className="h-12" />
            
            {/* October 1-31 */}
            {Array.from({ length: 31 }, (_, i) => {
              const day = i + 1;
              const isReservedDisabled = day === 3 || day === 5 || day === 8 || day === 25 || day === 26;
              const isSelectedRange = day >= 12 && day <= 15;
              const isStart = day === 12;
              const isEnd = day === 15;

              return (
                <div 
                  key={day} 
                  className={`h-12 flex items-center justify-center relative cursor-pointer ${
                    isSelectedRange ? 'bg-[#fff8e7]' : ''
                  } ${isStart ? 'rounded-l-full' : ''} ${isEnd ? 'rounded-r-full' : ''}`}
                  onClick={() => {
                    if (!isReservedDisabled) {
                      // Simulating selecting a predefined template range
                      setStartDate('Oct 12, 2024');
                      setEndDate('Oct 15, 2024');
                    }
                  }}
                >
                  <span className={`w-10 h-10 flex items-center justify-center rounded-full transition-all ${
                    isStart || isEnd ? 'bg-[#735c00] text-white font-bold shadow-md' :
                    isReservedDisabled ? 'text-gray-300 line-through cursor-not-allowed bg-gray-50' : 
                    isSelectedRange ? 'text-[#735c00] font-bold' : 'hover:bg-gray-100 text-[#1a1c1a]'
                  }`}>
                    {day}
                  </span>
                  {!isReservedDisabled && !isSelectedRange && (
                    <div className="w-1.5 h-1.5 bg-[#735c00] rounded-full absolute bottom-1.5" />
                  )}
                </div>
              );
            })}
          </div>

          {/* November Header (scrolling visual context) */}
          <div className="opacity-50">
            <h2 className="text-xl font-bold text-[#1a1c1a] mb-4">November 2024</h2>
            <div className="grid grid-cols-7 gap-y-2 text-center text-sm font-semibold">
              <div className="h-12" /><div className="h-12" /><div className="h-12" /><div className="h-12" /><div className="h-12" />
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-12 flex items-center justify-center text-gray-300">
                  {i + 1}
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Fixed Dates Card */}
          <div className="bg-white border border-[#d0c5af]/50 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <CalendarIcon className="w-4 h-4 text-[#735c00]" />
                <span className="text-[#5f5e5e]">Start Date: <strong>Oct 12, 10:00 AM</strong></span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <CalendarIcon className="w-4 h-4 text-[#735c00]" />
                <span className="text-[#5f5e5e]">End Date: <strong>Oct 15, 12:00 PM</strong></span>
              </div>
            </div>
            
            <div className="flex items-center justify-between gap-4">
              <span className="bg-[#fff8e7] text-[#735c00] px-3.5 py-1.5 rounded-full text-xs font-bold border border-[#735c00]/20">
                4 Days Total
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
      )}
    </div>
  );
}
