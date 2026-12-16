/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  User, 
  BellRing, 
  ShieldCheck, 
  KeyRound, 
  CheckCircle2, 
  Globe,
  Coins,
  LogOut
} from 'lucide-react';
import { PageHeader, Button, Input, SelectInput, Card, CardContent } from '@/components/ui';
import { toast } from '@/hooks/useToast';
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
      toast.success('Profile preferences saved successfully!');
      setTimeout(() => setStatus('idle'), 3000);
    } catch (error: any) {
      console.error("Error saving profile:", error);
      setStatus('error');
      const msg = error.response?.data?.error || "An unexpected error occurred while saving.";
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        title="Global Workspace Hub"
        subtitle="Configure your merchant profile and core business settings"
      />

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
        <Card>
          <CardContent className="space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-[#7f7663] font-bold border-b border-[#efeeeb] pb-2">
              Store Operator Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
              <Input label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled />
              <Input label="Phone Number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <Input label="Company Name" value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        {/* Global Hub Preferences */}
        <Card>
          <CardContent className="space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-[#7f7663] font-bold border-b border-[#efeeeb] pb-2">
              Rental Preferences
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SelectInput
                label="Currency Module"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                options={[
                  { value: 'INR', label: 'INR (₹) - Indian Rupee' },
                  { value: 'EUR', label: 'EUR (€) - Euro' },
                  { value: 'GBP', label: 'GBP (£) - British Pound' },
                  { value: 'USD', label: 'USD ($) - US Dollar' },
                ]}
              />
              <SelectInput
                label="Timezone Location"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                options={[
                  { value: 'PST', label: 'PST - Los Angeles (UTC -8)' },
                  { value: 'EST', label: 'EST - New York (UTC -5)' },
                  { value: 'GMT', label: 'GMT - London (UTC +0)' },
                ]}
              />
            </div>
          </CardContent>
        </Card>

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
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onLogout}
            icon={<LogOut className="w-4 h-4" />}
            className="text-[#ba1a1a] hover:bg-red-50 w-full sm:w-auto"
          >
            Logout
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={status === 'loading'}
            icon={<KeyRound className="w-4 h-4" />}
            className="w-full sm:w-auto min-w-52"
          >
            Save Profile Settings
          </Button>
        </div>

        {status === 'success' && (
          <div className="p-3 bg-green-50 text-green-700 rounded-xl text-center text-sm font-bold flex items-center justify-center gap-2 border border-green-100">
            <CheckCircle2 className="w-5 h-5" /> All preferences saved successfully!
          </div>
        )}

        {status === 'error' && (
          <div className="p-3 bg-red-50 text-red-700 rounded-xl text-center text-sm font-bold flex items-center justify-center gap-2 border border-red-100">
            {errorMessage}
          </div>
        )}
      </form>
    </div>
  );
}
