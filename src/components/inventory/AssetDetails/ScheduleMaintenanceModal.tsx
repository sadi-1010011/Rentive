import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import { Button, Input, Modal } from '@/components/ui';
import { maintenanceSchema } from '@/types';

const scheduleMaintenanceSchema = maintenanceSchema.extend({
  cost: z.string().optional(),
  markMaintenance: z.boolean().optional(),
});

type ScheduleMaintenanceFormValues = z.infer<typeof scheduleMaintenanceSchema>;

interface ScheduleMaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  currencySymbol: string;
  isSubmitting: boolean;
  onSchedule: (values: {
    title: string;
    date: string;
    technician: string;
    cost: number;
    markMaintenance: boolean;
  }) => Promise<void>;
}

export function ScheduleMaintenanceModal({
  isOpen,
  onClose,
  currencySymbol,
  isSubmitting,
  onSchedule,
}: ScheduleMaintenanceModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ScheduleMaintenanceFormValues>({
    resolver: zodResolver(scheduleMaintenanceSchema),
    defaultValues: {
      title: '',
      technician: '',
      date: '',
      cost: '',
      markMaintenance: false,
    },
  });

  const handleClose = () => {
    reset();
    onClose();
  };

  const onValidSubmit = async (values: ScheduleMaintenanceFormValues) => {
    const cost = values.cost ? Math.max(0, parseFloat(values.cost) || 0) : 0;
    await onSchedule({
      title: values.title.trim(),
      date: values.date,
      technician: values.technician?.trim() || '',
      cost,
      markMaintenance: Boolean(values.markMaintenance),
    });
    reset();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Schedule Maintenance Task" size="md">
      <form onSubmit={handleSubmit(onValidSubmit)} noValidate className="space-y-4">
        <Input
          label="Service / Task Title"
          required
          placeholder="e.g. Laser Alignment, Shutter Tuning"
          registration={register('title')}
          error={errors.title}
        />
        <Input
          label="Technician"
          placeholder="e.g. Alex Rivera"
          registration={register('technician')}
          error={errors.technician}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Target Date"
            type="date"
            required
            registration={register('date')}
            error={errors.date}
          />
          <Input
            label={`Est. Cost (${currencySymbol})`}
            type="number"
            min="0"
            step="any"
            placeholder="0"
            registration={register('cost')}
            error={errors.cost}
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium">
          <input
            type="checkbox"
            className="accent-brand h-4 w-4 rounded"
            {...register('markMaintenance')}
          />
          <span className="text-ink-secondary">Mark asset as under Maintenance immediately</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={isSubmitting}>
            Confirm Schedule
          </Button>
        </div>
      </form>
    </Modal>
  );
}
