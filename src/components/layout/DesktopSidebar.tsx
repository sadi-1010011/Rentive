import { useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarCheck2,
  CalendarDays,
  FolderTree,
  LayoutGridIcon,
  LogOut,
  Package,
  Settings,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog, ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { SPRING_SNAPPY } from '@/lib/motion';
import { prefetchRoute } from '@/lib/routePrefetch';
import type { UserProfile } from '@/types';

interface DesktopSidebarProps {
  user: UserProfile | null;
  unreadCount: number;
  isRouteActive: (path: string) => boolean;
  onLogout: () => void;
}

const PRIMARY_NAV = [
  { id: 'dashboard', path: ROUTES.DASHBOARD, label: 'Dashboard', icon: LayoutGridIcon },
  { id: 'inventory', path: ROUTES.INVENTORY, label: 'Inventory', icon: Package },
  { id: 'bookings', path: ROUTES.BOOKINGS, label: 'Bookings', icon: CalendarCheck2 },
  { id: 'analytics', path: ROUTES.ANALYTICS, label: 'Analytics', icon: BarChart3 },
] as const;

export function DesktopSidebar({
  user,
  unreadCount,
  isRouteActive,
  onLogout,
}: DesktopSidebarProps) {
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const secondaryNav = [
    { id: 'customers', path: ROUTES.CUSTOMERS, label: 'Customers', icon: Users, badge: 0 },
    { id: 'maintenance', path: ROUTES.MAINTENANCE, label: 'Maintenance', icon: Wrench, badge: 0 },
    { id: 'categories', path: ROUTES.CATEGORIES, label: 'Categories', icon: FolderTree, badge: 0 },
    { id: 'calendar', path: ROUTES.CALENDAR, label: 'Calendar', icon: CalendarDays, badge: 0 },
    {
      id: 'notifications',
      path: ROUTES.NOTIFICATIONS,
      label: 'Notifications',
      icon: Bell,
      badge: unreadCount,
    },
    { id: 'settings', path: ROUTES.SETTINGS, label: 'Settings', icon: Settings, badge: 0 },
  ];

  return (
    <aside className="bg-surface-alt border-edge sticky top-0 hidden h-screen shrink-0 flex-col justify-between overflow-y-auto border-r md:flex md:w-52 md:p-3.5 lg:w-56 lg:p-4 xl:w-64 xl:p-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="Rentive logo"
              className="h-8 w-8 rounded-xl shadow-sm lg:h-9 lg:w-9"
            />
            <div>
              <h2 className="text-ink font-display text-lg font-bold tracking-tight lg:text-xl">
                Rentive
              </h2>
              <span className="text-ink-muted text-[9px] font-bold tracking-wider uppercase">
                Workspace Hub
              </span>
            </div>
          </div>
        </div>

        <nav className="space-y-0.5" aria-label="Main Navigation">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteActive(item.path);
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onMouseEnter={() => prefetchRoute(item.path)}
                onFocus={() => prefetchRoute(item.path)}
                onPointerDown={() => prefetchRoute(item.path)}
                onClick={() => navigate(item.path)}
                className={`relative flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-semibold tracking-wide transition-colors duration-150 lg:px-3.5 lg:text-sm ${
                  isActive
                    ? 'text-brand-text'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebarActivePill"
                    transition={SPRING_SNAPPY}
                    className="bg-brand-tint border-brand/20 absolute inset-0 rounded-xl border"
                  />
                )}
                <div className="relative z-10 flex min-w-0 items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 lg:h-4.5 lg:w-4.5 ${isActive ? 'text-brand-text' : 'text-ink-muted'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {isActive && (
                  <span className="bg-brand relative z-10 h-1.5 w-1.5 rounded-full" />
                )}
              </button>
            );
          })}
          <div className="border-edge mt-3 space-y-0.5 border-t pt-3">
            {secondaryNav.map((item) => {
              const Icon = item.icon;
              const isActive = isRouteActive(item.path);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onMouseEnter={() => prefetchRoute(item.path)}
                  onFocus={() => prefetchRoute(item.path)}
                  onPointerDown={() => prefetchRoute(item.path)}
                  onClick={() => navigate(item.path)}
                  className={`relative flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-semibold tracking-wide transition-colors duration-150 lg:px-3.5 lg:text-sm ${
                    isActive
                      ? 'text-brand-text'
                      : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebarActivePill"
                      transition={SPRING_SNAPPY}
                      className="bg-brand-tint border-brand/20 absolute inset-0 rounded-xl border"
                    />
                  )}
                  <div className="relative z-10 flex min-w-0 items-center gap-3">
                    <Icon
                      className={`h-4 w-4 shrink-0 lg:h-4.5 lg:w-4.5 ${isActive ? 'text-brand-text' : 'text-ink-muted'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge > 0 ? (
                    <span className="bg-danger text-danger-contrast relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-bold">
                      {item.badge}
                    </span>
                  ) : isActive ? (
                    <span className="bg-brand relative z-10 h-1.5 w-1.5 rounded-full" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
      
      <div className="space-y-2.5">
        <ThemeSwitcher
          compact
          iconOnlyBelowXl
          layoutId="sidebarThemeSwitcher"
          className="w-full"
        />
        <div className="bg-surface hover:bg-surface-muted border-edge group relative flex w-full items-center rounded-xl border shadow-sm transition-colors">
          <button
            type="button"
            onMouseEnter={() => prefetchRoute(ROUTES.PROFILE)}
            onFocus={() => prefetchRoute(ROUTES.PROFILE)}
            onPointerDown={() => prefetchRoute(ROUTES.PROFILE)}
            onClick={() => navigate(ROUTES.PROFILE)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl p-2.5 text-left transition-[padding] duration-150 group-focus-within:pr-11 group-hover:pr-11 lg:p-3 [@media(hover:none)]:pr-11"
          >
            <div className="bg-surface-subtle text-ink flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold shadow-inner lg:h-9 lg:w-9">
              {user?.avatar ? (
                <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <User className="text-ink-faint h-4.5 w-4.5" />
              )}
            </div>
            <div className="min-w-0">
              <h4 className="text-ink truncate text-xs font-bold">
                {user?.businessName || 'Rentive'}
              </h4>
              <span className="text-ink-muted text-[10px]">Account Active</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            aria-label="Log out"
            title="Log out"
            className="text-ink-muted hover:text-danger bg-surface-muted hover:bg-danger-tint focus-visible:ring-focus pointer-events-none absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg opacity-0 transition-all duration-150 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          onLogout();
        }}
        title="Log out?"
        message="You will need to sign in again to access your workspace."
        confirmLabel="Log out"
        variant="danger"
      />
    </aside>
  );
}
