import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import { ArrowRight, Image as ImageIcon } from 'lucide-react';
import { Button, FileUploadButton, Input, PageHeader } from '@/components/ui';
import { DEFAULT_ASSET_IMAGE } from '@/constants';
import { categorySchema } from '@/types';

const categoryFormSchema = categorySchema.pick({ title: true, image: true });
type CategoryFormValues = z.infer<typeof categoryFormSchema>;

interface CategoryFormProps {
  isEditing: boolean;
  initialTitle?: string;
  initialImage?: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmitValues: (values: { title: string; image: string }) => void;
}

export function CategoryForm({
  isEditing,
  initialTitle = '',
  initialImage = '',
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

  useEffect(() => {
    reset({ title: initialTitle, image: initialImage });
  }, [initialTitle, initialImage, reset]);

  const watchedImage = watch('image');

  const onValidSubmit = (values: CategoryFormValues) => {
    onSubmitValues({
      title: values.title.trim(),
      image: values.image?.trim() || DEFAULT_ASSET_IMAGE,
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
