/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Category, Booking, Asset } from '@/types';
import { 
  Search, 
  SlidersHorizontal, 
  MoreVertical, 
  Trash2, 
  Edit3, 
  Plus, 
  Info,
  Image as ImageIcon,
  DollarSign,
  PlusCircle,
  FolderPlus,
  Calendar,
  X,
  Layers,
  ArrowLeft
} from 'lucide-react';

export default function Inventory() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get('/categories');
      return data;
    }
  });

  const { data: bookings = [] } = useQuery<Booking[]>({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await api.get('/bookings');
      return data;
    }
  });

  const { data: assets = [], isLoading: isLoadingAssets } = useQuery<Asset[]>({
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

  const createAssetMutation = useMutation({
    mutationFn: (newAsset: any) => api.post('/assets', newAsset),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      resetForm();
    }
  });

  const updateAssetMutation = useMutation({
    mutationFn: ({ id, ...updated }: any) => api.put(`/assets/${id}`, updated),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      resetForm();
    }
  });

  const deleteAssetMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/assets/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['assets'] })
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'All Items');
  const [showAddForm, setShowAddForm] = useState(searchParams.get('openAddForm') === 'true');
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [swipedAssetId, setSwipedAssetId] = useState<string | null>(null);
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('statusFilter') || 'All');

  const [showAvailabilityCheck, setShowAvailabilityCheck] = useState(searchParams.get('checkAvailability') === 'true');
  const [availabilityFrom, setAvailabilityFrom] = useState('');
  const [availabilityTo, setAvailabilityTo] = useState('');

  const availabilityRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showAvailabilityCheck && availabilityRef.current) {
      setTimeout(() => {
        availabilityRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [showAvailabilityCheck]);

  const conflictingAssetIds = React.useMemo(() => {
    if (!availabilityFrom || !availabilityTo) return new Set();
    const start = new Date(availabilityFrom).getTime();
    const end = new Date(availabilityTo).getTime();
    
    if (start > end) return new Set();

    return new Set(bookings
      .filter((b: any) => b.status !== 'Completed' && b.status !== 'Cancelled')
      .filter((b: any) => {
         const bStart = new Date(b.start_date || b.startDate).getTime();
         const bEnd = new Date(b.end_date || b.endDate).getTime();
         return bStart <= end && bEnd >= start;
      })
      .map((b: any) => b.booking_assets?.map((ba: any) => ba.asset_id) || [b.assetId])
      .flat()
    );
  }, [availabilityFrom, availabilityTo, bookings]);

  // Form states for creating new asset
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState(''); // Store the category UUID here ideally, or map it.
  const [newSku, setNewSku] = useState('');
  const [newRate, setNewRate] = useState('');
  const [newReplacement, setNewReplacement] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');

  const resetForm = () => {
    setNewName('');
    setNewCategory('');
    setNewSku('');
    setNewRate('');
    setNewReplacement('');
    setNewImageUrl('');
    setEditingAssetId(null);
    setShowAddForm(false);
  };

  // Handle adding new asset
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newCategory || !newSku || !newRate) return;

    const payload = {
      name: newName,
      sku: newSku,
      category_id: newCategory,
      daily_rate: Number(newRate),
      replacement_value: Number(newReplacement) || Number(newRate) * 20,
      image_url: newImageUrl || 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
    };

    if (editingAssetId) {
      updateAssetMutation.mutate({ id: editingAssetId, ...payload });
    } else {
      createAssetMutation.mutate(payload);
    }
  };

  const handleDeleteAsset = (id: string) => {
    if (window.confirm('Delete this asset?')) {
      deleteAssetMutation.mutate(id);
    }
  };

  // Filter list
  const filteredAssets = assets.filter((asset: any) => {
    const matchesSearch = asset.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          asset.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          asset.id.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'All' ? true : asset.status === statusFilter;
    const matchesCategory = selectedCategory === 'All Items' ? true : asset.category === selectedCategory;
    const isAvailableByDate = conflictingAssetIds.size === 0 || !conflictingAssetIds.has(asset.id);

    return matchesSearch && matchesStatus && matchesCategory && isAvailableByDate;
  });

  return (
    <>
      <div className="space-y-6 pb-24 md:pb-6 animate-fadeIn">
        {/* Conditionally render List vs Add Form */}
      {!showAddForm ? (
        <>
          {/* Header & Title */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 -mt-6 md:mt-0">
            <div className='hidden md:block'>
              <h2 className="text-3xl font-semibold text-[#1a1c1a] tracking-tight">Inventory</h2>
              <p className="text-sm text-[#5f5e5e] mt-1">Manage and track your full rental equipment.</p>
            </div>
          </div>

          {/* Availability Check Bar */}
          {showAvailabilityCheck && (
            <div ref={availabilityRef} className="bg-white border border-[#efeeeb] rounded-2xl p-5 shadow-sm mb-6 animate-fadeIn relative overflow-hidden mt-4">
              <div className="absolute top-0 right-0 w-32 h-32 bg-linear-to-bl from-[#d4af37]/10 to-transparent rounded-full blur-2xl pointer-events-none transform translate-x-1/3 -translate-y-1/3" />
              
              <button 
                onClick={() => {
                  setShowAvailabilityCheck(false);
                  setAvailabilityFrom('');
                  setAvailabilityTo('');
                }}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors z-10"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-full bg-[#fff8e7] text-[#735c00] flex items-center justify-center shadow-inner">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[#1a1c1a] text-sm">Check Asset Availability</h3>
                  <p className="text-[11px] text-gray-500 font-semibold mt-0.5">Filter out assets that are booked during this period</p>
                </div>
              </div>
              
              <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#efeeeb] hover:border-[#735c00] transition-colors flex gap-4 relative z-10">
                <div className="flex-1 flex flex-col gap-1 relative">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#5f5e5e]">Start Date</label>
                  <div className="flex items-center gap-2 text-[#1a1c1a] font-semibold text-sm">
                    <Calendar className="w-4 h-4 text-[#735c00]" />
                    <span className={availabilityFrom ? "" : "text-gray-400 font-normal"}>{availabilityFrom ? new Date(availabilityFrom).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : "Select Date"}</span>
                  </div>
                  <input 
                    type="date"
                    value={availabilityFrom}
                    onChange={(e) => setAvailabilityFrom(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <div className="w-px bg-[#efeeeb]" />
                <div className="flex-1 flex flex-col gap-1 relative">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#5f5e5e]">End Date</label>
                  <div className="flex items-center gap-2 text-[#1a1c1a] font-semibold text-sm">
                    <Calendar className="w-4 h-4 text-[#735c00]" />
                    <span className={availabilityTo ? "" : "text-gray-400 font-normal"}>{availabilityTo ? new Date(availabilityTo).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : "Select Date"}</span>
                  </div>
                  <input 
                    type="date"
                    value={availabilityTo}
                    min={availabilityFrom}
                    onChange={(e) => setAvailabilityTo(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Search & Filter Controls */}
          <div className="flex gap-3 w-full">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5f5e5e] w-5 h-5" />
              <input 
                type="text"
                placeholder="Search equipment, IDs, SKUs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-12 pl-11 pr-4 rounded-xl border border-[#d0c5af] bg-white focus:border-[#735c00] focus:ring-1 focus:ring-[#735c00] outline-none transition-all text-sm shadow-sm"
              />
            </div>
            <div className="relative">
              <button 
                onClick={() => setShowFilterPopup(!showFilterPopup)}
                className={`h-12 px-4 rounded-xl border border-[#d0c5af] ${showFilterPopup || statusFilter !== 'All' ? 'bg-[#f4f3f1]' : 'bg-white'} text-[#1a1c1a] flex items-center justify-center gap-1 hover:bg-[#f4f3f1] transition-colors shadow-sm cursor-pointer relative`}
                title="Filters"
              >
                <SlidersHorizontal className="w-5 h-5" />
                {statusFilter !== 'All' && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[#735c00] text-white w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold shadow-sm">
                    1
                  </span>
                )}
              </button>
              
              {showFilterPopup && (
                <div className="absolute right-0 top-14 w-48 bg-white border border-[#efeeeb] rounded-xl shadow-xl z-20 p-4 animate-slideUp">
                  <h3 className="text-sm font-bold text-[#1a1c1a] mb-3">Filter by Status</h3>
                  <div className="space-y-3">
                    {['All', 'Available', 'Rented', 'Maintenance'].map(status => (
                      <label key={status} className="flex items-center gap-2 cursor-pointer">
                        <input 
                          type="radio" 
                          name="statusFilter"
                          value={status}
                          checked={statusFilter === status}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="w-4 h-4 text-[#735c00] focus:ring-[#735c00]"
                        />
                        <span className="text-sm text-[#4d4635]">{status}</span>
                      </label>
                    ))}
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#efeeeb] flex justify-end">
                    <button 
                      onClick={() => {
                        setStatusFilter('All');
                        setShowFilterPopup(false);
                      }}
                      className="text-xs text-[#735c00] hover:underline font-semibold"
                    >
                      Clear Filter
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Categories Horizontal Scroll */}
          <div className="overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 md:mx-0 md:px-0">
            <div className="flex gap-2 w-max items-center">
              {['All Items', ...categories.map(c => (c as any).name || c.title)].map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-10 px-5 rounded-full text-xs font-semibold tracking-wide transition-all ${
                    selectedCategory === cat 
                      ? 'bg-[#d4af37] text-[#554300] shadow-sm'
                      : 'bg-white border border-[#d0c5af] text-[#4d4635] hover:bg-[#f4f3f1]'
                  } whitespace-nowrap`}
                >
                  {cat}
                </button>
              ))}
              <button
                onClick={() => navigate('/categories')}
                className="h-10 px-4 rounded-full text-xs font-semibold bg-[#efeeeb] text-[#4d4635] hover:bg-[#e3e2e0] flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Manage Categories
              </button>
            </div>
          </div>

          {/* Inventory List */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAssets.length === 0 ? (
              <div className="col-span-full py-16 text-center text-[#5f5e5e] bg-white rounded-2xl border border-dashed border-[#d0c5af] flex flex-col items-center justify-center">
                <Info className="w-12 h-12 text-[#7f7663]/40 mb-2" />
                <p className="text-sm font-semibold">No equipment found matching those filters.</p>
                <button 
                  onClick={() => { setSearchQuery(''); setSelectedCategory('All Items'); }}
                  className="mt-3 text-[#735c00] text-xs font-bold underline hover:text-[#d4af37]"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              filteredAssets.map(asset => {
                const totalUnits = assets.filter(a => a.name === asset.name).length;
                const availableUnits = assets.filter(a => a.name === asset.name && a.status === 'Available').length;
                
                return (
                <div 
                  key={asset.id}
                  className="relative overflow-hidden rounded-[20px] bg-white shadow-sm border border-[#efeeeb] group"
                >
                  {/* Slide actions behind */}
                  <div className="absolute inset-0 bg-[#f4f3f1] flex justify-end z-0">
                    <button 
                      onClick={() => {
                        setNewName(asset.name);
                        setNewCategory(asset.category);
                        setNewSku(asset.sku);
                        setNewRate(String(asset.rate));
                        setNewReplacement(String(asset.replacementValue));
                        setNewImageUrl(asset.image);
                        setShowAddForm(true);
                      }}
                      className="w-20 bg-[#e3e2e0] text-[#1a1c1a] flex flex-col items-center justify-center gap-1 hover:bg-[#d0c5af] transition-colors"
                    >
                      <Edit3 className="w-5 h-5" />
                      <span className="text-[10px] font-bold uppercase">Edit</span>
                    </button>
                    <button 
                      onClick={() => handleDeleteAsset(asset.id)}
                      className="w-20 bg-[#ffdad6] text-[#93000a] flex flex-col items-center justify-center gap-1 hover:bg-red-200 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                      <span className="text-[10px] font-bold uppercase">Delete</span>
                    </button>
                  </div>

                  {/* Swipe Content */}
                  <div 
                    className={`relative z-10 bg-white p-4 flex gap-4 transition-transform duration-300 ${
                      swipedAssetId === asset.id ? '-translate-x-40' : 'translate-x-0'
                    }`}
                  >
                    <div 
                      className="w-24 h-24 rounded-lg overflow-hidden bg-[#f4f3f1] shrink-0 cursor-pointer"
                      onClick={() => navigate(`/inventory/asset/${asset.id}`)}
                    >
                      <img 
                        src={asset.image} 
                        alt={asset.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-1">
                          <h3 
                            className="font-semibold text-[#1a1c1a] text-lg leading-tight line-clamp-1 hover:text-[#735c00] cursor-pointer"
                            onClick={() => navigate(`/inventory/asset/${asset.id}`)}
                          >
                            {asset.name}
                          </h3>
                          <button 
                            onClick={() => setSwipedAssetId(prev => prev === asset.id ? null : asset.id)}
                            className="text-[#5f5e5e] hover:text-[#1a1c1a]"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-[#5f5e5e] mb-2 font-mono">ID: {asset.sku}</p>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {asset.status === 'Available' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 text-xs font-semibold">
                              <span className="w-2 h-2 rounded-full bg-green-500"></span> Available
                            </span>
                          ) : asset.status === 'Rented' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ffdfa0] text-[#5c4300] text-xs font-semibold">
                              <span className="w-2 h-2 rounded-full bg-[#795900]"></span> Rented
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ffdad6] text-[#93000a] text-xs font-semibold">
                              <span className="w-2 h-2 rounded-full bg-[#ba1a1a]"></span> Maintenance
                            </span>
                          )}
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#f4f3f1] text-[#5f5e5e]">
                            Health: {asset.healthScore}%
                          </span>
                        </div>

                        <div className={`flex items-center gap-1 ${availableUnits === 0 ? 'text-red-600' : 'text-[#735c00]'}`}>
                          <Layers className="w-4 h-4" />
                          <span className="text-xs font-bold">{availableUnits}/{totalUnits}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>

          {/* FAB moved outside the animated container */}
        </>
      ) : (

        
        /* Add New Asset Page */
        <div className="space-y-8 max-w-2xl mx-auto">
          {/* Top Header */}
          <div className="flex items-center border-b border-[#efeeeb] pb-4">
            <button 
              onClick={() => setShowAddForm(false)}
              className="p-2 mr-3 hover:bg-[#efeeeb] transition-colors rounded-full active:scale-95 flex items-center justify-center text-[#735c00]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-semibold text-[#735c00]">Add New Asset</h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Section 1: Basic Information */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <Info className="text-[#735c00] w-5 h-5" />
                <h2 className="text-xs font-bold uppercase tracking-widest text-[#5f5e5e]">Basic Information</h2>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-[#efeeeb] grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="col-span-1 md:col-span-2 space-y-1">
                  <label className="block text-sm font-semibold text-[#4d4635]">Asset Name</label>
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. Sony A7IV"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] focus:border-[#735c00] bg-transparent text-sm transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-[#4d4635]">Category</label>
                  <select 
                    required
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-4 py-3 h-11 rounded-lg border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] focus:border-[#735c00] bg-white text-sm transition-all"
                  >
                    {categories.length === 0 ? (
                      <option value="" disabled>No categories available - Please create one first</option>
                    ) : (
                      <option value="">Select Category</option>
                    )}
                    {categories.map((cat: any) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name || cat.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-[#4d4635]">Serial Number / SKU</label>
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. SN-8293-XP"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] focus:border-[#735c00] bg-transparent text-sm transition-all"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Asset Visuals */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <ImageIcon className="text-[#735c00] w-5 h-5" />
                <h2 className="text-xs font-bold uppercase tracking-widest text-[#5f5e5e]">Asset Visuals</h2>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-[#efeeeb] space-y-4">
                <div className="relative w-full aspect-21/9 rounded-lg border-2 border-dashed border-[#d0c5af] hover:border-[#735c00] transition-all cursor-pointer flex flex-col items-center justify-center group overflow-hidden bg-[#f4f3f1]">
                  <input 
                    type="text" 
                    placeholder="Enter image URL or use default..."
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    className="absolute inset-x-4 bottom-4 z-10 px-3 py-2 text-xs border border-[#d0c5af] rounded-lg bg-white/90 backdrop-blur-sm outline-none focus:border-[#735c00]"
                  />
                  {newImageUrl ? (
                    <div className="absolute inset-0 bg-contain bg-no-repeat bg-center" style={{ backgroundImage: `url(${newImageUrl})` }} />
                  ) : (
                    <div className="flex flex-col items-center text-center p-4">
                      <ImageIcon className="text-[#5f5e5e] w-10 h-10 mb-2 group-hover:text-[#735c00] transition-colors" />
                      <p className="text-sm text-[#5f5e5e] group-hover:text-[#735c00] transition-colors font-medium">Tap to upload high-res image</p>
                      <p className="text-xs text-[#7f7663] mt-1">Supports standard image URLs (PNG, JPG)</p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Section 3: Financials */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="text-[#735c00] w-5 h-5" />
                <h2 className="text-xs font-bold uppercase tracking-widest text-[#5f5e5e]">Financials</h2>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-[#efeeeb] grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-[#4d4635]">Daily Rental Rate</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#4d4635] text-sm font-semibold">₹</span>
                    <input 
                      type="number" 
                      required
                      placeholder="0.00"
                      value={newRate}
                      onChange={(e) => setNewRate(e.target.value)}
                      className="w-full pl-8 pr-4 py-3 rounded-lg border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] focus:border-[#735c00] bg-transparent text-sm transition-all"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-[#4d4635]">Replacement Value</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#4d4635] text-sm font-semibold">₹</span>
                    <input 
                      type="number" 
                      placeholder="0.00"
                      value={newReplacement}
                      onChange={(e) => setNewReplacement(e.target.value)}
                      className="w-full pl-8 pr-4 py-3 rounded-lg border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] focus:border-[#735c00] bg-transparent text-sm transition-all"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Bottom Actions */}
            <div className="flex gap-4 pt-4">
              <button 
                type="button"
                onClick={() => setShowAddForm(false)}
                className="flex-1 py-4 border border-[#5f5e5e] hover:bg-[#efeeeb] text-[#5f5e5e] rounded-full text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button 
                type="submit"
                className="flex-2 py-4 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-full text-sm font-bold shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-5 h-5" />
                Add Asset to Inventory
              </button>
            </div>
          </form>
        </div>
      )}
      </div>

      {!showAddForm && (
        <button 
          onClick={() => setShowAddForm(true)}
          className="fixed right-6 bottom-24 md:right-10 md:bottom-10 w-14 h-14 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-2xl shadow-lg flex items-center justify-center z-40 transition-all hover:scale-105 active:scale-95 duration-100 cursor-pointer"
          title="Add Asset"
        >
          <Plus className="w-7 h-7" />
        </button>
      )}
    </>
  );
}
