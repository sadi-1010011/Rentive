import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import { ArrowRight, ClipboardCheck, Image as ImageIcon, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button, FileUploadButton, Input, PageHeader } from '@/components/ui';
import { DEFAULT_ASSET_IMAGE } from '@/constants';
import {
  CONDITION_TEMPLATE_MAX_ITEMS,
  CONDITION_TEMPLATE_MAX_LABEL_LENGTH,
  getDefaultChecklistForCategory,
  slugifyChecklistItemId,
  type ChecklistTemplateItem,
} from '@/lib/domain/conditionChecklists';
import { categorySchema } from '@/types';

const categoryFormSchema = categorySchema.pick({ title: true, image: true });
type CategoryFormValues = z.infer<typeof categoryFormSchema>;

interface CategoryFormProps {
  isEditing: boolean;
  initialTitle?: string;
  initialImage?: string;
  initialChecklistTemplate?: ChecklistTemplateItem[] | null;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmitValues: (values: {
    title: string;
    image: string;
    checklistTemplate?: ChecklistTemplateItem[] | null;
  }) => void;
}

export function CategoryForm({
  isEditing,
  initialTitle = '',
  initialImage = '',
  initialChecklistTemplate = null,
  isSubmitting,
  onCancel,
  onSubmitValues,
}: CategoryFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { title: initialTitle, image: initialImage },
  });

  const [checklistItems, setChecklistItems] = useState<ChecklistTemplateItem[]>(() =>
    initialChecklistTemplate && initialChecklistTemplate.length > 0
      ? initialChecklistTemplate.map((i) => ({ ...i }))
      : getDefaultChecklistForCategory(initialTitle),
  );
  const [checklistCustomized, setChecklistCustomized] = useState(
    Boolean(initialChecklistTemplate && initialChecklistTemplate.length > 0),
  );
  const [newItemLabel, setNewItemLabel] = useState('');
  const [checklistError, setChecklistError] = useState('');

  useEffect(() => {
    reset({ title: initialTitle, image: initialImage });
    setChecklistItems(
      initialChecklistTemplate && initialChecklistTemplate.length > 0
        ? initialChecklistTemplate.map((i) => ({ ...i }))
        : getDefaultChecklistForCategory(initialTitle),
    );
    setChecklistCustomized(Boolean(initialChecklistTemplate && initialChecklistTemplate.length > 0));
    setNewItemLabel('');
    setChecklistError('');
  }, [initialTitle, initialImage, initialChecklistTemplate, reset]);

  const watchedImage = watch('image');
  const watchedTitle = watch('title');

  // Auto-suggest category default checklist when creating a new category until shop edits it
  useEffect(() => {
    if (isEditing || checklistCustomized) return;
    setChecklistItems(getDefaultChecklistForCategory(watchedTitle));
  }, [watchedTitle, isEditing, checklistCustomized]);

  const handleAddChecklistItem = () => {
    const trimmed = newItemLabel.trim();
    if (!trimmed) return;
    if (trimmed.length > CONDITION_TEMPLATE_MAX_LABEL_LENGTH) {
      setChecklistError(`Label must be ${CONDITION_TEMPLATE_MAX_LABEL_LENGTH} characters or less.`);
      return;
    }
    if (checklistItems.length >= CONDITION_TEMPLATE_MAX_ITEMS) {
      setChecklistError(`Maximum of ${CONDITION_TEMPLATE_MAX_ITEMS} checklist items allowed.`);
      return;
    }
    const ids = new Set(checklistItems.map((i) => i.id.toLowerCase()));
    const id = slugifyChecklistItemId(trimmed, ids);
    setChecklistItems((prev) => [...prev, { id, label: trimmed }]);
    setChecklistCustomized(true);
    setNewItemLabel('');
    setChecklistError('');
  };

  const handleRenameItem = (idx: number, label: string) => {
    setChecklistItems((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, label: label.slice(0, CONDITION_TEMPLATE_MAX_LABEL_LENGTH) } : item,
      ),
    );
    setChecklistCustomized(true);
    setChecklistError('');
  };

  const handleRemoveItem = (idx: number) => {
    setChecklistItems((prev) => prev.filter((_, i) => i !== idx));
    setChecklistCustomized(true);
    setChecklistError('');
  };

  const handleResetDefaults = () => {
    setChecklistItems(getDefaultChecklistForCategory(watchedTitle || initialTitle));
    setChecklistCustomized(false);
    setChecklistError('');
  };

  const onValidSubmit = (values: CategoryFormValues) => {
    const cleaned = checklistItems
      .map((item) => ({ id: item.id.trim(), label: item.label.trim() }))
      .filter((item) => item.id && item.label);

    if (cleaned.length > CONDITION_TEMPLATE_MAX_ITEMS) {
      setChecklistError(`Maximum of ${CONDITION_TEMPLATE_MAX_ITEMS} checklist items allowed.`);
      return;
    }

    onSubmitValues({
      title: values.title.trim(),
      image: values.image?.trim() || DEFAULT_ASSET_IMAGE,
      checklistTemplate: checklistCustomized ? (cleaned.length > 0 ? cleaned : null) : null,
    });
  };

  return (
    <div className="animate-fadeIn mx-auto max-w-xl space-y-4 md:space-y-6">
      <PageHeader title={isEditing ? 'Edit Category' : 'New Category'} onBack={onCancel} />

      <form
        onSubmit={handleSubmit(onValidSubmit)}
        noValidate
        className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:space-y-6 md:p-6"
      >
        <Input
          label="Category Title"
          type="text"
          required
          placeholder="e.g., Field Audio"
          registration={register('title')}
          error={errors.title}
        />

        <div className="flex flex-wrap items-end gap-3 sm:flex-nowrap">
          <div className="bg-surface-muted border-edge flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border md:h-12 md:w-12">
            {watchedImage ? (
              <img
                src={watchedImage}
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
            placeholder="Upload or paste https://..."
            className="min-w-0 flex-1"
            registration={register('image')}
            error={errors.image}
          />
          <FileUploadButton
            bucket="categories"
            label="Upload"
            onUploaded={(url) => setValue('image', url, { shouldDirty: true })}
          />
        </div>

        {/* Condition Checklist Template Editor */}
        <div className="border-edge bg-surface-field/60 space-y-3 rounded-2xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="text-brand h-4 w-4 shrink-0" />
              <div>
                <h3 className="text-ink text-xs font-bold tracking-wider uppercase">
                  Condition Checklist Template ({checklistItems.length}/{CONDITION_TEMPLATE_MAX_ITEMS})
                </h3>
                <p className="text-ink-muted text-[11px]">
                  {checklistCustomized
                    ? 'Custom checklist saved for this category.'
                    : 'Using built-in category defaults — edit below to customize.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-brand-text inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Defaults
            </button>
          </div>

          <ul className="space-y-1.5">
            {checklistItems.map((item, idx) => (
              <li key={item.id} className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label={`Checklist item ${idx + 1}`}
                  value={item.label}
                  onChange={(e) => handleRenameItem(idx, e.target.value)}
                  className="border-edge-strong bg-surface text-ink focus:ring-focus focus:border-brand h-9 flex-1 rounded-lg border px-2.5 text-xs font-medium focus:ring-2 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={`Remove ${item.label}`}
                  onClick={() => handleRemoveItem(idx)}
                  className="text-ink-muted hover:text-danger hover:bg-danger-tint flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>

          <div className="flex gap-2">
            <input
              type="text"
              aria-label="New checklist item"
              placeholder="Add item (e.g. ND Filter, Extra battery)"
              value={newItemLabel}
              onChange={(e) => {
                setNewItemLabel(e.target.value);
                if (checklistError) setChecklistError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddChecklistItem();
                }
              }}
              className="border-edge-strong bg-surface text-ink focus:ring-focus focus:border-brand h-9 flex-1 rounded-lg border px-2.5 text-xs focus:ring-2 focus:outline-none"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={handleAddChecklistItem}
              disabled={!newItemLabel.trim() || checklistItems.length >= CONDITION_TEMPLATE_MAX_ITEMS}
            >
              Add
            </Button>
          </div>

          {checklistError && (
            <p role="alert" className="text-danger text-xs font-semibold">
              {checklistError}
            </p>
          )}
        </div>

        <div className="border-edge flex flex-col-reverse gap-2.5 border-t pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onCancel} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            className="w-full sm:w-auto"
          >
            {isEditing ? 'Update Category' : 'Create Category'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}
