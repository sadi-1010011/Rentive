/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { User, BellRing, ShieldCheck, KeyRound, LogOut, Palette } from 'lucide-react';
import {
  PageHeader,
  Button,
  Input,
  SelectInput,
  Card,
  CardContent,
  ThemeSwitcher,
} from '@/components/ui';
import { toast } from '@/hooks/useToast';
import { useAppStore } from '../store/useAppStore';
import { supabase } from '../lib/supabase';
import api from '../lib/api';
import { getErrorMessage } from '../types/api';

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
  const [timezone, setTimezone] = useState(user?.timezone || 'IST');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar || '');
  const [notifications, setNotifications] = useState(
    user?.notifications || {
      smsAlerts: true,
      emailAlerts: true,
      lowInventory: true,
      weeklyReports: false,
    },
  );
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  React.useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
      setCompany(user.businessName || '');
      setCurrency(user.currency || 'INR');
      setTimezone(user.timezone || 'IST');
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
        avatarUrl,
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
        avatar: avatarUrl.trim() || '',
      });

      setStatus('success');
      toast.success('Profile preferences saved successfully!');
      setTimeout(() => setStatus('idle'), 3000);
    } catch (error: unknown) {
      setStatus('error');
      const msg = getErrorMessage(error, 'An unexpected error occurred while saving.');
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="animate-fadeIn space-y-4 md:space-y-6">
      <PageHeader
        title="Global Workspace Hub"
        subtitle="Configure your merchant profile and core business settings"
      />

      <form onSubmit={handleSave} className="space-y-4 md:space-y-6">
        {/* Profile Card Summary */}
        <section className="bg-surface border-edge flex flex-col items-center gap-4 rounded-2xl border p-4 shadow-sm sm:flex-row md:gap-6 md:p-6">
          <div className="bg-surface-subtle text-ink border-brand-tint dark:border-brand-accent/30 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 text-2xl font-bold shadow-sm md:h-20 md:w-20">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              <User className="text-ink-faint h-8 w-8 md:h-10 md:w-10" />
            )}
          </div>
          <div className="min-w-0 space-y-1 text-center sm:text-left">
            <h2 className="text-ink truncate text-lg font-bold md:text-xl">{name}</h2>
            <p className="text-brand flex items-center justify-center gap-1 text-sm font-semibold sm:justify-start">
              <ShieldCheck className="h-4 w-4 shrink-0" /> Operations Director (
              {name.split(' ')[0]})
            </p>
            <p className="text-ink-muted text-xs">
              Merchant Account ID:{' '}
              {user?.id ? `RNT-${user.id.substring(0, 6).toUpperCase()}` : 'RNT-902-11A'}
            </p>
          </div>
        </section>

        {/* Appearance / Theme Mode */}
        <Card>
          <CardContent className="space-y-4 p-4 md:p-5">
            <div className="border-edge flex items-center gap-2 border-b pb-2">
              <Palette className="text-brand h-5 w-5" />
              <h3 className="text-ink-muted text-xs font-bold tracking-widest uppercase">
                Appearance
              </h3>
            </div>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-ink text-sm font-semibold">Theme Mode</p>
                <p className="text-ink-muted text-xs">
                  Choose Light, Dark, or follow your device System setting.
                </p>
              </div>
              <ThemeSwitcher layoutId="profileThemeSwitcher" />
            </div>
          </CardContent>
        </Card>

        {/* Basic Details Form */}
        <Card>
          <CardContent className="space-y-4 p-4 md:p-5">
            <h3 className="text-ink-muted border-edge border-b pb-2 text-xs font-bold tracking-widest uppercase">
              Store Operator Information
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled
              />
              <Input
                label="Phone Number"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                label="Company Name"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
              <Input
                label="Avatar URL (Optional)"
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="md:col-span-2"
              />
            </div>
          </CardContent>
        </Card>

        {/* Global Hub Preferences */}
        <Card>
          <CardContent className="space-y-4 p-4 md:p-5">
            <h3 className="text-ink-muted border-edge border-b pb-2 text-xs font-bold tracking-widest uppercase">
              Rental Preferences
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                  { value: 'IST', label: 'IST - Kolkata (UTC +5:30)' },
                  { value: 'GMT', label: 'GMT - London (UTC +0)' },
                  { value: 'GST', label: 'GST - Dubai (UTC +4)' },
                  { value: 'SGT', label: 'SGT - Singapore (UTC +8)' },
                  { value: 'EST', label: 'EST - New York (UTC -5)' },
                  { value: 'PST', label: 'PST - Los Angeles (UTC -8)' },
                ]}
              />
            </div>
          </CardContent>
        </Card>

        {/* Notification Defaults toggles */}
        <section className="bg-surface border-edge space-y-3 rounded-2xl border p-4 shadow-sm md:space-y-4 md:p-5">
          <div className="border-edge flex items-center gap-2 border-b pb-2">
            <BellRing className="text-brand h-5 w-5" />
            <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Dispatch Notification Alerts
            </h3>
          </div>
          <div className="space-y-2 md:space-y-3">
            {[
              {
                key: 'smsAlerts' as const,
                title: 'SMS Handover Reminders',
                desc: 'Notify renters automatically 2 hours prior to checkout',
                checked: notifications.smsAlerts,
              },
              {
                key: 'emailAlerts' as const,
                title: 'Daily Activity Digest',
                desc: 'Receive comprehensive morning agendas via email',
                checked: notifications.emailAlerts,
              },
              {
                key: 'lowInventory' as const,
                title: 'Low Inventory / Overdue Warnings',
                desc: 'Warning alerts when stock utilization rises past 90%',
                checked: notifications.lowInventory,
              },
              {
                key: 'weeklyReports' as const,
                title: 'Weekly Summary Reports',
                desc: 'Receive weekly revenue and fleet utilization summaries',
                checked: notifications.weeklyReports,
              },
            ].map((item) => (
              <div
                key={item.key}
                onClick={() =>
                  setNotifications((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                }
                className="hover:bg-surface-alt dark:hover:bg-surface-muted flex cursor-pointer items-center justify-between gap-4 rounded-xl p-2.5 transition-colors md:p-3"
              >
                <div>
                  <span className="text-ink block text-sm font-semibold">{item.title}</span>
                  <span className="text-ink-muted text-xs">{item.desc}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  aria-label={item.title}
                  onClick={(e) => {
                    e.stopPropagation();
                    setNotifications((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                    item.checked ? 'bg-brand' : 'bg-edge-strong'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      item.checked ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Actions bar */}
        <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
          <Button
            type="button"
            variant="ghost"
            onClick={onLogout}
            icon={<LogOut className="h-4 w-4" />}
            className="text-danger w-full hover:bg-red-50 sm:w-auto dark:hover:bg-red-950/40"
          >
            Logout
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={status === 'loading'}
            icon={<KeyRound className="h-4 w-4" />}
            className="w-full min-w-52 sm:w-auto"
          >
            Save Profile Settings
          </Button>
        </div>

        {status === 'error' && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-center text-sm font-bold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {errorMessage}
          </div>
        )}
      </form>
    </div>
  );
}
