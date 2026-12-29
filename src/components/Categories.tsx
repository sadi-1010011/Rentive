import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AudioLines,
  Edit3,
  ExternalLink,
  FolderTree,
  MoreVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ActionSheetModal, ServerWakeBanner } from '@/components/shared';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  LoadMoreFooter,
  PageHeader,
  PaginationBar,
  SearchInput,
  SkeletonCard,
} from '@/components/ui';
import { DEFAULT_PAGE_SIZE, ROUTES } from '@/constants';
import { useIsMobileViewport } from '@/hooks/useIsMobileViewport';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import {
  useCategoriesQuery,
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useUpdateCategoryMutation,
} from '@/hooks/queries';
import { toast } from '@/hooks/useToast';
import { EASE_OUT_EXPO } from '@/lib/motion';
import type { Category } from '@/types';
import { CategoryForm } from './categories/CategoryForm';

export default function Categories() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const categoriesQuery = useCategoriesQuery();
  const { data: categories = [], isLoading } = categoriesQuery;
  const isSlow = useSlowLoading(isLoading, { isRetrying: categoriesQuery.failureCount > 0 });
  const createMutation = useCreateCategoryMutation();
  const updateMutation = useUpdateCategoryMutation();
  const deleteMutation = useDeleteCategoryMutation();

  const [showForm, setShowForm] = useState(searchParams.get('openForm') === 'true');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const isMobile = useIsMobileViewport();
  const [page, setPage] = useState(1);
  const [mobileVisibleCount, setMobileVisibleCount] = useState(DEFAULT_PAGE_SIZE);
  const [actionCategory, setActionCategory] = useState<Category | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (searchParams.get('openForm') === 'true') {
      setShowForm(true);
    }
  }, [searchParams]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.title.toLowerCase().includes(q));
  }, [categories, searchQuery]);

  const resetForm = () => {
    setShowForm(false);
    setEditingCategory(null);
    if (searchParams.get('openForm')) {
      const next = new URLSearchParams(searchParams);
      next.delete('openForm');
      setSearchParams(next, { replace: true });
    }
  };

  const handleSubmitForm = (values: {
    title: string;
    image: string;
    checklistTemplate?: Array<{ id: string; label: string }> | null;
  }) => {
    if (editingCategory) {
      updateMutation.mutate(
        { id: editingCategory.id, ...values },
        {
          onSuccess: () => {
            toast.success('Category updated');
            resetForm();
          },
        },
      );
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success('Category created');
          resetForm();
        },
      });
    }
  };

  const handleEditClick = (cat: Category) => {
    setEditingCategory(cat);
    setActionCategory(null);
    setShowForm(true);
  };

  return (
    <div className="animate-fadeIn space-y-4 md:space-y-6">
      {!showForm ? (
        <>
          <PageHeader
            title="Categories"
            subtitle="Organize and classify your rental stock."
            backTo={ROUTES.INVENTORY}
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
            <div className="space-y-4">
              {isSlow && <ServerWakeBanner retryCount={categoriesQuery.failureCount} />}
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
                <div className="hidden xl:block">
                  <SkeletonCard />
                </div>
              </div>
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
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                {(isMobile
                  ? filteredCategories.slice(0, mobileVisibleCount)
                  : filteredCategories.slice(
                      (page - 1) * DEFAULT_PAGE_SIZE,
                      page * DEFAULT_PAGE_SIZE,
                    )
                ).map((cat, index) => (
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
                  className="bg-surface border-edge group hover:border-brand/40 relative flex flex-row items-center gap-3.5 overflow-hidden rounded-2xl border p-3 shadow-sm transition-all duration-300 hover:shadow-md md:flex-col md:items-stretch md:gap-0 md:p-0"
                >
                  <button
                    type="button"
                    aria-label={`Open ${cat.title} inventory`}
                    onClick={() =>
                      navigate(`${ROUTES.INVENTORY}?category=${encodeURIComponent(cat.title)}`)
                    }
                    className="absolute inset-0 z-0 cursor-pointer rounded-2xl"
                  />

                  <div className="bg-surface-muted pointer-events-none relative h-16 w-16 shrink-0 overflow-hidden rounded-xl md:h-44 md:w-full md:rounded-none">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="text-ink-muted from-surface-muted to-surface-subtle flex h-full w-full flex-col items-center justify-center bg-linear-to-br">
                        <AudioLines className="h-6 w-6 stroke-[1.5] md:h-12 md:w-12" />
                      </div>
                    )}
                    <div className="absolute inset-0 hidden bg-linear-to-t from-black/40 to-transparent md:block" />
                    <div className="pointer-events-auto absolute top-3 right-3 z-10 hidden md:block">
                      <button
                        type="button"
                        onClick={() => setActionCategory(cat)}
                        aria-label={`Actions for ${cat.title}`}
                        className="bg-surface/85 text-ink hover:bg-surface relative cursor-pointer rounded-full p-2 shadow-sm backdrop-blur-sm transition-colors"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="pointer-events-none relative flex min-w-0 flex-1 items-center justify-between gap-2 md:p-5">
                    <div className="min-w-0">
                      <h2 className="text-ink group-hover:text-brand truncate text-base font-bold transition-colors md:text-lg">
                        {cat.title}
                      </h2>
                      <span className="text-ink-muted text-xs font-medium tabular-nums md:hidden">
                        {cat.itemCount || 0} item{cat.itemCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="pointer-events-auto relative z-10 flex shrink-0 items-center gap-2">
                      <span className="bg-surface-muted dark:bg-surface-subtle text-ink-secondary pointer-events-none hidden rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums md:inline-flex">
                        {cat.itemCount || 0} items
                      </span>
                      <button
                        type="button"
                        onClick={() => setActionCategory(cat)}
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
              {isMobile ? (
                <LoadMoreFooter
                  loadedCount={Math.min(mobileVisibleCount, filteredCategories.length)}
                  total={filteredCategories.length}
                  hasMore={mobileVisibleCount < filteredCategories.length}
                  isLoadingMore={false}
                  onLoadMore={() => setMobileVisibleCount((c) => c + DEFAULT_PAGE_SIZE)}
                  autoLoad
                  label="categories"
                />
              ) : (
                <PaginationBar
                  page={page}
                  totalPages={Math.max(1, Math.ceil(filteredCategories.length / DEFAULT_PAGE_SIZE))}
                  total={filteredCategories.length}
                  limit={DEFAULT_PAGE_SIZE}
                  onPageChange={(nextPage) => {
                    setPage(nextPage);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}
            </>
          )}
        </>
      ) : (
        <CategoryForm
          isEditing={Boolean(editingCategory)}
          initialTitle={editingCategory?.title || ''}
          initialImage={editingCategory?.image || ''}
          initialChecklistTemplate={editingCategory?.checklistTemplate ?? null}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
          onCancel={resetForm}
          onSubmitValues={handleSubmitForm}
        />
      )}

      <ActionSheetModal
        isOpen={Boolean(actionCategory)}
        onClose={() => setActionCategory(null)}
        title={actionCategory?.title || 'Category Actions'}
        subtitle={
          actionCategory
            ? `${actionCategory.itemCount || 0} item${actionCategory.itemCount === 1 ? '' : 's'} assigned`
            : undefined
        }
        options={
          actionCategory
            ? [
                {
                  id: 'view-assets',
                  label: 'View Assets',
                  description: 'Browse stock in this category',
                  icon: <ExternalLink className="h-4.5 w-4.5" />,
                  containerClassName:
                    'bg-brand-tint border-brand/25 flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors',
                  iconWrapperClassName:
                    'bg-brand text-brand-contrast flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                  onClick: () => {
                    const name = actionCategory.title;
                    setActionCategory(null);
                    navigate(`${ROUTES.INVENTORY}?category=${encodeURIComponent(name)}`);
                  },
                },
                {
                  id: 'edit-category',
                  label: 'Edit Category',
                  description: 'Rename or update cover image URL',
                  icon: <Edit3 className="h-4.5 w-4.5" />,
                  iconWrapperClassName:
                    'bg-surface border-edge text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                  onClick: () => handleEditClick(actionCategory),
                },
                {
                  id: 'delete-category',
                  label: 'Delete Category',
                  description: 'Assets will become uncategorized',
                  icon: <Trash2 className="h-4.5 w-4.5" />,
                  containerClassName:
                    'border-danger-border bg-danger-tint hover:bg-danger-tint/80 flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors',
                  iconWrapperClassName:
                    'text-danger bg-surface flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                  labelClassName: 'text-danger block text-sm font-bold',
                  onClick: () => {
                    setDeletingCategoryId(actionCategory.id);
                    setActionCategory(null);
                  },
                },
              ]
            : []
        }
      />

      <ConfirmDialog
        isOpen={Boolean(deletingCategoryId)}
        onClose={() => setDeletingCategoryId(null)}
        onConfirm={() => {
          if (!deletingCategoryId) return;
          deleteMutation.mutate(deletingCategoryId, {
            onSuccess: () => {
              toast.success('Category deleted');
              setDeletingCategoryId(null);
            },
          });
        }}
        title="Delete Category"
        message="Are you sure you want to delete this category? Assets in this category will become uncategorized."
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
