import { motion } from 'motion/react';
import { FileSearch, Plus, QrCode, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { toast } from '@/hooks/useToast';
import { DEMO_READ_ONLY_MESSAGE, isDemoSessionActive } from '@/lib/demoSession';

interface QuickActionsGridProps {
  onOpenQRScanner: () => void;
}

export function QuickActionsGrid({ onOpenQRScanner }: QuickActionsGridProps) {
  const navigate = useNavigate();

  const actions = [
    {
      id: 'add-booking',
      label: 'Add Booking',
      icon: Plus,
      onClick: () => {
        if (isDemoSessionActive()) {
          toast.info(DEMO_READ_ONLY_MESSAGE);
          return;
        }
        navigate(`${ROUTES.BOOKINGS}?openWizard=true`, {
          state: { openWizardRequest: Date.now() },
        });
      },
    },
    {
      id: 'scan-qr',
      label: 'Scan QR',
      icon: QrCode,
      onClick: onOpenQRScanner,
    },
    {
      id: 'register-client',
      label: 'Register Client',
      icon: UserPlus,
      onClick: () => {
        if (isDemoSessionActive()) {
          toast.info(DEMO_READ_ONLY_MESSAGE);
          return;
        }
        navigate(`${ROUTES.BOOKINGS}?openCustomerForm=true`, {
          state: { openCustomerFormRequest: Date.now() },
        });
      },
    },
    {
      id: 'check-availability',
      label: 'Check Availability',
      icon: FileSearch,
      onClick: () => navigate(`${ROUTES.INVENTORY}?statusFilter=Available&checkAvailability=true`),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3.5 md:grid-cols-2 md:gap-3 lg:grid-cols-4 lg:gap-4">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <motion.button
            key={action.id}
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={action.onClick}
            className="bg-surface group border-edge flex min-h-28 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border p-5 shadow-sm transition-shadow hover:shadow-md md:min-h-22 md:gap-2.5 md:p-4 lg:min-h-24 lg:p-4.5"
          >
            <div className="bg-brand-tint text-brand-text group-hover:bg-brand group-hover:text-brand-contrast flex h-12 w-12 items-center justify-center rounded-full transition-colors md:h-10 md:w-10 lg:h-11 lg:w-11">
              <Icon className="h-6 w-6 md:h-5 md:w-5" />
            </div>
            <span className="text-ink text-center text-sm font-bold md:text-[13px]">
              {action.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
