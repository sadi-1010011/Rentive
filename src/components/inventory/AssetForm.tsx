import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import { Banknote, Image as ImageIcon, Info, PlusCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, FileUploadButton, Input, PageHeader, SelectInput } from '@/components/ui';
import { DEFAULT_ASSET_IMAGE, DEFAULT_REPLACEMENT_MULTIPLIER, ROUTES } from '@/constants';
import { assetSchema, type Asset, type Category } from '@/types';
import type { CreateAssetPayload } from '@/types/api';

const assetFormSchema = assetSchema.extend({
  rate: z.string().min(1, 'Daily rate is required'),
  replacementValue: z.string().optional(),
});

type AssetFormValues = z.infer<typeof assetFormSchema>;

interface AssetFormProps {
  editingAsset: Asset | null;
  categories: Category[];
  currencySymbol: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmitPayload: (payload: CreateAssetPayload) => void;
}

export function AssetForm({
  editingAsset,
  categories,
  currencySymbol,
  isSubmitting,
  onCancel,
  onSubmitPayload,
}: AssetFormProps) {
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    formState: { errors },
  } = useForm<AssetFormValues>({
    resolver: zodResolver(assetFormSchema),
    defaultValues: {
      name: editingAsset?.name || '',
      category: editingAsset?.categoryId || '',
      sku: editingAsset?.sku || '',
      rate: editingAsset ? String(editingAsset.rate) : '',
      replacementValue: editingAsset ? String(editingAsset.replacementValue) : '',
      image: editingAsset?.image || '',
    },
  });

  useEffect(() => {
    reset({
      name: editingAsset?.name || '',
      category: editingAsset?.categoryId || '',
      sku: editingAsset?.sku || '',
      rate: editingAsset ? String(editingAsset.rate) : '',
      replacementValue: editingAsset ? String(editingAsset.replacementValue) : '',
      image: editingAsset?.image || '',
    });
  }, [editingAsset, reset]);

  const watchedImage = watch('image');

  const onValidSubmit = (values: AssetFormValues) => {
    const parsedRate = Number(values.rate);
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      setError('rate', { message: 'Daily rental rate must be greater than 0.' });
      return;
    }

    const rawReplacement = values.replacementValue?.trim();
    const parsedReplacement = rawReplacement
      ? Number(rawReplacement)
      : parsedRate * DEFAULT_REPLACEMENT_MULTIPLIER;

    if (!Number.isFinite(parsedReplacement) || parsedReplacement < 0) {
      setError('replacementValue', { message: 'Replacement value cannot be negative.' });
      return;
    }

    onSubmitPayload({
      name: values.name.trim(),
      sku: values.sku.trim(),
      category_id: values.category,
      daily_rate: parsedRate,
      replacement_value: parsedReplacement,
      image_url: values.image?.trim() || DEFAULT_ASSET_IMAGE,
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 md:space-y-6">
      <PageHeader title={editingAsset ? 'Edit Asset' : 'Add New Asset'} onBack={onCancel} />

      <form onSubmit={handleSubmit(onValidSubmit)} noValidate className="space-y-4 md:space-y-6">
        <section className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:p-6">
          <div className="border-edge flex items-center gap-2 border-b pb-2.5">
            <Info className="text-brand h-4 w-4" />
            <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Equipment Details
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label="Asset Name"
              type="text"
              required
              placeholder="e.g. Sony A7IV"
              className="md:col-span-2"
              registration={register('name')}
              error={errors.name}
            />
            <div className="space-y-1.5">
              <SelectInput
                label="Category"
                required
                placeholder={
                  categories.length === 0 ? 'No categories available' : 'Select Category'
                }
                options={categories.map((cat) => ({
                  value: cat.id,
                  label: cat.title,
                }))}
                registration={register('category')}
                error={errors.category}
              />
              {categories.length === 0 && (
                <button
                  type="button"
                  onClick={() => navigate(`${ROUTES.CATEGORIES}?openForm=true`)}
                  className="text-brand cursor-pointer text-xs font-semibold hover:underline"
                >
                  Create Category
                </button>
              )}
            </div>
            <Input
              label="Serial Number / SKU"
              type="text"
              required
              placeholder="e.g. SN-8293-XP"
              registration={register('sku')}
              error={errors.sku}
            />
          </div>
        </section>

        <section className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:p-6">
          <div className="border-edge flex items-center gap-2 border-b pb-2.5">
            <Banknote className="text-brand h-4 w-4" />
            <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Pricing &amp; Image
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label={`Daily Rental Rate (${currencySymbol})`}
              type="number"
              min="1"
              step="any"
              required
              placeholder="0.00"
              registration={register('rate')}
              error={errors.rate}
            />
            <Input
              label={`Replacement Value (${currencySymbol})`}
              type="number"
              min="0"
              step="any"
              placeholder={`Auto (${DEFAULT_REPLACEMENT_MULTIPLIER}x daily rate)`}
              registration={register('replacementValue')}
              error={errors.replacementValue}
            />
          </div>
          <div className="flex flex-wrap items-end gap-3 pt-1 sm:flex-nowrap">
            <div className="bg-surface-muted border-edge flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border md:h-12 md:w-12">
              {watchedImage ? (
                <img
                  src={watchedImage}
                  alt="Asset preview"
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <ImageIcon className="text-ink-muted h-5 w-5" />
              )}
            </div>
            <Input
              label="Image URL (Optional)"
              type="url"
              placeholder="Upload or paste https://..."
              className="min-w-0 flex-1"
              registration={register('image')}
              error={errors.image}
            />
            <FileUploadButton
              bucket="assets"
              label="Upload"
              onUploaded={(url) => setValue('image', url, { shouldDirty: true })}
            />
          </div>
        </section>

        <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:gap-3">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={onCancel}
            className="w-full sm:flex-1"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isSubmitting}
            icon={<PlusCircle className="h-5 w-5" />}
            className="w-full sm:flex-2"
          >
            {editingAsset ? 'Save Changes' : 'Add Asset to Inventory'}
          </Button>
        </div>
      </form>
    </div>
  );
}
