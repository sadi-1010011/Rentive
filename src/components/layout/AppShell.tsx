import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DemoBanner } from '@/components/shared';
import { ToastContainer } from '@/components/ui';
import { ROUTES } from '@/constants';
import { useToastStore } from '@/hooks/useToast';
import { pageTransitionVariants } from '@/lib/motion';
import { useAppStore } from '@/store/useAppStore';
import { DesktopSidebar } from './DesktopSidebar';
import { MobileFloatingDock } from './MobileFloatingDock';
import { MobileHeader } from './MobileHeader';
import { QuickActionModal } from './QuickActionModal';
import { WorkspaceMenuModal } from './WorkspaceMenuModal';

interface AppShellProps {
  unreadCount: number;
  onLogout: () => void;
  children: React.ReactNode;
}

function triggerHaptic(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(8);
    } catch {
      // Ignore unsupported haptic environments
    }
  }
}

export function AppShell({ unreadCount, onLogout, children }: AppShellProps) {
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showMobileQuickAdd, setShowMobileQuickAdd] = useState(false);
  const [isMobileDockCompact, setIsMobileDockCompact] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, isMobileDockHidden } = useAppStore();
  const { toasts, dismissToast } = useToastStore();

  const handleExitDemoToSignup = async () => {
    await onLogout();
    navigate(ROUTES.SIGNUP);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let lastY = window.scrollY;
    const onScroll = () => {
      if (window.innerWidth >= 768) return;
      const currY = window.scrollY;
      const delta = currY - lastY;
      if (currY < 32) {
        setIsMobileDockCompact(false);
      } else if (delta > 8 && currY > 64) {
        setIsMobileDockCompact(true);
      } else if (delta < -6) {
        setIsMobileDockCompact(false);
      }
      lastY = currY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setIsMobileDockCompact(false);
  }, [location.pathname]);

  const currentPath = location.pathname;
  const isRouteActive = (path: string) => {
    if (path === ROUTES.DASHBOARD && currentPath === ROUTES.DASHBOARD) return true;
    if (path !== ROUTES.DASHBOARD && currentPath.startsWith(path)) return true;
    return false;
  };

  const isMobileMoreActive =
    isRouteActive(ROUTES.CUSTOMERS) ||
    isRouteActive(ROUTES.CALENDAR) ||
    isRouteActive(ROUTES.ANALYTICS) ||
    isRouteActive(ROUTES.CATEGORIES) ||
    isRouteActive(ROUTES.PROFILE);

  const hideMobileDock = currentPath.startsWith('/inventory/asset/') || isMobileDockHidden;

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-canvas text-ink flex min-h-screen flex-col font-sans transition-colors duration-200 md:flex-row">
        <DesktopSidebar
          user={user}
          unreadCount={unreadCount}
          isRouteActive={isRouteActive}
          onLogout={onLogout}
        />

        <main className="mx-auto min-h-screen w-full min-w-0 max-w-7xl flex-1 px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:px-5 md:py-5 md:pb-6 lg:px-7 lg:py-6 xl:px-8">
          <MobileHeader user={user} unreadCount={unreadCount} />
          {user?.isDemo && <DemoBanner onCreateAccount={handleExitDemoToSignup} />}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              variants={pageTransitionVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {!hideMobileDock && (
          <MobileFloatingDock
            isCompact={isMobileDockCompact}
            isQuickAddOpen={showMobileQuickAdd}
            isMoreActive={isMobileMoreActive}
            isRouteActive={isRouteActive}
            onToggleQuickAdd={() => setShowMobileQuickAdd((prev) => !prev)}
            onOpenMoreMenu={() => setShowMobileMenu(true)}
            onTriggerHaptic={triggerHaptic}
          />
        )}

        <QuickActionModal
          isOpen={showMobileQuickAdd}
          onClose={() => setShowMobileQuickAdd(false)}
          onTriggerHaptic={triggerHaptic}
        />

        <WorkspaceMenuModal
          isOpen={showMobileMenu}
          onClose={() => setShowMobileMenu(false)}
          isRouteActive={isRouteActive}
          onTriggerHaptic={triggerHaptic}
        />

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}
