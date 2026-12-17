import { create } from 'zustand';
import type { UserProfile } from '@/types';

export type User = UserProfile;

interface AppState {
  user: User | null;
  isMobileDockHidden: boolean;

  // Actions
  updateUser: (data: Partial<User>) => void;
  setUser: (user: User | null) => void;
  setMobileDockHidden: (hidden: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  isMobileDockHidden: false,

  updateUser: (data) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...data } : null,
    })),

  setUser: (user) => set({ user }),

  setMobileDockHidden: (hidden) => set({ isMobileDockHidden: hidden }),
}));
