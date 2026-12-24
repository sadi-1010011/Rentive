import { CalendarCheck2, LayoutGridIcon, Menu, Package, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { SPRING_SNAPPY } from '@/lib/motion';
import { prefetchRoute } from '@/lib/routePrefetch';

interface MobileFloatingDockProps {
  isCompact: boolean;
  isQuickAddOpen: boolean;
  isMoreActive: boolean;
  isRouteActive: (path: string) => boolean;
  onToggleQuickAdd: () => void;
  onOpenMoreMenu: () => void;
  onTriggerHaptic: () => void;
}

const LEFT_TABS = [
  { id: 'dashboard', path: ROUTES.DASHBOARD, label: 'Home', icon: LayoutGridIcon },
  { id: 'inventory', path: ROUTES.INVENTORY, label: 'Stock', icon: Package },
] as const;

const RIGHT_TAB = {
  id: 'bookings',
  path: ROUTES.BOOKINGS,
  label: 'Bookings',
  icon: CalendarCheck2,
} as const;

export function MobileFloatingDock({
  isCompact,
  isQuickAddOpen,
  isMoreActive,
  isRouteActive,
  onToggleQuickAdd,
  onOpenMoreMenu,
  onTriggerHaptic,
}: MobileFloatingDockProps) {
  const navigate = useNavigate();
  const RightIcon = RIGHT_TAB.icon;
  const isRightActive = isRouteActive(RIGHT_TAB.path);

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden">
      <motion.nav
        aria-label="Mobile Navigation"
        initial={false}
        animate={{
          y: isCompact ? 6 : 0,
          scale: isCompact ? 0.96 : 1,
          opacity: isCompact ? 0.94 : 1,
        }}
        transition={SPRING_SNAPPY}
        className="border-edge-strong/60 bg-surface/85 dark:bg-surface/85 pointer-events-auto mx-auto grid max-w-md grid-cols-5 items-center gap-1 rounded-2xl border px-1.5 py-1.5 shadow-xl backdrop-blur-xl"
      >
        {LEFT_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = isRouteActive(item.path);
          return (
            <motion.button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              whileTap={{ scale: 0.9 }}
              transition={SPRING_SNAPPY}
              onPointerDown={() => prefetchRoute(item.path)}
              onFocus={() => prefetchRoute(item.path)}
              onClick={() => {
                onTriggerHaptic();
                navigate(item.path);
              }}
              aria-label={item.label}
              className="relative flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl px-0.5 py-1.5 transition-colors"
            >
              {isActive && (
                <motion.span
                  layoutId="mobileNavPill"
                  transition={SPRING_SNAPPY}
                  className="bg-brand-tint border-brand/20 dark:border-brand-accent/30 absolute inset-0 rounded-xl border"
                />
              )}
              <Icon
                className={`relative z-10 h-5 w-5 transition-colors ${isActive ? 'text-brand' : 'text-ink-muted'}`}
              />
              <motion.span
                initial={false}
                animate={{
                  opacity: isCompact ? 0 : 1,
                  height: isCompact ? 0 : 'auto',
                  marginTop: isCompact ? 0 : 3,
                }}
                transition={{ duration: 0.18 }}
                className={`relative z-10 max-w-full truncate overflow-hidden text-[10.5px] leading-none font-semibold whitespace-nowrap ${isActive ? 'text-brand' : 'text-ink-muted'}`}
              >
                {item.label}
              </motion.span>
            </motion.button>
          );
        })}

        <div className="flex items-center justify-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={SPRING_SNAPPY}
            onClick={() => {
              onTriggerHaptic();
              onToggleQuickAdd();
            }}
            aria-label="Quick Actions"
            aria-expanded={isQuickAddOpen}
            className="bg-brand hover:bg-brand-hover text-brand-contrast shadow-brand/25 flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl shadow-md transition-colors"
          >
            <motion.span
              animate={{ rotate: isQuickAddOpen ? 45 : 0 }}
              transition={SPRING_SNAPPY}
              className="flex items-center justify-center"
            >
              <Plus className="h-5.5 w-5.5 stroke-[2.25]" />
            </motion.span>
          </motion.button>
        </div>

        <motion.button
          type="button"
          aria-current={isRightActive ? 'page' : undefined}
          whileTap={{ scale: 0.9 }}
          transition={SPRING_SNAPPY}
          onPointerDown={() => prefetchRoute(RIGHT_TAB.path)}
          onFocus={() => prefetchRoute(RIGHT_TAB.path)}
          onClick={() => {
            onTriggerHaptic();
            navigate(RIGHT_TAB.path);
          }}
          aria-label={RIGHT_TAB.label}
          className="relative flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl px-0.5 py-1.5 transition-colors"
        >
          {isRightActive && (
            <motion.span
              layoutId="mobileNavPill"
              transition={SPRING_SNAPPY}
              className="bg-brand-tint border-brand/20 dark:border-brand-accent/30 absolute inset-0 rounded-xl border"
            />
          )}
          <RightIcon
            className={`relative z-10 h-5 w-5 transition-colors ${isRightActive ? 'text-brand' : 'text-ink-muted'}`}
          />
          <motion.span
            initial={false}
            animate={{
              opacity: isCompact ? 0 : 1,
              height: isCompact ? 0 : 'auto',
              marginTop: isCompact ? 0 : 3,
            }}
            transition={{ duration: 0.18 }}
            className={`relative z-10 max-w-full truncate overflow-hidden text-[10.5px] leading-none font-semibold whitespace-nowrap ${isRightActive ? 'text-brand' : 'text-ink-muted'}`}
          >
            {RIGHT_TAB.label}
          </motion.span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          transition={SPRING_SNAPPY}
          onClick={() => {
            onTriggerHaptic();
            onOpenMoreMenu();
          }}
          aria-label="More"
          className="relative flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl px-0.5 py-1.5 transition-colors"
        >
          {isMoreActive && (
            <motion.span
              layoutId="mobileNavPill"
              transition={SPRING_SNAPPY}
              className="bg-brand-tint border-brand/20 dark:border-brand-accent/30 absolute inset-0 rounded-xl border"
            />
          )}
          <Menu
            className={`relative z-10 h-5 w-5 transition-colors ${isMoreActive ? 'text-brand' : 'text-ink-muted'}`}
          />
          <motion.span
            initial={false}
            animate={{
              opacity: isCompact ? 0 : 1,
              height: isCompact ? 0 : 'auto',
              marginTop: isCompact ? 0 : 3,
            }}
            transition={{ duration: 0.18 }}
            className={`relative z-10 max-w-full truncate overflow-hidden text-[10.5px] leading-none font-semibold whitespace-nowrap ${isMoreActive ? 'text-brand' : 'text-ink-muted'}`}
          >
            More
          </motion.span>
        </motion.button>
      </motion.nav>
    </div>
  );
}
