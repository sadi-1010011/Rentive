/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import api from '@/lib/api';
import type { Category } from '@/types';
import type { ApiCategory, CreateCategoryPayload, UpdateCategoryPayload } from '@/types/api';
import { EASE_OUT_EXPO } from '@/lib/motion';
import {
  Plus,
  MoreVertical,
  Image as ImageIcon,
  ArrowRight,
  AudioLines,
  Edit3,
  Trash2,
  FolderTree,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Input,
  ConfirmDialog,
  EmptyState,
  SkeletonCard,
} from '@/components/ui';
import { toast } from '@/hooks/useToast';

export default function Categories() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: categories = [], isLoading } = useQuery<ApiCategory[], Error, Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get<ApiCategory[]>('/categories');
      return data || [];
    },
    select: (data) =>
      data.map((c: ApiCategory) => ({
        id: c.id,
        title: c.name,
        description: '', // Not in DB currently
        image: c.image_url || '',
        itemCount: c.assets ? c.assets[0]?.count || 0 : 0,
      })),
  });

  const createMutation = useMutation({
    mutationFn: (newCategory: CreateCategoryPayload) =>
      api.post('/categories', { name: newCategory.title, image_url: newCategory.image }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...updated }: UpdateCategoryPayload) =>
      api.put(`/categories/${id}`, { name: updated.title, image_url: updated.image }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Category deleted');
      setDeletingCategoryId(null);
    },
  });

  const [showForm, setShowForm] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const resetForm = () => {
    setTitle('');
    setImageUrl('');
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
        image:
          imageUrl ||
          'https://lh3.googleusercontent.com/aida-public/AB6AXuAANKEobNPf3-r8YyOUdRX-36QF9ml7QDVY3lWXjkKcVS5awlRWU1LKsNq-N2FG8S7ewSqeH1YpYGz9c8y57FRlPIWBqNrH8kFpMbXPxLAmx1sqk6yfW6EBFBnejYRVYA1UaNW5ulSc8mnJmU9i7RPokA44HEYX9ZklQxI9bPjv6lSbqRnmzFTcFhqWA9hZbEAVVYVt3nDWFpNs193V3J_C4zzIWDtqtn27UjCaDLVzKzaD20szwOd8',
      });
    } else {
      createMutation.mutate({
        title,
        image:
          imageUrl ||
          'https://lh3.googleusercontent.com/aida-public/AB6AXuAANKEobNPf3-r8YyOUdRX-36QF9ml7QDVY3lWXjkKcVS5awlRWU1LKsNq-N2FG8S7ewSqeH1YpYGz9c8y57FRlPIWBqNrH8kFpMbXPxLAmx1sqk6yfW6EBFBnejYRVYA1UaNW5ulSc8mnJmU9i7RPokA44HEYX9ZklQxI9bPjv6lSbqRnmzFTcFhqWA9hZbEAVVYVt3nDWFpNs193V3J_C4zzIWDtqtn27UjCaDLVzKzaD20szwOd8',
      });
    }
  };

  const handleEditClick = (cat: Category, e: React.MouseEvent) => {
    e.stopPropagation();
    setTitle(cat.title);
    setImageUrl(cat.image || '');
    setEditingCategoryId(cat.id);
    setOpenMenuId(null);
    setShowForm(true);
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingCategoryId(id);
    setOpenMenuId(null);
  };

  const handleSimulatedUploadClick = () => {
    setImageUrl(
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAANKEobNPf3-r8YyOUdRX-36QF9ml7QDVY3lWXjkKcVS5awlRWU1LKsNq-N2FG8S7ewSqeH1YpYGz9c8y57FRlPIWBqNrH8kFpMbXPxLAmx1sqk6yfW6EBFBnejYRVYA1UaNW5ulSc8mnJmU9i7RPokA44HEYX9ZklQxI9bPjv6lSbqRnmzFTcFhqWA9hZbEAVVYVt3nDWFpNs193V3J_C4zzIWDtqtn27UjCaDLVzKzaD20szwOd8',
    );
  };

  return (
    <div className="animate-fadeIn space-y-6">
      {!showForm ? (
        <>
          <PageHeader
            title="Manage Categories"
            subtitle="Organize and classify your rental stock inventory."
            backTo="/inventory"
            actions={
              <Button
                variant="primary"
                size="md"
                onClick={() => setShowForm(true)}
                icon={<Plus className="h-4 w-4" />}
              >
                New Category
              </Button>
            }
          />

          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : categories.length === 0 ? (
            <EmptyState
              icon={FolderTree}
              title="No categories yet"
              description="Create categories to organize your rental inventory."
              actionLabel="Create Category"
              onAction={() => setShowForm(true)}
              className="bg-surface border-edge-strong rounded-2xl border border-dashed"
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat: Category, index: number) => (
                <motion.div
                  key={cat.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: Math.min(index * 0.04, 0.2),
                    ease: EASE_OUT_EXPO,
                  }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => navigate(`/inventory?category=${encodeURIComponent(cat.title)}`)}
                  className="bg-surface border-edge group hover:border-edge-strong relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border shadow-sm transition-all duration-300 hover:shadow-md"
                >
                  <div className="bg-surface-muted relative h-48 w-full overflow-hidden">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="text-ink-muted from-edge dark:from-surface-muted dark:to-surface-subtle flex h-full w-full flex-col items-center justify-center bg-linear-to-br to-[#dbdad7]">
                        <AudioLines className="h-12 w-12 stroke-[1.5]" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-linear-to-t from-black/40 to-transparent" />
                    <div className="absolute top-3 right-3 z-10">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(openMenuId === cat.id ? null : cat.id);
                        }}
                        className="bg-surface/85 text-ink hover:bg-surface relative cursor-pointer rounded-full p-2 shadow-sm backdrop-blur-sm transition-colors"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openMenuId === cat.id && (
                        <div className="bg-surface border-edge absolute right-0 z-20 mt-2 w-40 overflow-hidden rounded-xl border py-1 shadow-xl">
                          <button
                            onClick={(e) => handleEditClick(cat, e)}
                            className="text-ink dark:hover:bg-surface-muted flex w-full cursor-pointer items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-gray-50"
                          >
                            <Edit3 className="text-brand h-4 w-4" /> Edit
                          </button>
                          <button
                            onClick={(e) => handleDeleteClick(cat.id, e)}
                            className="flex w-full cursor-pointer items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="h-4 w-4" /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-1 flex items-center justify-between">
                      <h2 className="text-brand text-lg font-bold">{cat.title}</h2>
                      <span className="bg-surface-muted dark:bg-surface-subtle text-ink-secondary rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                        {cat.itemCount || 0} items
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="animate-fadeIn mx-auto max-w-2xl space-y-6">
          <PageHeader
            title={editingCategoryId ? 'Edit Category' : 'New Category'}
            onBack={resetForm}
          />

          <form
            onSubmit={handleSubmit}
            className="bg-surface border-edge space-y-6 rounded-2xl border p-6 shadow-sm md:p-8"
          >
            <Input
              label="Category Title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Field Audio"
            />

            <div className="space-y-1">
              <label className="text-ink-secondary block text-sm font-semibold">Cover Image</label>
              <div className="border-edge-strong hover:border-brand bg-surface-muted group relative flex h-48 w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-all md:h-64">
                <input
                  type="text"
                  placeholder="Enter image URL..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  className="border-edge-strong bg-surface/90 text-ink focus:border-brand absolute inset-x-4 bottom-4 z-10 rounded-lg border px-3 py-2 text-xs backdrop-blur-sm outline-none"
                />
                {!imageUrl ? (
                  <div
                    onClick={handleSimulatedUploadClick}
                    className="flex h-full w-full cursor-pointer flex-col items-center justify-center p-4 text-center"
                  >
                    <ImageIcon className="text-ink-muted mb-2 h-10 w-10 transition-transform group-hover:scale-110" />
                    <p className="text-ink-secondary text-sm font-semibold">
                      Click to upload or paste URL below
                    </p>
                  </div>
                ) : (
                  <>
                    <img
                      src={imageUrl}
                      alt="Category Preview"
                      className="absolute inset-0 h-full w-full cursor-pointer object-cover brightness-90"
                      onClick={handleSimulatedUploadClick}
                    />
                    <div
                      onClick={handleSimulatedUploadClick}
                      className="absolute inset-0 flex cursor-pointer items-center justify-center gap-2 bg-black/40 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <ImageIcon className="h-5 w-5" /> Edit Image
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="border-edge flex flex-col-reverse gap-3 border-t pt-4 md:flex-row md:justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={resetForm}
                className="w-full md:w-auto"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={createMutation.isPending || updateMutation.isPending}
                className="w-full md:w-auto"
              >
                {editingCategoryId ? 'Update Category' : 'Create Category'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deletingCategoryId)}
        onClose={() => setDeletingCategoryId(null)}
        onConfirm={() => deletingCategoryId && deleteMutation.mutate(deletingCategoryId)}
        title="Delete Category"
        message="Are you sure you want to delete this category? Assets in this category will become uncategorized."
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
