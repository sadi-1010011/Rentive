/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import { User, BellRing, ShieldCheck, KeyRound, LogOut, Palette } from 'lucide-react';
import {
  PageHeader,
  Button,
  ConfirmDialog,
  FileUploadButton,
  Input,
  SelectInput,
  Card,
  CardContent,
  ThemeSwitcher,
} from '@/components/ui';
import { AccountSecurityCard } from '@/components/profile/AccountSecurityCard';
import { BillingSettingsCard } from '@/components/profile/BillingSettingsCard';
import { SubscriptionCard } from '@/components/profile/SubscriptionCard';
import { profileApi } from '@/api';
import { CURRENCY_OPTIONS, DEFAULT_USER_NOTIFICATION_PREFS, TIMEZONE_OPTIONS } from '@/constants';
import { toast } from '@/hooks/useToast';
import { DEMO_READ_ONLY_MESSAGE } from '@/lib/demoSession';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { profileSchema } from '@/types';
import { getErrorMessage } from '@/types/api';

interface ProfileProps {
  onLogout?: () => void;
}

const profileFormSchema = profileSchema.extend({
  avatarUrl: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function Profile({ onLogout }: ProfileProps) {
  const { user, updateUser } = useAppStore();

  const [notifications, setNotifications] = useState(
    user?.notifications || { ...DEFAULT_USER_NOTIFICATION_PREFS },
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      company: user?.businessName || '',
      currency: user?.currency || 'INR',
      timezone: user?.timezone || 'IST',
      avatarUrl: user?.avatar || '',
    },
  });

  const watchedName = watch('name');
  const watchedAvatar = watch('avatarUrl');

  useEffect(() => {
    if (user) {
      reset({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        company: user.businessName || '',
        currency: user.currency || 'INR',
        timezone: user.timezone || 'IST',
        avatarUrl: user.avatar || '',
      });
      if (user.notifications) {
        setNotifications(user.notifications);
      }
    }
  }, [user, reset]);

  const onSubmit = async (values: ProfileFormValues) => {
    if (!user?.id) return;
    if (user.isDemo) {
      toast.info(DEMO_READ_ONLY_MESSAGE);
      return;
    }
    setIsSaving(true);
    setErrorMessage('');

    const cleanedName = values.name.trim();
    const cleanedEmail = values.email.trim();
    const cleanedPhone = values.phone?.trim() || '';
    const cleanedCompany = values.company?.trim() || '';
    const cleanedAvatar = values.avatarUrl?.trim() || '';

    try {
      await profileApi.updateProfile({
        name: cleanedName,
        email: cleanedEmail,
        phone: cleanedPhone,
        company: cleanedCompany,
        currency: values.currency,
        timezone: values.timezone,
        avatarUrl: cleanedAvatar,
        notifications,
      });

      await supabase.auth.refreshSession();

      updateUser({
        name: cleanedName,
        email: cleanedEmail,
        phone: cleanedPhone,
        businessName: cleanedCompany,
        currency: values.currency,
        timezone: values.timezone,
        notifications,
        avatar: cleanedAvatar,
      });

      toast.success('Profile preferences saved successfully!');
    } catch (error: unknown) {
      const msg = getErrorMessage(error, 'An unexpected error occurred while saving.');
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="animate-fadeIn space-y-4 md:space-y-6">
      <PageHeader
        title="Global Workspace Hub"
        subtitle="Configure your merchant profile and core business settings"
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 md:space-y-6">
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-4 sm:flex-row md:gap-6 md:p-6">
            <div className="bg-surface-subtle text-ink border-brand-tint dark:border-brand-accent/30 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 text-2xl font-bold shadow-sm md:h-20 md:w-20">
              {watchedAvatar ? (
                <img src={watchedAvatar} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <User className="text-ink-faint h-8 w-8 md:h-10 md:w-10" />
              )}
            </div>
            <div className="min-w-0 space-y-1 text-center sm:text-left">
              <h2 className="text-ink truncate text-lg font-bold md:text-xl">{watchedName}</h2>
              <p className="text-brand flex items-center justify-center gap-1 text-sm font-semibold sm:justify-start">
                <ShieldCheck className="h-4 w-4 shrink-0" /> Operations Director (
                {(watchedName || 'User').split(' ')[0]})
              </p>
              <p className="text-ink-muted text-xs">
                Merchant Account ID:{' '}
                {user?.id ? `RNT-${user.id.substring(0, 6).toUpperCase()}` : 'RNT-902-11A'}
              </p>
            </div>
          </CardContent>
        </Card>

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

        <Card>
          <CardContent className="space-y-4 p-4 md:p-5">
            <h3 className="text-ink-muted border-edge border-b pb-2 text-xs font-bold tracking-widest uppercase">
              Store Operator Information
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input label="Full Name" registration={register('name')} error={errors.name} />
              <Input
                label="Email Address"
                type="email"
                registration={register('email')}
                error={errors.email}
                disabled
              />
              <Input
                label="Phone Number"
                type="tel"
                registration={register('phone')}
                error={errors.phone}
              />
              <Input
                label="Company Name"
                registration={register('company')}
                error={errors.company}
              />
              <div className="flex flex-wrap items-end gap-2.5 sm:flex-nowrap md:col-span-2">
                <Input
                  label="Avatar URL (Optional)"
                  type="url"
                  placeholder="Upload or paste https://..."
                  className="min-w-0 flex-1"
                  registration={register('avatarUrl')}
                  error={errors.avatarUrl}
                />
                <FileUploadButton
                  bucket="avatars"
                  label="Upload"
                  onUploaded={(url) => setValue('avatarUrl', url, { shouldDirty: true })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-4 md:p-5">
            <h3 className="text-ink-muted border-edge border-b pb-2 text-xs font-bold tracking-widest uppercase">
              Rental Preferences
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <SelectInput
                label="Currency Module"
                options={CURRENCY_OPTIONS}
                registration={register('currency')}
                error={errors.currency}
              />
              <SelectInput
                label="Timezone Location"
                options={TIMEZONE_OPTIONS}
                registration={register('timezone')}
                error={errors.timezone}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-4 md:space-y-4 md:p-5">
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
                <button
                  key={item.key}
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  onClick={() =>
                    setNotifications((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                  }
                  className="hover:bg-surface-alt dark:hover:bg-surface-muted flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl p-2.5 text-left transition-colors md:p-3"
                >
                  <div>
                    <span className="text-ink block text-sm font-semibold">{item.title}</span>
                    <span className="text-ink-muted text-xs">{item.desc}</span>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                      item.checked ? 'bg-brand' : 'bg-edge-strong'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        item.checked ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowLogoutConfirm(true)}
            icon={<LogOut className="h-4 w-4" />}
            className="text-danger w-full hover:bg-red-50 sm:w-auto dark:hover:bg-red-950/40"
          >
            Logout
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isSaving}
            icon={<KeyRound className="h-4 w-4" />}
            className="w-full min-w-52 sm:w-auto"
          >
            Save Profile Settings
          </Button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-center text-sm font-bold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            {errorMessage}
          </div>
        )}
      </form>

      <SubscriptionCard />

      <BillingSettingsCard />

      <AccountSecurityCard onAccountDeleted={onLogout} />

      <ConfirmDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          onLogout?.();
        }}
        title="Log out?"
        message="You will need to sign in again to access your workspace."
        confirmLabel="Log out"
        variant="danger"
      />
    </div>
  );
}
