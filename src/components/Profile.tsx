/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  User, 
  Settings, 
  BellRing, 
  Lock, 
  ShieldCheck, 
  KeyRound, 
  CheckCircle2, 
  Globe,
  Coins,
  LogOut
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { supabase } from '../lib/supabase';
import api from '../lib/api';

interface ProfileProps {
  onLogout?: () => void;
}

export default function Profile({ onLogout }: ProfileProps) {
  const { user, updateUser } = useAppStore();
  
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [company, setCompany] = useState(user?.businessName || '');
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [timezone, setTimezone] = useState(user?.timezone || 'PST');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar || '');
  const [notifications, setNotifications] = useState(user?.notifications || {
    smsAlerts: true,
    emailAlerts: true,
    lowInventory: true,
    weeklyReports: false
  });
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  React.useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
      setCompany(user.businessName || '');
      setCurrency(user.currency || 'INR');
      setTimezone(user.timezone || 'PST');
      setAvatarUrl(user.avatar || '');
      if (user.notifications) setNotifications(user.notifications);
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setStatus('loading');
    setErrorMessage('');

    try {
      await api.put('/auth/profile', {
        name,
        email,
        phone,
        company,
        currency,
        timezone,
        notifications,
        avatarUrl
      });
      
      await supabase.auth.refreshSession();

      updateUser({
        name,
        email,
        phone,
        businessName: company,
        currency,
        timezone,
        notifications,
        avatar: avatarUrl || undefined
      });
      
      setStatus('success');
      setTimeout(() => setStatus('idle'), 3000);
    } catch (error: any) {
      console.error("Error saving profile:", error);
      setStatus('error');
      setErrorMessage(error.response?.data?.error || "An unexpected error occurred while saving.");
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24 md:pb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header section */}
      <div className="flex flex-col gap-1 border-b border-[#f4f3f1] pb-4">
        <h1 className="text-2xl md:text-3xl font-black text-[#1a1c1a] tracking-tight">Global Workspace Hub</h1>
        <p className="text-[#a39d91] font-medium text-sm md:text-base">Configure your merchant profile and core business settings</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Card Summary */}
        <section className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm flex flex-col md:flex-row items-center gap-6">
          <div className="flex flex-col items-center gap-2">
            <div className="w-20 h-20 rounded-full bg-[#efeeeb] text-[#1a1c1a] flex items-center justify-center font-bold text-2xl border-4 border-[#fff8e7] shadow-sm overflow-hidden">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <User className="w-10 h-10 text-[#a39d91]" />
              )}
            </div>
            <input 
              type="text" 
              placeholder="Paste Image URL..."
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              className="w-32 px-2 py-1 rounded border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-[10px] text-center"
            />
          </div>
          <div className="text-center md:text-left space-y-1">
            <h2 className="text-xl font-bold text-[#1a1c1a]">{name}</h2>
            <p className="text-sm text-[#735c00] font-semibold flex items-center justify-center md:justify-start gap-1">
              <ShieldCheck className="w-4 h-4" /> Operations Director ({name.split(' ')[0]})
            </p>
            <p className="text-xs text-gray-400">Merchant Account ID: {user?.id ? `RNT-${user.id.substring(0, 6).toUpperCase()}` : 'RNT-902-11A'}</p>
          </div>
        </section>

        {/* Basic Details Form */}
        <section className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm space-y-4">
          <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold border-b border-[#f4f3f1] pb-2">
            Store Operator Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4d4635]">Full Name</label>
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4d4635]">Email Address</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled
                className="w-full px-4 py-3 rounded-xl border border-[#efeeeb] bg-gray-50 text-gray-500 cursor-not-allowed outline-none text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4d4635]">Phone Number</label>
              <input 
                type="tel" 
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4d4635]">Company Name</label>
              <input 
                type="text" 
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
              />
            </div>
          </div>
        </section>

        {/* Global Hub Preferences */}
        <section className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm space-y-4">
          <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold border-b border-[#f4f3f1] pb-2">
            Rental Preferences
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-[#4d4635] flex items-center gap-1">
                <Coins className="w-4 h-4 text-[#735c00]" /> Currency Module
              </label>
              <select 
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] text-sm bg-white focus:ring-1 focus:border-[#735c00]"
              >
                <option value="INR">INR (₹) - Indian Rupee</option>
                <option value="EUR">EUR (€) - Euro</option>
                <option value="GBP">GBP (£) - British Pound</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className=" text-xs font-bold uppercase tracking-wider text-[#4d4635] flex items-center gap-1">
                <Globe className="w-4 h-4 text-[#735c00]" /> Timezone Location
              </label>
              <select 
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] text-sm bg-white focus:ring-1 focus:border-[#735c00]"
              >
                <option value="PST">PST - Los Angeles (UTC -8)</option>
                <option value="EST">EST - New York (UTC -5)</option>
                <option value="GMT">GMT - London (UTC +0)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Notification Defaults toggles */}
        <section className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-[#f4f3f1] pb-2">
            <BellRing className="text-[#735c00] w-5 h-5" />
            <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">
              Dispatch Notification Alerts
            </h3>
          </div>
          <div className="space-y-3">
            <label className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <span className="font-semibold text-sm text-[#1a1c1a] block">SMS Handover Reminders</span>
                <span className="text-xs text-gray-400">Notify renters automatically 2 hours prior to checkout</span>
              </div>
              <input 
                type="checkbox" 
                checked={notifications.smsAlerts}
                onChange={(e) => setNotifications(prev => ({ ...prev, smsAlerts: e.target.checked }))}
                className="w-5 h-5 accent-[#735c00] rounded focus:ring-[#735c00]"
              />
            </label>

            <label className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <span className="font-semibold text-sm text-[#1a1c1a] block">Daily Activity digest</span>
                <span className="text-xs text-gray-400">Receive comprehensive morning agendas via email</span>
              </div>
              <input 
                type="checkbox" 
                checked={notifications.emailAlerts}
                onChange={(e) => setNotifications(prev => ({ ...prev, emailAlerts: e.target.checked }))}
                className="w-5 h-5 accent-[#735c00] rounded focus:ring-[#735c00]"
              />
            </label>

            <label className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <span className="font-semibold text-sm text-[#1a1c1a] block">Low Inventory / Overdue Warnings</span>
                <span className="text-xs text-gray-400">Warning alerts when stock utilization rises past 90%</span>
              </div>
              <input 
                type="checkbox" 
                checked={notifications.lowInventory}
                onChange={(e) => setNotifications(prev => ({ ...prev, lowInventory: e.target.checked }))}
                className="w-5 h-5 accent-[#735c00] rounded focus:ring-[#735c00]"
              />
            </label>
          </div>
        </section>

        {/* Actions bar */}
        <div className="flex flex-col gap-3">
          <button 
            type="submit"
            disabled={status === 'loading'}
            className="w-full bg-[#735c00] hover:bg-[#5a4500] text-white h-14 rounded-full font-bold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98] cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
          >
            <KeyRound className="w-5 h-5" /> 
            {status === 'loading' ? 'Saving...' : 'Save Profile Settings'}
          </button>
          
          <button 
            type="button"
            onClick={onLogout}
            className="w-1/2 self-center text-red-600 h-12 rounded-full font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer mt-1"
          >
            <LogOut className="w-5 h-5" /> Logout
          </button>
          
          {status === 'success' && (
            <div className="p-3 bg-green-50 text-green-700 rounded-xl text-center text-sm font-bold flex items-center justify-center gap-2 border border-green-100 animate-pulse">
              <CheckCircle2 className="w-5 h-5" /> All preferences saved successfully!
            </div>
          )}

          {status === 'error' && (
            <div className="p-3 bg-red-50 text-red-700 rounded-xl text-center text-sm font-bold flex items-center justify-center gap-2 border border-red-100">
              {errorMessage}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
