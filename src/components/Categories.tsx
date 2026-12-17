/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import api from '@/lib/api';
import type { Category } from '@/types';
import {
  getErrorMessage,
  type ApiCategory,
  type CreateCategoryPayload,
  type UpdateCategoryPayload,
} from '@/types/api';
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
  ExternalLink,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Input,
  SearchInput,
  Modal,
  ConfirmDialog,
  EmptyState,
  SkeletonCard,
} from '@/components/ui';
import { toast } from '@/hooks/useToast';

export default function Categories() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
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
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Category created');
      resetForm();
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to create category.'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...updated }: UpdateCategoryPayload) =>
      api.put(`/categories/${id}`, { name: updated.title, image_url: updated.image }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Category updated');
      resetForm();
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update category.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Category deleted');
      setDeletingCategoryId(null);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to delete category.'));
    },
  });

  const [showForm, setShowForm] = useState(searchParams.get('openForm') === 'true');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [actionCategory, setActionCategory] = useState<Category | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    if (searchParams.get('openForm') === 'true') {
      setShowForm(true);
    }
  }, [searchParams]);

  const filteredCategories = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.title.toLowerCase().includes(q));
  }, [categories, searchQuery]);

  const resetForm = () => {
    setTitle('');
    setImageUrl('');
    setShowForm(false);
    setEditingCategoryId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const fallbackImg =
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAANKEobNPf3-r8YyOUdRX-36QF9ml7QDVY3lWXjkKcVS5awlRWU1LKsNq-N2FG8S7ewSqeH1YpYGz9c8y57FRlPIWBqNrH8kFpMbXPxLAmx1sqk6yfW6EBFBnejYRVYA1UaNW5ulSc8mnJmU9i7RPokA44HEYX9ZklQxI9bPjv6lSbqRnmzFTcFhqWA9hZbEAVVYVt3nDWFpNs193V3J_C4zzIWDtqtn27UjCaDLVzKzaD20szwOd8';

    if (editingCategoryId) {
      updateMutation.mutate({
        id: editingCategoryId,
        title: trimmed,
        image: imageUrl.trim() || fallbackImg,
      });
    } else {
      createMutation.mutate({
        title: trimmed,
        image: imageUrl.trim() || fallbackImg,
      });
    }
  };

  const handleEditClick = (cat: Category) => {
    setTitle(cat.title);
    setImageUrl(cat.image || '');
    setEditingCategoryId(cat.id);
    setActionCategory(null);
    setShowForm(true);
  };

  const handleDeleteClick = (id: string) => {
    setDeletingCategoryId(id);
    setActionCategory(null);
  };

  return (
    <div className="animate-fadeIn space-y-4 md:space-y-6">
      {!showForm ? (
        <>
          <PageHeader
            title="Categories"
            subtitle="Organize and classify your rental stock."
            backTo="/inventory"
            actions={
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowForm(true)}
                icon={<Plus className="h-4 w-4" />}
              >
                New
                <span className="hidden sm:inline"> Category</span>
              </Button>
            }
          />

          {categories.length > 4 && (
            <SearchInput
              value={searchQuery}
              onSearch={setSearchQuery}
              placeholder="Search categories..."
              className="w-full md:w-72"
            />
          )}

          {isLoading ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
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
          ) : filteredCategories.length === 0 ? (
            <EmptyState
              icon={FolderTree}
              title="No matching categories"
              description="Try a different search term."
              actionLabel="Clear search"
              onAction={() => setSearchQuery('')}
              className="bg-surface border-edge-strong rounded-2xl border border-dashed"
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
              {filteredCategories.map((cat: Category, index: number) => (
                <motion.div
                  key={cat.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.24,
                    delay: Math.min(index * 0.03, 0.18),
                    ease: EASE_OUT_EXPO,
                  }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => navigate(`/inventory?category=${encodeURIComponent(cat.title)}`)}
                  className="bg-surface border-edge group hover:border-brand/40 relative flex cursor-pointer flex-row items-center gap-3.5 overflow-hidden rounded-2xl border p-3 shadow-sm transition-all duration-300 hover:shadow-md md:flex-col md:items-stretch md:gap-0 md:p-0"
                >
                  <div className="bg-surface-muted relative h-16 w-16 shrink-0 overflow-hidden rounded-xl md:h-44 md:w-full md:rounded-none">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="text-ink-muted from-edge dark:from-surface-muted dark:to-surface-subtle flex h-full w-full flex-col items-center justify-center bg-linear-to-br to-[#dbdad7]">
                        <AudioLines className="h-6 w-6 stroke-[1.5] md:h-12 md:w-12" />
                      </div>
                    )}
                    <div className="absolute inset-0 hidden bg-linear-to-t from-black/40 to-transparent md:block" />
                    <div className="absolute top-3 right-3 z-10 hidden md:block">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActionCategory(cat);
                        }}
                        aria-label={`Actions for ${cat.title}`}
                        className="bg-surface/85 text-ink hover:bg-surface relative cursor-pointer rounded-full p-2 shadow-sm backdrop-blur-sm transition-colors"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-2 md:p-5">
                    <div className="min-w-0">
                      <h2 className="text-ink group-hover:text-brand truncate text-base font-bold transition-colors md:text-lg">
                        {cat.title}
                      </h2>
                      <span className="text-ink-muted text-xs font-medium tabular-nums md:hidden">
                        {cat.itemCount || 0} item{cat.itemCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="bg-surface-muted dark:bg-surface-subtle text-ink-secondary hidden rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums md:inline-flex">
                        {cat.itemCount || 0} items
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActionCategory(cat);
                        }}
                        aria-label={`Actions for ${cat.title}`}
                        className="text-ink-subtle hover:text-ink hover:bg-surface-muted flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors md:hidden"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="animate-fadeIn mx-auto max-w-xl space-y-4 md:space-y-6">
          <PageHeader
            title={editingCategoryId ? 'Edit Category' : 'New Category'}
            onBack={resetForm}
          />

          <form
            onSubmit={handleSubmit}
            className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:space-y-6 md:p-6"
          >
            <Input
              label="Category Title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Field Audio"
            />

            <div className="flex items-end gap-3">
              <div className="bg-surface-muted border-edge flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border md:h-12 md:w-12">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Category preview"
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <ImageIcon className="text-ink-muted h-5 w-5" />
                )}
              </div>
              <Input
                label="Cover Image URL (Optional)"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1"
              />
            </div>

            <div className="border-edge flex flex-col-reverse gap-2.5 border-t pt-4 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={resetForm}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={!title.trim()}
                loading={createMutation.isPending || updateMutation.isPending}
                className="w-full sm:w-auto"
              >
                {editingCategoryId ? 'Update Category' : 'Create Category'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Contextual Category Action Sheet */}
      <Modal
        isOpen={Boolean(actionCategory)}
        onClose={() => setActionCategory(null)}
        title={actionCategory?.title || 'Category Actions'}
        subtitle={
          actionCategory
            ? `${actionCategory.itemCount || 0} item${actionCategory.itemCount === 1 ? '' : 's'} assigned`
            : undefined
        }
        size="sm"
      >
        {actionCategory && (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                const name = actionCategory.title;
                setActionCategory(null);
                navigate(`/inventory?category=${encodeURIComponent(name)}`);
              }}
              className="bg-brand-tint border-brand/25 flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors"
            >
              <div className="bg-brand text-brand-contrast flex h-9 w-9 items-center justify-center rounded-xl">
                <ExternalLink className="h-4.5 w-4.5" />
              </div>
              <div>
                <span className="text-ink block text-sm font-bold">View Assets</span>
                <span className="text-ink-muted text-xs">Browse stock in this category</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleEditClick(actionCategory)}
              className="bg-surface-field border-edge hover:bg-surface-muted flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors"
            >
              <div className="bg-surface border-edge text-brand flex h-9 w-9 items-center justify-center rounded-xl border">
                <Edit3 className="h-4.5 w-4.5" />
              </div>
              <div>
                <span className="text-ink block text-sm font-bold">Edit Category</span>
                <span className="text-ink-muted text-xs">Rename or update cover image URL</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleDeleteClick(actionCategory.id)}
              className="border-danger/20 flex w-full cursor-pointer items-center gap-3 rounded-xl border bg-red-50/70 p-3.5 text-left transition-colors hover:bg-red-100/70 dark:bg-red-950/40 dark:hover:bg-red-950/60"
            >
              <div className="text-danger flex h-9 w-9 items-center justify-center rounded-xl bg-white/80 dark:bg-red-950/60">
                <Trash2 className="h-4.5 w-4.5" />
              </div>
              <div>
                <span className="text-danger block text-sm font-bold">Delete Category</span>
                <span className="text-ink-muted text-xs">Assets will become uncategorized</span>
              </div>
            </button>
          </div>
        )}
      </Modal>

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
