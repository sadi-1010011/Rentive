import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Input, ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { supabase } from '@/lib/supabase';
import { getErrorMessage } from '@/types/api';

interface ResetPasswordPageProps {
  hasSession: boolean;
  onPasswordReset?: () => void;
}

export default function ResetPasswordPage({
  hasSession,
  onPasswordReset,
}: ResetPasswordPageProps) {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;
      onPasswordReset?.();
      setDone(true);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to update password. Please request a new reset link.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-canvas text-ink relative flex min-h-screen flex-col overflow-hidden p-4 font-sans">
      <div className="z-20 mb-4 flex w-full shrink-0 items-center justify-between gap-2">
        <Link
          to={ROUTES.LANDING}
          className="text-ink-secondary hover:text-ink inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          Back to home
        </Link>
        <ThemeSwitcher compact layoutId="resetPasswordThemeSwitcher" />
      </div>

      <div className="z-10 flex flex-1 items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          className="bg-surface shadow-ink/5 border-edge w-full max-w-md space-y-6 rounded-2xl border p-6 shadow-xl md:p-9"
        >
        {done ? (
          <div className="space-y-5 py-2 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-green-600 dark:bg-green-950/60 dark:text-green-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h1 className="font-display text-ink text-2xl font-bold">Password updated</h1>
              <p className="text-ink-muted mt-2 text-sm">
                Your new password is saved and ready to use.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => navigate(ROUTES.DASHBOARD, { replace: true })}
            >
              Continue to workspace
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        ) : !hasSession ? (
          <div className="space-y-5 py-2 text-center">
            <div className="bg-brand-tint text-brand mx-auto flex h-14 w-14 items-center justify-center rounded-2xl">
              <Lock className="h-7 w-7" />
            </div>
            <div>
              <h1 className="font-display text-ink text-xl font-bold">Reset session expired</h1>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">
                Open the link from your password reset email again, or request a fresh one.
              </p>
            </div>
            <Link
              to={`${ROUTES.LOGIN}?mode=forgotPassword`}
              className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-colors"
            >
              Request a new reset link
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center text-center">
              <div className="bg-brand-tint text-brand mb-4 flex h-12 w-12 items-center justify-center rounded-2xl">
                <Lock className="h-6 w-6" />
              </div>
              <h1 className="font-display text-ink text-2xl font-bold tracking-tight">
                Set a new password
              </h1>
              <p className="text-ink-muted mt-2 text-sm">
                Choose a strong password of at least 6 characters.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="New Password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={<Lock className="h-4.5 w-4.5" />}
                rightAdornment={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-ink-muted hover:text-ink cursor-pointer p-1"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4.5 w-4.5" />
                    ) : (
                      <Eye className="h-4.5 w-4.5" />
                    )}
                  </button>
                }
              />
              <Input
                label="Confirm New Password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                icon={<Lock className="h-4.5 w-4.5" />}
              />

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                Update Password
                {!loading && <ArrowRight className="h-4 w-4" />}
              </Button>
            </form>
          </>
        )}
      </motion.div>
      </div>
    </div>
  );
}
