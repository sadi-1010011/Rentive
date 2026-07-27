/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Search, 
  SlidersHorizontal, 
  MoreVertical, 
  Trash2, 
  Edit3, 
  Plus, 
  HeartHandshake, 
  AlertTriangle,
  ArrowLeft,
  Info,
  Image as ImageIcon,
  DollarSign,
  PlusCircle,
  FolderPlus
} from 'lucide-react';
import type { Asset, Category } from '@/types';

interface InventoryProps {
  assets: Asset[];
  categories: Category[];
  onAddAsset: (asset: Omit<Asset, 'id'> & { id?: string }) => void;
  onDeleteAsset: (id: string) => void;
  onEditAsset: (asset: Asset) => void;
  onViewDetails: (id: string) => void;
  initialSubView?: any;
  onManageCategories: () => void;
}

export default function Inventory({ 
  assets, 
  categories, 
  onAddAsset, 
  onDeleteAsset, 
  onEditAsset,
  onViewDetails,
  initialSubView,
  onManageCategories
}: InventoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Items');
  const [showAddForm, setShowAddForm] = useState(initialSubView?.openAddForm || false);
  const [swipedAssetId, setSwipedAssetId] = useState<string | null>(null);

  // Form states for creating new asset
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newSku, setNewSku] = useState('');
  const [newRate, setNewRate] = useState('');
  const [newReplacement, setNewReplacement] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');

  // Handle adding new asset
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newCategory || !newSku || !newRate) return;

    onAddAsset({
      name: newName,
      category: newCategory,
      sku: newSku,
      image: newImageUrl || 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
      rate: Number(newRate),
      replacementValue: Number(newReplacement) || Number(newRate) * 20,
      healthScore: 100,
      status: 'Available',
      utilization: 0
    });

    // Reset Form
    setNewName('');
    setNewCategory('');
    setNewSku('');
    setNewRate('');
    setNewReplacement('');
    setNewImageUrl('');
    setShowAddForm(false);
  };

  // Filter list
  const filteredAssets = assets.filter(asset => {
    const matchesSearch = asset.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          asset.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          asset.id.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (selectedCategory === 'All Items') {
      return matchesSearch;
    }
    
    // Approximate mapping for category matches
    const mapCategory = selectedCategory.toLowerCase();
    const assetCat = asset.category.toLowerCase();
    
    if (mapCategory === 'camera') return assetCat.includes('camera') || assetCat.includes('lens');
    if (mapCategory === 'furniture') return assetCat.includes('furniture') || assetCat.includes('chair');
    if (mapCategory === 'construction') return assetCat.includes('construction') || assetCat.includes('gen');
    if (mapCategory === 'luxury') return assetCat.includes('villa') || assetCat.includes('suite');
    
    return assetCat.includes(mapCategory) && matchesSearch;
  });

  return (
    <div className="space-y-6 pb-24 md:pb-6 animate-fadeIn">
      {/* Conditionally render List vs Add Form */}
      {!showAddForm ? (
        <>
          {/* Header & Title */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-3xl font-semibold text-[#1a1c1a] tracking-tight">Inventory</h2>
              <p className="text-sm text-[#5f5e5e] mt-1">Manage and track your full rental equipment.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button 
                onClick={onManageCategories}
                className="bg-white hover:bg-gray-50 text-[#735c00] border border-[#d0c5af] px-4 py-2 md:px-5 md:py-2.5 rounded-full text-xs md:text-sm font-semibold flex items-center gap-2 shadow-sm transition-all active:scale-95 duration-100 cursor-pointer"
              >
                <FolderPlus className="w-4 h-4 text-[#735c00]" />
                Manage Categories
              </button>
              <button 
                onClick={() => setShowAddForm(true)}
                className="bg-[#735c00] hover:bg-[#5a4500] text-white px-4 py-2 md:px-5 md:py-2.5 rounded-full text-xs md:text-sm font-semibold flex items-center gap-2 shadow-sm transition-all active:scale-95 duration-100 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Asset
              </button>
            </div>
          </div>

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
            <button 
              onClick={() => setSelectedCategory('All Items')}
              className="h-12 px-4 rounded-xl border border-[#d0c5af] bg-white text-[#1a1c1a] flex items-center justify-center gap-1 hover:bg-[#f4f3f1] transition-colors shadow-sm cursor-pointer"
              title="Reset Filters"
            >
              <SlidersHorizontal className="w-5 h-5" />
            </button>
          </div>

          {/* Categories Horizontal Scroll */}
          <div className="overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 md:mx-0 md:px-0">
            <div className="flex gap-2 w-max items-center">
              {['All Items', 'Camera', 'Furniture', 'Construction', 'Luxury'].map(cat => (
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
                onClick={onManageCategories}
                className="h-10 px-4 rounded-full text-xs font-semibold bg-[#efeeeb] text-[#4d4635] hover:bg-[#e3e2e0] flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Edit Categories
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
              filteredAssets.map(asset => (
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
                        onDeleteAsset(asset.id); // For simplicity, we delete and recreate or open editing form
                        setShowAddForm(true);
                      }}
                      className="w-20 bg-[#e3e2e0] text-[#1a1c1a] flex flex-col items-center justify-center gap-1 hover:bg-[#d0c5af] transition-colors"
                    >
                      <Edit3 className="w-5 h-5" />
                      <span className="text-[10px] font-bold uppercase">Edit</span>
                    </button>
                    <button 
                      onClick={() => onDeleteAsset(asset.id)}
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
                      className="w-24 h-24 rounded-lg overflow-hidden bg-[#f4f3f1] flex-shrink-0 cursor-pointer"
                      onClick={() => onViewDetails(asset.id)}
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
                            onClick={() => onViewDetails(asset.id)}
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

                        <div className={`flex items-center gap-1 ${asset.healthScore < 80 ? 'text-red-600' : 'text-[#735c00]'}`}>
                          {asset.healthScore < 80 ? (
                            <AlertTriangle className="w-4 h-4" />
                          ) : (
                            <HeartHandshake className="w-4 h-4" />
                          )}
                          <span className="text-xs font-bold">{asset.healthScore}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* FAB for Quick Add */}
          <button 
            onClick={() => setShowAddForm(true)}
            className="fixed right-6 bottom-24 md:right-10 md:bottom-10 w-14 h-14 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-2xl shadow-lg flex items-center justify-center z-40 transition-all hover:scale-105 active:scale-95 duration-100 cursor-pointer"
          >
            <Plus className="w-7 h-7" />
          </button>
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
                    className="w-full px-4 py-3 rounded-lg border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] focus:border-[#735c00] bg-white text-sm transition-all"
                  >
                    <option value="">Select Category</option>
                    <option value="Cinema Cameras">Cinema Cameras</option>
                    <option value="Lighting Kits">Lighting Kits</option>
                    <option value="Grip & Support">Grip & Support</option>
                    <option value="Audio Gear">Audio Gear</option>
                    <option value="Furniture">Furniture</option>
                    <option value="Construction">Construction</option>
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
                <div className="relative w-full aspect-[21/9] rounded-lg border-2 border-dashed border-[#d0c5af] hover:border-[#735c00] transition-all cursor-pointer flex flex-col items-center justify-center group overflow-hidden bg-[#f4f3f1]">
                  <input 
                    type="text" 
                    placeholder="Enter image URL or use default..."
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    className="absolute inset-x-4 bottom-4 z-10 px-3 py-2 text-xs border border-[#d0c5af] rounded-lg bg-white/90 backdrop-blur-sm outline-none focus:border-[#735c00]"
                  />
                  <div className="flex flex-col items-center text-center p-4">
                    <ImageIcon className="text-[#5f5e5e] w-10 h-10 mb-2 group-hover:text-[#735c00] transition-colors" />
                    <p className="text-sm text-[#5f5e5e] group-hover:text-[#735c00] transition-colors font-medium">Tap to upload high-res image</p>
                    <p className="text-xs text-[#7f7663] mt-1">Supports standard image URLs (PNG, JPG)</p>
                  </div>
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
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#4d4635] text-sm font-semibold">$</span>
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
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#4d4635] text-sm font-semibold">$</span>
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
                className="flex-[2] py-4 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-full text-sm font-bold shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-5 h-5" />
                Add Asset to Inventory
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
