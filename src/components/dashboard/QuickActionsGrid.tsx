import { motion } from 'motion/react';
import { FileSearch, Plus, QrCode, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants';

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
      onClick: () => navigate(`${ROUTES.BOOKINGS}?openWizard=true`),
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
      onClick: () => navigate(`${ROUTES.BOOKINGS}?openCustomerForm=true`),
    },
    {
      id: 'check-availability',
      label: 'Check Availability',
      icon: FileSearch,
      onClick: () => navigate(`${ROUTES.INVENTORY}?statusFilter=Available&checkAvailability=true`),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4 md:gap-4">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <motion.button
            key={action.id}
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={action.onClick}
            className="bg-surface group border-edge flex min-h-28 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border p-5 shadow-sm transition-shadow hover:shadow-md md:p-6"
          >
            <div className="bg-brand-tint text-brand group-hover:bg-brand flex h-12 w-12 items-center justify-center rounded-full transition-colors group-hover:text-white dark:group-hover:text-[#111111]">
              <Icon className="h-6 w-6" />
            </div>
            <span className="text-ink text-center text-sm font-bold">{action.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
