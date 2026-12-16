/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from './lib/supabase';
import {
  Package,
  FolderTree,
  CalendarCheck2,
  CalendarDays,
  BarChart3,
  KeyRound,
  Bell,
  LayoutGridIcon,
  User
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from './lib/api';

import Splash from './components/Splash';
import Auth from './components/Auth';
import Onboarding from './components/Onboarding';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import AssetDetails from './components/AssetDetails';
import Categories from './components/Categories';
import Bookings from './components/Bookings';
import Analytics from './components/Analytics';
import Profile from './components/Profile';
import Notifications from './components/Notifications';
import CalendarView from './components/CalendarView';
import { useAppStore } from './store/useAppStore';
import { ToastContainer } from './components/ui';
import { useToastStore } from './hooks/useToast';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { user, setUser } = useAppStore();
  const { toasts, dismissToast } = useToastStore();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unreadCount'],
    queryFn: async () => {
      const { data } = await api.get('/notifications');
      return Array.isArray(data) ? data.filter((n: any) => !n.is_read).length : 0;
    },
    enabled: Boolean(isAuthenticated && user?.hasCompletedOnboarding),
  });

  useEffect(() => {
    const loadProfile = async (session: any) => {
      if (!session?.user) {
        setIsAuthenticated(false);
        setUser(null);
        return;
      }
      
      try {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();

        if (error && error.code !== 'PGRST116') {
           console.error('Error loading profile:', error);
        }

        let prefs = {
          smsAlerts: true,
          emailAlerts: true,
          lowInventory: true,
          weeklyReports: false
        };
        if (profile?.preferences) {
          try {
            prefs = typeof profile.preferences === 'string' ? JSON.parse(profile.preferences) : profile.preferences;
          } catch (e) {
            console.warn('Failed to parse profile preferences:', e);
          }
        }

        setUser({
          id: session.user.id,
          name: profile?.full_name || session.user.user_metadata?.full_name || 'User',
          email: session.user.email,
          businessName: profile?.business_name || '',
          avatar: profile?.avatar_url || '',
          hasCompletedOnboarding: profile?.onboarding_completed || false,
          businessType: profile?.industry || '',
          currency: profile?.currency || 'INR',
          timezone: profile?.timezone || 'PST',
          phone: profile?.phone || '',
          notifications: prefs,
        });
        setIsAuthenticated(true);
      } catch (err) {
        console.error('Unexpected error loading profile:', err);
        // Fallback for new users
        setUser({
          id: session.user.id,
          name: session.user.user_metadata?.full_name || 'User',
          email: session.user.email,
          businessName: '',
          avatar: '',
          hasCompletedOnboarding: false,
          businessType: '',
          currency: 'INR',
          timezone: 'PST',
          phone: '',
          notifications: {
            smsAlerts: true,
            emailAlerts: true,
            lowInventory: true,
            weeklyReports: false
          }
        });
        setIsAuthenticated(true);
      }
    };

    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        loadProfile(session);
      } else {
        setIsAuthenticated(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      loadProfile(session);
    });

    return () => subscription.unsubscribe();
  }, [setUser]);

  if (showSplash) {
    return <Splash onComplete={() => setShowSplash(false)} />;
  }

  if (isAuthenticated === null || (isAuthenticated && !user)) {
    return <div className="min-h-screen bg-[#faf9f6] flex items-center justify-center">Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Auth onLogin={() => setIsAuthenticated(true)} />;
  }
  
  if (isAuthenticated && user && !user.hasCompletedOnboarding) {
    return <Onboarding />;
  }

  const menuItems = [
    { id: 'dashboard', path: '/', label: 'Dashboard', icon: LayoutGridIcon },
    { id: 'inventory', path: '/inventory', label: 'Inventory', icon: Package },
    { id: 'bookings', path: '/bookings', label: 'Bookings', icon: CalendarCheck2 },
    { id: 'analytics', path: '/analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const secondaryMenuItems = [
    { id: 'categories', path: '/categories', label: 'Categories', icon: FolderTree },
    { id: 'calendar', path: '/calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'notifications', path: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
  ];

  const currentPath = location.pathname;
  const getIsActive = (path: string) => {
    if (path === '/' && currentPath === '/') return true;
    if (path !== '/' && currentPath.startsWith(path)) return true;
    return false;
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#1a1c1a] font-sans flex flex-col md:flex-row">

      {/* Premium Desktop Sidebar Navigation */}
      <aside className="w-64 bg-[#faf9f6] border-r border-[#efeeeb] flex-col justify-between hidden md:flex h-screen sticky top-0 p-6">
        <div className="space-y-8">
          {/* Logo Frame */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm border border-[#e3e2e0]">
                <KeyRound className="text-[#d4af37] w-5 h-5 stroke-[1.5]" />
              </div>
              <div>
                <h2 className="font-sans text-xl font-bold tracking-tight text-[#1a1c1a]">Rentive</h2>
                <span className="text-[9px] text-[#7f7663] uppercase tracking-wider font-bold">Workspace Hub</span>
              </div>
            </div>
          </div>

          {/* Nav links */}
          <nav className="space-y-1">
            {menuItems.map(item => {
              const Icon = item.icon;
              const isActive = getIsActive(item.path);
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.path)}
                  className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-sm font-semibold tracking-wide transition-all duration-150 cursor-pointer ${isActive
                    ? 'bg-white text-[#735c00] shadow-sm border border-[#efeeeb]'
                    : 'text-[#4d4635] hover:bg-white/50 hover:text-[#1a1c1a]'
                    }`}
                >
                  <div className="flex items-center gap-3.5">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#d4af37]' : 'text-[#7f7663]'}`} />
                    <span>{item.label}</span>
                  </div>
                  {isActive && <span className="w-1.5 h-1.5 bg-[#d4af37] rounded-full" />}
                </button>
              );
            })}
            <div className="pt-4 mt-4 border-t border-[#efeeeb] space-y-1">
              {secondaryMenuItems.map(item => {
                const Icon = item.icon;
                const isActive = getIsActive(item.path);
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(item.path)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold tracking-wide transition-all duration-150 cursor-pointer ${isActive
                      ? 'bg-white text-[#735c00] shadow-sm border border-[#efeeeb]'
                      : 'text-[#4d4635] hover:bg-white/50 hover:text-[#1a1c1a]'
                      }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <Icon className={`w-4.5 h-4.5 ${isActive ? 'text-[#d4af37]' : 'text-[#7f7663]'}`} />
                      <span>{item.label}</span>
                    </div>
                    {item.badge ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-red-600 text-white">{item.badge}</span>
                    ) : isActive ? (
                      <span className="w-1.5 h-1.5 bg-[#d4af37] rounded-full" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Desktop Footer Card */}
        <button
          onClick={() => navigate('/profile')}
          className="p-4 rounded-xl bg-white hover:bg-[#f4f3f1] border border-[#efeeeb] flex items-center gap-3 shadow-sm cursor-pointer text-left transition-colors w-full"
        >
          <div className="w-9 h-9 rounded-full bg-[#efeeeb] text-[#1a1c1a] font-bold text-xs flex items-center justify-center shadow-inner overflow-hidden">
            {user?.avatar ? (
              <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <User className="w-5 h-5 text-[#a39d91]" />
            )}
          </div>
          <div>
            <h4 className="font-bold text-xs text-[#1a1c1a]">{user?.businessName || 'Rentive'}</h4>
            <span className="text-[10px] text-gray-400">Account Active</span>
          </div>
        </button>
      </aside>

      {/* Main Content Area Container */}
      <main className="flex-1 min-h-screen px-4 py-5 md:p-8 pb-24 md:pb-8 max-w-6xl mx-auto w-full">

        {/* Mobile Header Title */}
        <div className="md:hidden flex justify-between items-center pb-4 mb-6 border-b border-[#efeeeb]">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/profile')}
              className="w-10 h-10 flex items-center justify-center bg-white border border-[#efeeeb] rounded-full cursor-pointer hover:bg-gray-50 shadow-sm overflow-hidden"
            >
              {user?.avatar ? (
                <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <User className="w-5 h-5 text-[#a39d91]" />
              )}
            </button>
            <h1 className="font-sans text-lg font-bold text-[#1a1c1a]">{user?.businessName || 'Rentive'}</h1>
          </div>
          <button
            onClick={() => navigate('/notifications')}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-[#efeeeb] hover:bg-[#e9e8e5] text-[#735c00] transition-all relative"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-600 rounded-full border-2 border-white" />
            )}
          </button>
        </div>

        {/* Dynamic Screen Injector */}
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/inventory/asset/:assetId" element={<AssetDetails />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/profile" element={<Profile onLogout={async () => {
            await supabase.auth.signOut();
            setIsAuthenticated(false);
            setUser(null);
          }} />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/calendar" element={<CalendarView />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </main>

      {/* Tactile Glass-morphism Mobile Bottom Dock Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-white/95 backdrop-blur-md border-t border-[#efeeeb] flex justify-around p-2.5 z-40 rounded-t-2xl shadow-lg">
        {menuItems.map(item => {
          const Icon = item.icon;
          const isActive = getIsActive(item.path);
          return (
            <button
              key={item.id}
              onClick={() => navigate(item.path)}
              className="flex flex-col items-center gap-1 py-1 px-3 transition-colors cursor-pointer"
            >
              <Icon className={`w-5.5 h-5.5 ${isActive ? 'text-[#735c00] scale-105' : 'text-[#7f7663]'}`} />
              <span className={`text-[9px] font-bold uppercase tracking-wider ${isActive ? 'text-[#735c00]' : 'text-[#7f7663]'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
      {/* Global Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
