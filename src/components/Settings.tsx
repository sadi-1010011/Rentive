import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BellRing, Palette, Save, User } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { profileApi } from '@/api';
import { AccountSecurityCard } from '@/components/profile/AccountSecurityCard';
import { BillingSettingsCard } from '@/components/profile/BillingSettingsCard';
import { SubscriptionCard } from '@/components/profile/SubscriptionCard';
import {
  Button,
  Card,
  CardContent,
  PageHeader,
  SelectInput,
  Tabs,
  ThemeSwitcher,
} from '@/components/ui';
import {
  CURRENCY_OPTIONS,
  DEFAULT_USER_NOTIFICATION_PREFS,
  ROUTES,
  TIMEZONE_OPTIONS,
} from '@/constants';
import { resolveShopTimezone } from '@/lib/domain';
import { toast } from '@/hooks/useToast';
import { DEMO_READ_ONLY_MESSAGE } from '@/lib/demoSession';
import { tabPanelVariants } from '@/lib/motion';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { getErrorMessage } from '@/types/api';

export type SettingsTab = 'general' | 'notifications' | 'billing' | 'security';

const VALID_TABS: readonly SettingsTab[] = ['general', 'notifications', 'billing', 'security'];

function resolveTab(raw: string | null): SettingsTab {
  if (raw && (VALID_TABS as readonly string[]).includes(raw)) {
    return raw as SettingsTab;
  }
  return 'general';
}

interface SettingsProps {
  onLogout?: () => void;
}

export default function Settings({ onLogout }: SettingsProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, updateUser } = useAppStore();

  const activeTab = resolveTab(searchParams.get('tab'));

  const tzInfo = resolveShopTimezone(user?.timezone);
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [timezone, setTimezone] = useState(() =>
    tzInfo.isAmbiguous
      ? (user?.currency || 'INR') === 'INR'
        ? 'Asia/Kolkata'
        : ''
      : tzInfo.timezone,
  );
  const [notifications, setNotifications] = useState(
    user?.notifications || { ...DEFAULT_USER_NOTIFICATION_PREFS },
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!user) return;
    setCurrency(user.currency || 'INR');
    const resolved = resolveShopTimezone(user.timezone);
    setTimezone(
      resolved.isAmbiguous
        ? (user.currency || 'INR') === 'INR'
          ? 'Asia/Kolkata'
          : ''
        : resolved.timezone,
    );
    if (user.notifications) {
      setNotifications(user.notifications);
    }
  }, [user]);

  const handleTabChange = (nextTab: SettingsTab) => {
    setErrorMessage('');
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === 'general') {
          next.delete('tab');
        } else {
          next.set('tab', nextTab);
        }
        return next;
      },
      { replace: true },
    );
  };

  const handleSavePreferences = async (
    nextCurrency: string,
    nextTimezone: string,
    nextNotifications: typeof notifications,
    successMessage: string,
  ) => {
    if (!user?.id) return;
    if (user.isDemo) {
      toast.info(DEMO_READ_ONLY_MESSAGE);
      return;
    }

    setIsSaving(true);
    setErrorMessage('');

    try {
      await profileApi.updateProfile({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        company: user.businessName || '',
        currency: nextCurrency,
        timezone: nextTimezone,
        avatarUrl: user.avatar || '',
        notifications: nextNotifications,
      });

      await supabase.auth.refreshSession();

      updateUser({
        currency: nextCurrency,
        timezone: nextTimezone,
        notifications: nextNotifications,
      });

      toast.success(successMessage);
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
        title="Settings"
        subtitle="Manage workspace appearance, preferences, billing, and security"
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<User className="h-4 w-4" />}
            onClick={() => navigate(ROUTES.PROFILE)}
          >
            View Profile
          </Button>
        }
      />

      <Tabs<SettingsTab>
        variant="underline"
        layoutId="settingsSectionTabs"
        value={activeTab}
        onChange={handleTabChange}
        options={[
          { value: 'general', label: 'General' },
          { value: 'notifications', label: 'Notifications' },
          { value: 'billing', label: 'Billing & Tax' },
          { value: 'security', label: 'Security & Data' },
        ]}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          variants={tabPanelVariants}
          initial="initial"
          animate="animate"
          className="space-y-4 md:space-y-6"
        >
          {activeTab === 'general' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSavePreferences(
                  currency,
                  timezone,
                  notifications,
                  'Workspace preferences saved!',
                );
              }}
              className="space-y-4 md:space-y-6"
            >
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
                    <ThemeSwitcher layoutId="settingsThemeSwitcher" />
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
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      options={CURRENCY_OPTIONS}
                    />
                    <SelectInput
                      label="Shop Timezone (IANA)"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      options={
                        timezone === ''
                          ? [{ value: '', label: 'Select shop timezone...' }, ...TIMEZONE_OPTIONS]
                          : TIMEZONE_OPTIONS
                      }
                    />
                  </div>
                  {tzInfo.requiresConfirmation && (
                    <div
                      role="alert"
                      className="border-warning-border bg-warning-tint text-warning rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                    >
                      {tzInfo.original ? (
                        <>
                          Your saved timezone <strong>{tzInfo.original}</strong> is an ambiguous
                          abbreviation. Please confirm an IANA timezone above (preselected to{' '}
                          <strong>Asia/Kolkata</strong> for INR) and click{' '}
                          <strong>Save Preferences</strong>. Existing bookings keep their own
                          snapshotted timezone.
                        </>
                      ) : (
                        <>
                          Please confirm your shop&apos;s IANA timezone above and click{' '}
                          <strong>Save Preferences</strong>.
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={isSaving}
                  icon={<Save className="h-4 w-4" />}
                  className="w-full min-w-48 sm:w-auto"
                >
                  Save Preferences
                </Button>
              </div>
            </form>
          )}

          {activeTab === 'notifications' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSavePreferences(
                  currency,
                  timezone,
                  notifications,
                  'Notification preferences saved!',
                );
              }}
              className="space-y-4 md:space-y-6"
            >
              <Card>
                <CardContent className="space-y-3 p-4 md:space-y-4 md:p-5">
                  <div className="border-edge flex items-center gap-2 border-b pb-2">
                    <BellRing className="text-brand h-5 w-5" />
                    <h3 className="text-ink-muted text-xs font-bold tracking-widest uppercase">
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

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={isSaving}
                  icon={<Save className="h-4 w-4" />}
                  className="w-full min-w-52 sm:w-auto"
                >
                  Save Notification Settings
                </Button>
              </div>
            </form>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-4 md:space-y-6">
              <SubscriptionCard />
              <BillingSettingsCard />
            </div>
          )}

          {activeTab === 'security' && (
            <AccountSecurityCard onAccountDeleted={onLogout} />
          )}

          {errorMessage && (activeTab === 'general' || activeTab === 'notifications') && (
            <div
              role="alert"
              className="border-danger-border bg-danger-tint text-danger flex items-center justify-center gap-2 rounded-xl border p-3 text-center text-sm font-bold"
            >
              {errorMessage}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
