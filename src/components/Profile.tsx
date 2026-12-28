/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import {
  BellRing,
  ChevronRight,
  Lock,
  LogOut,
  Palette,
  ReceiptText,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { profileApi } from '@/api';
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  FileUploadButton,
  Input,
  PageHeader,
} from '@/components/ui';
import { DEFAULT_USER_NOTIFICATION_PREFS, ROUTES } from '@/constants';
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

const SETTINGS_SHORTCUTS = [
  {
    id: 'general',
    tab: 'general',
    title: 'General & Appearance',
    desc: 'Theme mode, currency & timezone',
    icon: Palette,
  },
  {
    id: 'notifications',
    tab: 'notifications',
    title: 'Notifications',
    desc: 'SMS, email digest & inventory alerts',
    icon: BellRing,
  },
  {
    id: 'billing',
    tab: 'billing',
    title: 'Billing & Tax',
    desc: 'Subscription plan, GST & invoice setup',
    icon: ReceiptText,
  },
  {
    id: 'security',
    tab: 'security',
    title: 'Security & Data',
    desc: 'Password, workspace export & deletion',
    icon: Lock,
  },
] as const;

export default function Profile({ onLogout }: ProfileProps) {
  const navigate = useNavigate();
  const { user, updateUser } = useAppStore();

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
    const preservedCurrency = user.currency || values.currency || 'INR';
    const preservedTimezone = user.timezone;
    const preservedNotifications = user.notifications || { ...DEFAULT_USER_NOTIFICATION_PREFS };

    try {
      await profileApi.updateProfile({
        name: cleanedName,
        email: cleanedEmail,
        phone: cleanedPhone,
        company: cleanedCompany,
        currency: preservedCurrency,
        ...(preservedTimezone && preservedTimezone !== 'PST' && preservedTimezone !== 'EST' && preservedTimezone !== 'GMT' && preservedTimezone !== 'GST' && preservedTimezone !== 'SGT'
          ? { timezone: preservedTimezone }
          : {}),
        avatarUrl: cleanedAvatar,
        notifications: preservedNotifications,
      });

      await supabase.auth.refreshSession();

      updateUser({
        name: cleanedName,
        email: cleanedEmail,
        phone: cleanedPhone,
        businessName: cleanedCompany,
        avatar: cleanedAvatar,
      });

      toast.success('Profile updated successfully!');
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
        title="Profile"
        subtitle="Manage your personal account and store operator details"
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<SettingsIcon className="h-4 w-4" />}
            onClick={() => navigate(ROUTES.SETTINGS)}
          >
            Workspace Settings
          </Button>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 md:space-y-6">
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-4 sm:flex-row md:gap-6 md:p-6">
            <div className="bg-surface-subtle text-ink border-brand/25 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 text-2xl font-bold shadow-sm md:h-20 md:w-20">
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

        <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowLogoutConfirm(true)}
            icon={<LogOut className="h-4 w-4" />}
            className="text-danger hover:bg-danger-tint w-full sm:w-auto"
          >
            Logout
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isSaving}
            icon={<Save className="h-4 w-4" />}
            className="w-full min-w-48 sm:w-auto"
          >
            Save Profile
          </Button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="border-danger-border bg-danger-tint text-danger flex items-center justify-center gap-2 rounded-xl border p-3 text-center text-sm font-bold"
          >
            {errorMessage}
          </div>
        )}
      </form>

      <Card>
        <CardContent className="space-y-3 p-4 md:p-5">
          <div className="border-edge flex items-center justify-between gap-2 border-b pb-2">
            <div className="flex items-center gap-2">
              <SettingsIcon className="text-brand h-4.5 w-4.5" />
              <h3 className="text-ink-muted text-xs font-bold tracking-widest uppercase">
                Workspace Settings
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate(ROUTES.SETTINGS)}
              className="text-brand-text hover:text-brand-hover cursor-pointer text-xs font-bold hover:underline"
            >
              Open All
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {SETTINGS_SHORTCUTS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`${ROUTES.SETTINGS}?tab=${item.tab}`)}
                  className="bg-surface-field border-edge hover:border-brand/40 hover:bg-surface-muted group flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-[transform,border-color,background-color] duration-150 hover:-translate-y-0.5 active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="bg-brand-tint text-brand-text flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-ink truncate text-sm font-bold">{item.title}</p>
                      <p className="text-ink-muted truncate text-xs">{item.desc}</p>
                    </div>
                  </div>
                  <ChevronRight className="text-ink-faint group-hover:text-brand h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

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
