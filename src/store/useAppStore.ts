import { create } from 'zustand';

export interface User {
  id: string;
  name: string;
  email: string;
  businessName: string;
  avatar: string;
  hasCompletedOnboarding: boolean;
  businessType?: string;
  currency?: string;
  timezone?: string;
  phone?: string;
  notifications?: {
    smsAlerts: boolean;
    emailAlerts: boolean;
    lowInventory: boolean;
    weeklyReports: boolean;
  };
}

interface AppState {
  user: User | null;
  
  // Actions˚
  updateUser: (data: Partial<User>) => void;
  setUser: (user: User | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,

  updateUser: (data) => 
    set((state) => ({ 
      user: state.user ? { ...state.user, ...data } : null 
    })),
    
  setUser: (user) => set({ user }),
}));
