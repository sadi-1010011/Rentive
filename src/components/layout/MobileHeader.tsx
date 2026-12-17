import { Bell, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants';
import type { UserProfile } from '@/types';

interface MobileHeaderProps {
  user: UserProfile | null;
  unreadCount: number;
}

export function MobileHeader({ user, unreadCount }: MobileHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className="bg-canvas/90 border-edge sticky top-0 z-30 -mx-4 mb-5 flex items-center justify-between border-b px-4 py-3 backdrop-blur-md md:hidden">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={() => navigate(ROUTES.PROFILE)}
          className="bg-surface border-edge dark:hover:bg-surface-muted flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border shadow-sm hover:bg-gray-50"
          aria-label="Profile"
        >
          {user?.avatar ? (
            <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
          ) : (
            <User className="text-ink-faint h-5 w-5" />
          )}
        </button>
        <h1 className="text-ink truncate font-sans text-lg font-bold">
          {user?.businessName || 'Rentive'}
        </h1>
      </div>
      <button
        type="button"
        onClick={() => navigate(ROUTES.NOTIFICATIONS)}
        className="bg-surface border-edge hover:bg-surface-muted text-brand relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border shadow-sm transition-all"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="dark:border-surface absolute top-2 right-2 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-600" />
        )}
      </button>
    </div>
  );
}
