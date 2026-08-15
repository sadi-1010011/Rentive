/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import aigamingLogo from './images/aigaming.png';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  CalendarCheck2,
  BarChart3,
  KeyRound,
  Compass,
  Bell,
  LayoutGridIcon
} from 'lucide-react';

// Domain collections
import type { Category, Asset, Booking, Customer } from '@/types';
import {
  INITIAL_CATEGORIES,
  INITIAL_ASSETS,
  INITIAL_BOOKINGS,
  INITIAL_CUSTOMERS
} from './data';

import Splash from './components/Splash';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import AssetDetails from './components/AssetDetails';
import Categories from './components/Categories';
import Bookings from './components/Bookings';
import Analytics from './components/Analytics';
import Profile from './components/Profile';
import Notifications from './components/Notifications';
import CalendarView from './components/CalendarView';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Navigation contextual parameters (sub-routing)
  const [subViewParams, setSubViewParams] = useState<any>(null);

  // Core Application Shared State Database
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [assets, setAssets] = useState<Asset[]>(INITIAL_ASSETS);
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);

  const getDateStr = (offsetDays: number) => {
    const d = new Date(Date.now() + offsetDays * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const getTodayStr = () => getDateStr(0);
  const getTomorrowStr = () => getDateStr(1);

  const [agendaItems, setAgendaItems] = useState([
    {
      id: 'agenda-1',
      time: '09:30 AM',
      date: getTodayStr(),
      type: 'SELF PICKUP',
      assetId: 'PS5-001',
      assetName: 'PlayStation 5 Console',
      renter: 'Marcus Chen',
      status: 'Ready',
      statusColor: 'bg-green-100 text-green-800',
      actionText: 'Complete Handover',
      actionCompletedText: 'Handover Completed',
      isCompleted: false,
    },
    {
      id: 'agenda-2',
      time: '11:15 AM',
      date: getTodayStr(),
      type: 'DELIVERY',
      assetId: 'CTR-001',
      assetName: 'DualSense Edge Controller',
      renter: 'Elena Rodriguez',
      status: 'Reserved',
      statusColor: 'bg-blue-100 text-blue-800',
      actionText: 'Prepare Handover',
      actionCompletedText: 'Handover Prepared',
      isCompleted: false,
    },
    {
      id: 'agenda-3',
      time: '04:30 PM',
      date: getTodayStr(),
      type: 'SELF PICKUP',
      assetId: 'CHR-044',
      assetName: 'Premium Gaming Chair',
      renter: 'David Wilson',
      status: 'In Transit',
      statusColor: 'bg-purple-100 text-purple-800',
      actionText: 'Inspect Return',
      actionCompletedText: 'Return Inspected',
      isCompleted: false,
    },
    {
      id: 'agenda-4',
      time: '10:00 AM',
      date: getTomorrowStr(),
      type: 'DELIVERY',
      assetId: 'MON-840',
      assetName: 'Curved Gaming Monitor',
      renter: 'Sarah Jenkins',
      status: 'Reserved',
      statusColor: 'bg-blue-100 text-blue-800',
      actionText: 'Prepare Handover',
      actionCompletedText: 'Handover Prepared',
      isCompleted: false,
    },
    {
      id: 'agenda-5',
      time: '01:00 PM',
      date: getDateStr(2),
      type: 'SELF PICKUP',
      assetId: 'AUD-001',
      assetName: 'Wireless Gaming Headset',
      renter: 'Michael Chang',
      status: 'Ready',
      statusColor: 'bg-green-100 text-green-800',
      actionText: 'Complete Handover',
      actionCompletedText: 'Handover Completed',
      isCompleted: false,
    },
    {
      id: 'agenda-6',
      time: '03:45 PM',
      date: getDateStr(2),
      type: 'DELIVERY',
      assetId: 'SIM-921',
      assetName: 'Racing Steering Wheel',
      renter: 'Eleanor Vance',
      status: 'Reserved',
      statusColor: 'bg-blue-100 text-blue-800',
      actionText: 'Prepare Handover',
      actionCompletedText: 'Handover Prepared',
      isCompleted: false,
    },
    {
      id: 'agenda-7',
      time: '10:30 AM',
      date: getDateStr(4),
      type: 'SELF PICKUP',
      assetId: 'PS5-002',
      assetName: 'PlayStation 5 Console',
      renter: 'Sarah Jenkins',
      status: 'In Transit',
      statusColor: 'bg-purple-100 text-purple-800',
      actionText: 'Inspect Return',
      actionCompletedText: 'Return Inspected',
      isCompleted: false,
    }
  ]);

  const handleAgendaAction = (itemId: string) => {
    setAgendaItems(prev => prev.map(item => {
      if (item.id === itemId) {
        return { ...item, isCompleted: !item.isCompleted };
      }
      return item;
    }));
  };

  // Dynamic Navigation trigger
  const navigateToTab = (tab: string, params: any = null) => {
    setActiveTab(tab);
    setSubViewParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // State mutation actions
  const handleAddAsset = (newAsset: Omit<Asset, 'id'> & { id?: string }) => {
    const assetId = newAsset.id || `CAM-${Math.floor(1000 + Math.random() * 9000)}`;
    const created: Asset = {
      ...newAsset,
      id: assetId,
      status: newAsset.status || 'Available',
      utilization: newAsset.utilization || 0,
      healthScore: newAsset.healthScore || 100
    };
    setAssets(prev => [created, ...prev]);
  };

  const handleDeleteAsset = (id: string) => {
    setAssets(prev => prev.filter(a => a.id !== id));
  };

  const handleEditAsset = (updated: Asset) => {
    setAssets(prev => prev.map(a => a.id === updated.id ? updated : a));
  };

  const handleAddBooking = (newBooking: Booking) => {
    setBookings(prev => [newBooking, ...prev]);
    // Also, mark the associated asset as 'Rented' if exists
    if (newBooking.assetId) {
      setAssets(prev => prev.map(a => {
        if (a.id === newBooking.assetId) {
          return { ...a, status: 'Rented' };
        }
        return a;
      }));
    }
    
    // If the booking is for today, add it to today's agenda
    const todayStr = getTodayStr();
    const d = new Date(newBooking.startDate);
    const bookingDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    
    if (bookingDateStr === todayStr) {
      const newAgenda = {
        id: `agenda-${Date.now()}`,
        time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        date: todayStr,
        type: newBooking.deliveryType === 'Delivery' ? 'DELIVERY' : 'SELF PICKUP',
        assetId: newBooking.rentedAssets?.[0]?.id || newBooking.assetId || '',
        assetName: newBooking.assetName,
        renter: newBooking.customerName,
        status: 'Ready',
        statusColor: 'bg-green-100 text-green-800',
        actionText: 'Complete Handover',
        actionCompletedText: 'Handover Completed',
        isCompleted: false,
      };
      setAgendaItems(prev => [newAgenda, ...prev]);
    }
  };

  const handleUpdateBookingStatus = (id: string, status: any) => {
    setBookings(prev => prev.map(b => b.id === id ? { ...b, status } : b));
  };

  const handleAddCategory = (newCat: Omit<Category, 'id'>) => {
    const id = newCat.title.toLowerCase().replace(/\s+/g, '-');
    setCategories(prev => [...prev, { ...newCat, id }]);
  };

  const handleEditCategory = (updatedCat: Category) => {
    setCategories(prev => prev.map(c => c.id === updatedCat.id ? updatedCat : c));
  };

  const handleDeleteCategory = (id: string) => {
    setCategories(prev => prev.filter(c => c.id !== id));
  };

  const handleAddCustomer = (newCust: Customer) => {
    setCustomers(prev => [newCust, ...prev]);
  };

  // Render correct component based on active navigation tab & sub-params
  const renderContent = () => {
    // If we have a view parameter for asset details, override tab view
    if (activeTab === 'inventory' && subViewParams?.viewAssetId) {
      return (
        <AssetDetails
          assetId={subViewParams.viewAssetId}
          assets={assets}
          onBack={() => navigateToTab('inventory')}
          onBookNow={(assetId) => navigateToTab('bookings', { openWizard: true, preselectedAssetId: assetId })}
        />
      );
    }

    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard
            onNavigate={navigateToTab}
            assets={assets}
            bookings={bookings}
            updateBookingStatus={handleUpdateBookingStatus}
            agendaItems={agendaItems}
            handleAgendaAction={handleAgendaAction}
          />
        );
      case 'inventory':
        return (
          <Inventory
            assets={assets}
            bookings={bookings}
            categories={categories}
            onAddAsset={handleAddAsset}
            onDeleteAsset={handleDeleteAsset}
            onEditAsset={handleEditAsset}
            onViewDetails={(id) => navigateToTab('inventory', { viewAssetId: id })}
            initialSubView={subViewParams}
            onManageCategories={() => navigateToTab('categories')}
          />
        );
      case 'categories':
        return (
          <Categories
            categories={categories}
            onAddCategory={handleAddCategory}
            onEditCategory={handleEditCategory}
            onDeleteCategory={handleDeleteCategory}
            onSelectCategory={(title) => navigateToTab('inventory', { selectedCategory: title })}
            onBack={() => navigateToTab('inventory')}
          />
        );
      case 'bookings':
        return (
          <Bookings
            bookings={bookings}
            customers={customers}
            assets={assets}
            onAddBooking={handleAddBooking}
            onAddCustomer={handleAddCustomer}
            initialSubView={subViewParams}
          />
        );
      case 'analytics':
        return <Analytics assets={assets} />;
      case 'profile':
        return <Profile onLogout={() => {
          setIsAuthenticated(false);
          setActiveTab('dashboard'); // Optional: reset tab on logout
        }} />;
      case 'notifications':
        return <Notifications onBack={() => navigateToTab('dashboard')} />;
      case 'calendar':
        return (
          <CalendarView
            agendaItems={agendaItems}
            handleAgendaAction={handleAgendaAction}
            onNavigate={navigateToTab}
          />
        );
      default:
        return (
          <Dashboard
            onNavigate={navigateToTab}
            assets={assets}
            bookings={bookings}
            updateBookingStatus={handleUpdateBookingStatus}
            agendaItems={agendaItems}
            handleAgendaAction={handleAgendaAction}
          />
        );
    }
  };

  if (showSplash) {
    return <Splash onComplete={() => setShowSplash(false)} />;
  }

  if (!isAuthenticated) {
    return <Auth onLogin={() => setIsAuthenticated(true)} />;
  }

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGridIcon },
    { id: 'inventory', label: 'Inventory', icon: Package },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck2 },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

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
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateToTab(item.id)}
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
          </nav>
        </div>

        {/* Desktop Footer Card */}
        <button
          onClick={() => navigateToTab('profile')}
          className="p-4 rounded-xl bg-white hover:bg-[#f4f3f1] border border-[#efeeeb] flex items-center gap-3 shadow-sm cursor-pointer text-left transition-colors w-full"
        >
          <div className="w-9 h-9 rounded-full bg-[#efeeeb] text-[#1a1c1a] font-bold text-xs flex items-center justify-center shadow-inner">
            <img
              src={aigamingLogo}
              alt="Profile"
              className="w-10 h-10 rounded-full object-cover shadow-sm border border-[#efeeeb] p-1"
            />
          </div>
          <div>
            <h4 className="font-bold text-xs text-[#1a1c1a]">AI Gaming</h4>
            <span className="text-[10px] text-gray-400">Account Active</span>
          </div>
        </button>
      </aside>

      {/* Main Content Area Container */}
      <main className="flex-1 min-h-screen px-4 py-6 md:p-8 max-w-6xl mx-auto w-full">

        {/* Mobile Header Title */}
        <div className="md:hidden flex justify-between items-center pb-4 mb-6 border-b border-[#efeeeb]">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigateToTab('profile')}
              className="text-[10px] text-[#7f7663] font-bold tracking-widest uppercase bg-white border border-[#efeeeb] rounded-full cursor-pointer hover:bg-gray-50 flex items-center gap-1.5"
            >
              <img
                src={aigamingLogo}
                alt="Profile"
                className="w-10 h-10 rounded-full object-cover shadow-sm border border-[#efeeeb] p-1"
              />
            </button>
            <h1 className="font-sans text-lg font-bold text-[#1a1c1a]">AI Gaming</h1>
          </div>
          <button
            onClick={() => navigateToTab('notifications')}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-[#efeeeb] hover:bg-[#e9e8e5] text-[#735c00] transition-all relative"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-600 rounded-full border-2 border-white" />
          </button>
        </div>

        {/* Dynamic Screen Injector */}
        {renderContent()}
      </main>

      {/* Tactile Glass-morphism Mobile Bottom Dock Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-white/95 backdrop-blur-md border-t border-[#efeeeb] flex justify-around p-2.5 z-40 rounded-t-2xl shadow-lg">
        {menuItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => navigateToTab(item.id)}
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
    </div>
  );
}
