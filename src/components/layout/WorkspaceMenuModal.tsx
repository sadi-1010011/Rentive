import {
  BarChart3,
  CalendarDays,
  FolderTree,
  Settings,
  Sparkles,
  User,
  Users,
  Wrench,
} from 'lucide-react';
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
    desc: 'Account & operator',
    icon: User,
  },
  {
    id: 'settings',
    path: ROUTES.SETTINGS,
    label: 'Settings',
    desc: 'Theme, GST & plan',
    icon: Settings,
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
                className={`flex cursor-pointer gap-2.5 rounded-2xl border p-3.5 text-left transition-colors ${
                  item.id === 'settings' ? 'col-span-2 flex-row items-center' : 'flex-col items-start'
                } ${
                  isActive
                    ? 'bg-brand-tint border-brand/30 text-brand-text'
                    : 'bg-surface-field border-edge text-ink hover:bg-surface-muted'
                }`}
              >
                <div
                  className={`flex items-center justify-between ${
                    item.id === 'settings' ? 'shrink-0' : 'w-full'
                  }`}
                >
                  <div className="bg-surface border-edge text-brand-text flex h-9 w-9 items-center justify-center rounded-xl border">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  {item.id !== 'settings' && isActive && (
                    <Sparkles className="text-brand-text h-3.5 w-3.5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-ink block text-sm font-bold">{item.label}</span>
                  <span className="text-ink-muted block truncate text-[11px]">{item.desc}</span>
                </div>
                {item.id === 'settings' && isActive && (
                  <Sparkles className="text-brand-text h-3.5 w-3.5 shrink-0" />
                )}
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
