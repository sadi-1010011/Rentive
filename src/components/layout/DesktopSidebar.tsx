import {
  BarChart3,
  Bell,
  CalendarCheck2,
  CalendarDays,
  FolderTree,
  KeyRound,
  LayoutGridIcon,
  Package,
  User,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { SPRING_SNAPPY } from '@/lib/motion';
import type { UserProfile } from '@/types';

interface DesktopSidebarProps {
  user: UserProfile | null;
  unreadCount: number;
  isRouteActive: (path: string) => boolean;
}

const PRIMARY_NAV = [
  { id: 'dashboard', path: ROUTES.DASHBOARD, label: 'Dashboard', icon: LayoutGridIcon },
  { id: 'inventory', path: ROUTES.INVENTORY, label: 'Inventory', icon: Package },
  { id: 'bookings', path: ROUTES.BOOKINGS, label: 'Bookings', icon: CalendarCheck2 },
  { id: 'analytics', path: ROUTES.ANALYTICS, label: 'Analytics', icon: BarChart3 },
] as const;

export function DesktopSidebar({ user, unreadCount, isRouteActive }: DesktopSidebarProps) {
  const navigate = useNavigate();

  const secondaryNav = [
    { id: 'categories', path: ROUTES.CATEGORIES, label: 'Categories', icon: FolderTree, badge: 0 },
    { id: 'calendar', path: ROUTES.CALENDAR, label: 'Calendar', icon: CalendarDays, badge: 0 },
    {
      id: 'notifications',
      path: ROUTES.NOTIFICATIONS,
      label: 'Notifications',
      icon: Bell,
      badge: unreadCount,
    },
  ];

  return (
    <aside className="bg-surface-alt border-edge sticky top-0 hidden h-screen w-64 flex-col justify-between border-r p-6 md:flex">
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-surface border-edge flex h-10 w-10 items-center justify-center rounded-full border shadow-sm">
              <KeyRound className="text-brand-accent h-5 w-5 stroke-[1.5]" />
            </div>
            <div>
              <h2 className="text-ink font-sans text-xl font-bold tracking-tight">Rentive</h2>
              <span className="text-ink-muted text-[9px] font-bold tracking-wider uppercase">
                Workspace Hub
              </span>
            </div>
          </div>
        </div>

        <nav className="space-y-1" aria-label="Main Navigation">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteActive(item.path);
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigate(item.path)}
                className={`relative flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-3.5 text-sm font-semibold tracking-wide transition-colors duration-150 ${
                  isActive
                    ? 'text-brand'
                    : 'text-ink-secondary dark:hover:bg-surface-muted hover:text-ink hover:bg-white/60'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebarActivePill"
                    transition={SPRING_SNAPPY}
                    className="bg-surface border-edge absolute inset-0 rounded-xl border shadow-sm"
                  />
                )}
                <div className="relative z-10 flex items-center gap-3.5">
                  <Icon
                    className={`h-5 w-5 ${isActive ? 'text-brand-accent' : 'text-ink-muted'}`}
                  />
                  <span>{item.label}</span>
                </div>
                {isActive && (
                  <span className="bg-brand-accent relative z-10 h-1.5 w-1.5 rounded-full" />
                )}
              </button>
            );
          })}
          <div className="border-edge mt-4 space-y-1 border-t pt-4">
            {secondaryNav.map((item) => {
              const Icon = item.icon;
              const isActive = isRouteActive(item.path);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigate(item.path)}
                  className={`relative flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold tracking-wide transition-colors duration-150 ${
                    isActive
                      ? 'text-brand'
                      : 'text-ink-secondary dark:hover:bg-surface-muted hover:text-ink hover:bg-white/60'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebarActivePill"
                      transition={SPRING_SNAPPY}
                      className="bg-surface border-edge absolute inset-0 rounded-xl border shadow-sm"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-3.5">
                    <Icon
                      className={`h-4.5 w-4.5 ${isActive ? 'text-brand-accent' : 'text-ink-muted'}`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.badge > 0 ? (
                    <span className="relative z-10 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  ) : isActive ? (
                    <span className="bg-brand-accent relative z-10 h-1.5 w-1.5 rounded-full" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      <div className="space-y-3">
        <ThemeSwitcher compact layoutId="sidebarThemeSwitcher" />
        <button
          type="button"
          onClick={() => navigate(ROUTES.PROFILE)}
          className="bg-surface hover:bg-surface-muted border-edge flex w-full cursor-pointer items-center gap-3 rounded-xl border p-4 text-left shadow-sm transition-colors"
        >
          <div className="bg-surface-subtle text-ink flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-xs font-bold shadow-inner">
            {user?.avatar ? (
              <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              <User className="text-ink-faint h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <h4 className="text-ink truncate text-xs font-bold">
              {user?.businessName || 'Rentive'}
            </h4>
            <span className="dark:text-ink-muted text-[10px] text-gray-400">Account Active</span>
          </div>
        </button>
      </div>
    </aside>
  );
}
