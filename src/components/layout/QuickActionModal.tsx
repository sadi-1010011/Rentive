import { CalendarCheck2, FileSearch, Package, UserPlus } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui';
import { ROUTES } from '@/constants';
import { toast } from '@/hooks/useToast';
import { DEMO_READ_ONLY_MESSAGE, isDemoSessionActive } from '@/lib/demoSession';

interface QuickActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerHaptic: () => void;
}

const QUICK_ACTIONS = [
  {
    id: 'new-booking',
    label: 'New Booking',
    desc: 'Reserve equipment',
    icon: CalendarCheck2,
    path: `${ROUTES.BOOKINGS}?openWizard=true`,
    accent: true,
  },
  {
    id: 'add-asset',
    label: 'Add Asset',
    desc: 'Expand inventory',
    icon: Package,
    path: `${ROUTES.INVENTORY}?openAddForm=true`,
    accent: false,
  },
  {
    id: 'check-stock',
    label: 'Check Stock',
    desc: 'Filter by dates',
    icon: FileSearch,
    path: `${ROUTES.INVENTORY}?statusFilter=Available&checkAvailability=true`,
    accent: false,
  },
  {
    id: 'register-client',
    label: 'New Client',
    desc: 'Add customer',
    icon: UserPlus,
    path: `${ROUTES.CUSTOMERS}?openAddModal=true`,
    accent: false,
  },
] as const;

export function QuickActionModal({ isOpen, onClose, onTriggerHaptic }: QuickActionModalProps) {
  const navigate = useNavigate();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Quick Action"
      subtitle="Jump straight into a workflow"
      size="sm"
    >
      <div className="grid grid-cols-2 gap-3">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <motion.button
              key={action.id}
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                onTriggerHaptic();
                if (
                  isDemoSessionActive() &&
                  (action.id === 'new-booking' ||
                    action.id === 'add-asset' ||
                    action.id === 'register-client')
                ) {
                  onClose();
                  toast.info(DEMO_READ_ONLY_MESSAGE);
                  return;
                }
                onClose();
                navigate(
                  action.path,
                  action.id === 'new-booking'
                    ? { state: { openWizardRequest: Date.now() } }
                    : undefined,
                );
              }}
              className={`flex cursor-pointer flex-col items-start gap-2.5 rounded-2xl border p-4 text-left transition-colors ${
                action.accent
                  ? 'bg-brand-tint border-brand/30'
                  : 'bg-surface-field border-edge hover:bg-surface-muted'
              }`}
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  action.accent
                    ? 'bg-brand text-brand-contrast shadow-xs'
                    : 'bg-surface border-edge text-brand-text border'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <span className="text-ink block text-sm font-bold">{action.label}</span>
                <span className="text-ink-muted text-[11px]">{action.desc}</span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </Modal>
  );
}
