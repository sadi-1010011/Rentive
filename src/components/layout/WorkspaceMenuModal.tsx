import { BarChart3, CalendarDays, FolderTree, Sparkles, User, Users, Wrench } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Modal, ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { prefetchRoute } from '@/lib/routePrefetch';

interface WorkspaceMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  isRouteActive: (path: string) => boolean;
  onTriggerHaptic: () => void;
}

const WORKSPACE_ITEMS = [
  {
    id: 'customers',
    path: ROUTES.CUSTOMERS,
    label: 'Customers',
    desc: 'Clients & KYC',
    icon: Users,
  },
  {
    id: 'maintenance',
    path: ROUTES.MAINTENANCE,
    label: 'Maintenance',
    desc: 'Service queue',
    icon: Wrench,
  },
  {
    id: 'calendar',
    path: ROUTES.CALENDAR,
    label: 'Calendar',
    desc: 'Handovers & returns',
    icon: CalendarDays,
  },
  {
    id: 'analytics',
    path: ROUTES.ANALYTICS,
    label: 'Analytics',
    desc: 'Profit & yield',
    icon: BarChart3,
  },
  {
    id: 'categories',
    path: ROUTES.CATEGORIES,
    label: 'Categories',
    desc: 'Fleet groups',
    icon: FolderTree,
  },
  {
    id: 'profile',
    path: ROUTES.PROFILE,
    label: 'Profile',
    desc: 'Store & currency',
    icon: User,
  },
] as const;

export function WorkspaceMenuModal({
  isOpen,
  onClose,
  isRouteActive,
  onTriggerHaptic,
}: WorkspaceMenuModalProps) {
  const navigate = useNavigate();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Workspace"
      subtitle="Explore tools & appearance"
      size="sm"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          {WORKSPACE_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteActive(item.path);
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onPointerDown={() => prefetchRoute(item.path)}
                onMouseEnter={() => prefetchRoute(item.path)}
                onFocus={() => prefetchRoute(item.path)}
                onClick={() => {
                  onTriggerHaptic();
                  onClose();
                  navigate(item.path);
                }}
                className={`flex cursor-pointer flex-col items-start gap-2.5 rounded-2xl border p-3.5 text-left transition-colors ${
                  isActive
                    ? 'bg-brand-tint border-brand/25 dark:border-brand-accent/40 text-brand'
                    : 'bg-surface-field border-edge text-ink hover:bg-surface-muted dark:hover:bg-surface-subtle'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <div className="bg-surface border-edge text-brand flex h-9 w-9 items-center justify-center rounded-xl border">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  {isActive && <Sparkles className="text-brand h-3.5 w-3.5" />}
                </div>
                <div>
                  <span className="text-ink block text-sm font-bold">{item.label}</span>
                  <span className="text-ink-muted text-[11px]">{item.desc}</span>
                </div>
              </motion.button>
            );
          })}
        </div>
        <div className="border-edge border-t pt-3">
          <p className="text-ink-muted mb-2 text-[11px] font-bold tracking-wider uppercase">
            Appearance
          </p>
          <ThemeSwitcher layoutId="mobileMoreThemeSwitcher" />
        </div>
      </div>
    </Modal>
  );
}
