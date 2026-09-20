/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { 
  ArrowLeft, 
  Plus, 
  MoreVertical, 
  X, 
  Image as ImageIcon, 
  ArrowRight,
  AudioLines,
  Edit3,
  Trash2
} from 'lucide-react';

export default function Categories() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get('/categories');
      return data || [];
    },
    select: (data) => data.map((c: any) => ({
      id: c.id,
      title: c.name,
      description: '', // Not in DB currently
      image: c.image_url,
      itemCount: c.assets ? c.assets[0]?.count : 0,
    }))
  });

  const createMutation = useMutation({
    mutationFn: (newCategory: any) => api.post('/categories', { name: newCategory.title, image_url: newCategory.image }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      resetForm();
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...updated }: any) => api.put(`/categories/${id}`, { name: updated.title, image_url: updated.image }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      resetForm();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/categories/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['categories'] })
  });

  const [showForm, setShowForm] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [simulatedUpload, setSimulatedUpload] = useState(false);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setImageUrl('');
    setSimulatedUpload(false);
    setShowForm(false);
    setEditingCategoryId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;

    if (editingCategoryId) {
      updateMutation.mutate({
        id: editingCategoryId,
        title,
        image: imageUrl || 'https://lh3.googleusercontent.com/aida-public/AB6AXuAANKEobNPf3-r8YyOUdRX-36QF9ml7QDVY3lWXjkKcVS5awlRWU1LKsNq-N2FG8S7ewSqeH1YpYGz9c8y57FRlPIWBqNrH8kFpMbXPxLAmx1sqk6yfW6EBFBnejYRVYA1UaNW5ulSc8mnJmU9i7RPokA44HEYX9ZklQxI9bPjv6lSbqRnmzFTcFhqWA9hZbEAVVYVt3nDWFpNs193V3J_C4zzIWDtqtn27UjCaDLVzKzaD20szwOd8',
      });
    } else {
      createMutation.mutate({
        title,
        image: imageUrl || 'https://lh3.googleusercontent.com/aida-public/AB6AXuAANKEobNPf3-r8YyOUdRX-36QF9ml7QDVY3lWXjkKcVS5awlRWU1LKsNq-N2FG8S7ewSqeH1YpYGz9c8y57FRlPIWBqNrH8kFpMbXPxLAmx1sqk6yfW6EBFBnejYRVYA1UaNW5ulSc8mnJmU9i7RPokA44HEYX9ZklQxI9bPjv6lSbqRnmzFTcFhqWA9hZbEAVVYVt3nDWFpNs193V3J_C4zzIWDtqtn27UjCaDLVzKzaD20szwOd8',
      });
    }
  };

  const handleEditClick = (cat: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setTitle(cat.title);
    setDescription(cat.description || '');
    setImageUrl(cat.image || '');
    setEditingCategoryId(cat.id);
    setOpenMenuId(null);
    setShowForm(true);
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this category?')) {
      deleteMutation.mutate(id);
    }
    setOpenMenuId(null);
  };

  const handleSimulatedUploadClick = () => {
    setSimulatedUpload(true);
    setImageUrl('https://lh3.googleusercontent.com/aida-public/AB6AXuAANKEobNPf3-r8YyOUdRX-36QF9ml7QDVY3lWXjkKcVS5awlRWU1LKsNq-N2FG8S7ewSqeH1YpYGz9c8y57FRlPIWBqNrH8kFpMbXPxLAmx1sqk6yfW6EBFBnejYRVYA1UaNW5ulSc8mnJmU9i7RPokA44HEYX9ZklQxI9bPjv6lSbqRnmzFTcFhqWA9hZbEAVVYVt3nDWFpNs193V3J_C4zzIWDtqtn27UjCaDLVzKzaD20szwOd8');
  };

  return (
    <div className="space-y-6 pb-24 md:pb-6 animate-fadeIn">
      {!showForm ? (
        <>
          <header className="flex items-center justify-between gap-2 md:py-4 md:border-b border-[#efeeeb]">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => navigate('/inventory')} 
                className="p-2 -ml-2 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center text-[#735c00] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-2xl font-bold text-[#735c00]">Manage Categories</h1>
            </div>
            <button 
              onClick={() => setShowForm(true)}
              className="bg-[#735c00] hover:bg-[#5a4500] text-white px-4 py-2.5 rounded-full text-sm font-semibold flex items-center gap-0.5 shadow-sm transition-all active:scale-95 duration-100 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New
            </button>
          </header>

          <p className="text-sm text-[#5f5e5e]">Organize and classify your luxury rental stock inventory.</p>

          {isLoading ? (
            <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#735c00]"></div></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {categories.map((cat: any) => (
                <div 
                  key={cat.id}
                  onClick={() => navigate(`/inventory?category=${encodeURIComponent(cat.title)}`)}
                  className="bg-white rounded-2xl shadow-sm border border-[#efeeeb] overflow-hidden group hover:shadow-md transition-all duration-300 flex flex-col cursor-pointer relative"
                >
                  <div className="h-48 w-full relative overflow-hidden bg-[#f4f3f1]">
                    {cat.image ? (
                      <img 
                        src={cat.image} 
                        alt={cat.title} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[#7f7663] bg-linear-to-br from-[#efeeeb] to-[#dbdad7]">
                        <AudioLines className="w-12 h-12 stroke-[1.5]" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-linear-to-t from-black/40 to-transparent" />
                    <div className="absolute top-3 right-3 z-10">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(openMenuId === cat.id ? null : cat.id);
                        }}
                        className="bg-white/80 backdrop-blur-sm p-2 rounded-full text-[#1a1c1a] hover:bg-white transition-colors shadow-sm relative"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {openMenuId === cat.id && (
                        <div className="absolute right-0 mt-2 w-40 bg-white border border-[#efeeeb] rounded-xl shadow-xl z-20 py-1 overflow-hidden">
                          <button 
                            onClick={(e) => handleEditClick(cat, e)}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[#1a1c1a] hover:bg-gray-50 flex items-center gap-2 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4 text-[#735c00]" /> Edit
                          </button>
                          <button 
                            onClick={(e) => handleDeleteClick(cat.id, e)}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex justify-between items-start mb-2">
                      <h2 className="text-lg font-bold text-[#735c00]">{cat.title}</h2>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6 max-w-2xl mx-auto animate-fadeIn">
          <div className="flex justify-between items-center pb-4 border-b border-[#efeeeb]">
            <h1 className="text-2xl font-bold text-[#1a1c1a]">{editingCategoryId ? 'Edit Category' : 'New Category'}</h1>
            <button 
              onClick={resetForm}
              className="text-[#5f5e5e] hover:text-[#1a1c1a] p-2 hover:bg-[#efeeeb] rounded-full transition-colors flex items-center justify-center cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-[#efeeeb]">
            <div className="space-y-1">
              <label className="block text-sm font-semibold text-[#4d4635]" htmlFor="cat-title">
                Category Title
              </label>
              <input
                id="cat-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Field Audio"
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] focus:border-[#735c00] outline-none text-sm transition-all bg-transparent"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-[#4d4635]">
                Cover Image
              </label>
              <div 
                className="relative rounded-2xl w-full h-48 md:h-64 border-2 border-dashed border-[#d0c5af] hover:border-[#735c00] flex flex-col items-center justify-center overflow-hidden bg-[#f4f3f1] transition-all group"
              >
                <input 
                  type="text" 
                  placeholder="Enter image URL..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute inset-x-4 bottom-4 z-10 px-3 py-2 text-xs border border-[#d0c5af] rounded-lg bg-white/90 backdrop-blur-sm outline-none focus:border-[#735c00]"
                />
                {!imageUrl ? (
                  <div 
                    onClick={handleSimulatedUploadClick}
                    className="flex flex-col items-center text-center p-4 cursor-pointer w-full h-full justify-center"
                  >
                    <ImageIcon className="text-[#7f7663] w-10 h-10 mb-2 group-hover:scale-110 transition-transform" />
                    <p className="text-sm text-[#4d4635] font-semibold">Click to upload or paste URL below</p>
                  </div>
                ) : (
                  <>
                    <img 
                      src={imageUrl} 
                      alt="Category Preview" 
                      className="absolute inset-0 w-full h-full object-cover brightness-90 cursor-pointer"
                      onClick={handleSimulatedUploadClick}
                    />
                    <div 
                      onClick={handleSimulatedUploadClick}
                      className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-sm font-semibold gap-2 cursor-pointer"
                    >
                      <ImageIcon className="w-5 h-5" /> Edit Image
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#efeeeb] flex flex-col-reverse md:flex-row md:justify-end gap-3">
              <button
                type="button"
                onClick={resetForm}
                className="w-full md:w-auto px-6 py-3 border border-[#5f5e5e] text-[#5f5e5e] rounded-full text-sm font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="w-full md:w-auto px-6 py-3 bg-[#735c00] hover:bg-[#5a4500] text-white rounded-full text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {editingCategoryId ? 'Update Category' : 'Create Category'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
