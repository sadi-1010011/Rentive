import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import { ChevronDown } from 'lucide-react';
import { Button, FileUploadButton, Input, PageHeader, SelectInput } from '@/components/ui';
import { DEFAULT_AVATAR } from '@/constants';
import { customerSchema } from '@/types';
import type { CreateCustomerPayload } from '@/types/api';

const customerRegistrationSchema = customerSchema.extend({
  idUrl: z.string().optional(),
});

type CustomerRegistrationValues = z.infer<typeof customerRegistrationSchema>;

interface CustomerRegistrationFormProps {
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmitPayload: (payload: CreateCustomerPayload) => void;
}

export function CustomerRegistrationForm({
  isSubmitting,
  onCancel,
  onSubmitPayload,
}: CustomerRegistrationFormProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [showOptionalVerification, setShowOptionalVerification] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CustomerRegistrationValues>({
    resolver: zodResolver(customerRegistrationSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      dob: '',
      tier: 'Standard',
      idUrl: '',
    },
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const watchedDob = watch('dob');
  const watchedIdUrl = watch('idUrl');

  const onValidSubmit = (values: CustomerRegistrationValues) => {
    onSubmitPayload({
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone?.trim() || '',
      tier: values.tier,
      dob: values.dob || null,
      avatar_url: DEFAULT_AVATAR,
      kyc_status: 'Pending',
      id_url: values.idUrl?.trim() || null,
    });
  };

  return (
    <div
      ref={containerRef}
      className="animate-fadeIn mx-auto mt-1 max-w-2xl space-y-4 pb-24 md:mt-4 md:space-y-6"
    >
      <PageHeader title="New Customer" onBack={onCancel} />

      <form onSubmit={handleSubmit(onValidSubmit)} noValidate className="space-y-4 md:space-y-6">
        <section className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:p-6">
          <h2 className="text-ink-subtle border-edge border-b pb-2.5 text-xs font-bold tracking-widest uppercase">
            Customer Details
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              type="text"
              required
              placeholder="Enter full name"
              className="sm:col-span-2"
              registration={register('name')}
              error={errors.name}
            />
            <Input
              label="Phone Number"
              type="tel"
              placeholder="Phone number with country code"
              registration={register('phone')}
              error={errors.phone}
            />
            <Input
              label="Email Address"
              type="email"
              required
              placeholder="customer@example.com"
              registration={register('email')}
              error={errors.email}
            />
            <SelectInput
              label="Membership Tier"
              className="sm:col-span-2"
              options={[
                { value: 'Standard', label: 'Standard' },
                { value: 'Premium', label: 'Premium' },
                { value: 'VIP Gold', label: 'VIP Gold' },
              ]}
              registration={register('tier')}
              error={errors.tier}
            />
          </div>
        </section>

        <section className="bg-surface border-edge overflow-hidden rounded-2xl border shadow-sm">
          <button
            type="button"
            onClick={() => setShowOptionalVerification((prev) => !prev)}
            aria-expanded={showOptionalVerification}
            className="hover:bg-surface-muted/50 flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left transition-colors md:px-6"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-ink text-sm font-bold">Optional Verification Details</span>
                {(watchedDob || watchedIdUrl?.trim()) && (
                  <span className="bg-brand-tint text-brand rounded-full px-2 py-0.5 text-[10px] font-bold">
                    Added
                  </span>
                )}
              </div>
              <p className="text-ink-muted mt-0.5 text-xs">
                Date of birth &amp; government ID document URL
              </p>
            </div>
            <ChevronDown
              className={`text-ink-muted h-5 w-5 shrink-0 transition-transform duration-200 ${
                showOptionalVerification ? 'rotate-180' : ''
              }`}
            />
          </button>
          {showOptionalVerification && (
            <div className="border-edge grid grid-cols-1 gap-4 border-t p-4 sm:grid-cols-2 md:p-6">
              <Input
                label="Date of Birth (Optional)"
                type="date"
                registration={register('dob')}
                error={errors.dob}
              />
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                  <Input
                    label="ID Document URL / Upload (Optional)"
                    type="text"
                    placeholder="Upload a file or paste URL..."
                    className="min-w-0 flex-1"
                    registration={register('idUrl')}
                    error={errors.idUrl}
                  />
                  <FileUploadButton
                    bucket="customer-documents"
                    label="Upload ID"
                    onUploaded={(path) => setValue('idUrl', path, { shouldDirty: true })}
                  />
                </div>
                <p className="text-ink-muted text-[11px]">
                  Private encrypted upload (JPEG, PNG, WebP, or PDF up to 10 MB).
                </p>
              </div>
            </div>
          )}
        </section>

        <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:gap-3">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={onCancel}
            className="w-full rounded-xl sm:flex-1"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isSubmitting}
            className="w-full rounded-xl sm:flex-2"
          >
            Register Customer
          </Button>
        </div>
      </form>
    </div>
  );
}
