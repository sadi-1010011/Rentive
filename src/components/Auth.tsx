import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod/v4';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  Github,
  Chrome,
  ArrowLeft,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Button, Input, ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { supabase } from '@/lib/supabase';
import { getErrorMessage } from '@/types/api';

interface AuthProps {
  onLogin: () => void;
  initialMode?: AuthMode;
}

type AuthMode = 'login' | 'signup' | 'forgotPassword';

const authFormSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().optional(),
  name: z.string().optional(),
});

type AuthFormValues = z.infer<typeof authFormSchema>;

export default function Auth({ onLogin, initialMode = 'login' }: AuthProps) {
  const [searchParams] = useSearchParams();
  const resolvedMode = ((): AuthMode => {
    const q = searchParams.get('mode');
    if (q === 'signup' || q === 'login' || q === 'forgotPassword') return q;
    return initialMode;
  })();

  const [mode, setMode] = useState<AuthMode>(resolvedMode);

  useEffect(() => {
    setMode(resolvedMode);
  }, [resolvedMode]);
  const [showPassword, setShowPassword] = useState(false);
  const [isResetSent, setIsResetSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setError: setFieldError,
    clearErrors,
    formState: { errors },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(authFormSchema),
    defaultValues: { email: '', password: '', name: '' },
  });

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setIsResetSent(false);
    clearErrors();
  };

  const handleOAuthLogin = async (provider: 'github' | 'google') => {
    setError(null);
    setLoading(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}${ROUTES.DASHBOARD}`,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err: unknown) {
      setError(getErrorMessage(err, `Failed to sign in with ${provider}`));
      setLoading(false);
    }
  };

  const onSubmit = async (values: AuthFormValues) => {
    setError(null);

    if (mode !== 'forgotPassword') {
      if (!values.password || values.password.length < 6) {
        setFieldError('password', { message: 'Password must be at least 6 characters' });
        return;
      }
    }
    if (mode === 'signup' && (!values.name || values.name.trim().length < 2)) {
      setFieldError('name', { message: 'Name must be at least 2 characters' });
      return;
    }

    setLoading(true);
    try {
      if (mode === 'forgotPassword') {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(values.email);
        if (resetErr) throw resetErr;
        setIsResetSent(true);
        return;
      }

      if (mode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: values.email,
          password: values.password!,
          options: {
            data: { full_name: values.name?.trim() || '' },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          onLogin();
        } else {
          setError('Check your email for the confirmation link.');
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: values.email,
          password: values.password!,
        });
        if (signInErr) throw signInErr;

        if (data.session) {
          onLogin();
        }
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'An error occurred'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-canvas text-ink relative flex min-h-screen items-center justify-center overflow-hidden p-4 font-sans">
      <div className="absolute top-4 left-4 z-20">
        <Link
          to={ROUTES.LANDING}
          className="text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to home
        </Link>
      </div>
      <div className="absolute top-4 right-4 z-20">
        <ThemeSwitcher compact layoutId="authThemeSwitcher" />
      </div>

      <div className="bg-brand-accent/10 pointer-events-none absolute top-[-10%] left-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />
      <div className="bg-brand/5 pointer-events-none absolute right-[-10%] bottom-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="bg-surface shadow-ink/5 border-edge z-10 w-full max-w-md rounded-2xl border p-6 shadow-xl md:p-10"
      >
        <div className="mb-8 flex flex-col items-center">
          <img
            src="/favicon.svg"
            alt="Rentive logo"
            className="mb-4 h-12 w-12 rounded-xl shadow-sm"
          />
          <h1 className="font-display text-ink text-center text-2xl font-bold tracking-tight">
            {mode === 'login' && 'Welcome back'}
            {mode === 'signup' && 'Create an account'}
            {mode === 'forgotPassword' && 'Reset your password'}
          </h1>
          <p className="text-ink-muted mt-2 text-center text-sm">
            {mode === 'login' && 'Enter your details to access your workspace.'}
            {mode === 'signup' && 'Join Rentive to manage your rentals seamlessly.'}
            {mode === 'forgotPassword' &&
              !isResetSent &&
              "Enter your email and we'll send you a link to reset your password."}
            {mode === 'forgotPassword' &&
              isResetSent &&
              'If an account exists, a password reset link has been sent.'}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {mode === 'signup' && (
            <Input
              label="Full Name"
              type="text"
              required
              placeholder="John Doe"
              icon={<User className="h-5 w-5" />}
              registration={register('name')}
              error={errors.name}
            />
          )}

          <Input
            label="Email Address"
            type="email"
            required
            placeholder="name@company.com"
            disabled={isResetSent && mode === 'forgotPassword'}
            icon={<Mail className="h-5 w-5" />}
            registration={register('email')}
            error={errors.email}
          />

          {mode !== 'forgotPassword' && (
            <div className="space-y-1">
              <div className="flex items-center justify-end">
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgotPassword')}
                    className="text-brand hover:text-brand-accent cursor-pointer text-[11px] font-bold transition-colors"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                icon={<Lock className="h-5 w-5" />}
                registration={register('password')}
                error={errors.password}
                rightAdornment={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-ink-muted hover:text-ink cursor-pointer p-1 transition-colors"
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
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {!(isResetSent && mode === 'forgotPassword') && (
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="mt-4 w-full"
            >
              {mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </Button>
          )}
        </form>

        {mode !== 'forgotPassword' && (
          <>
            <div className="mt-8 flex items-center justify-between">
              <hr className="border-edge w-full" />
              <span className="text-ink-faint bg-surface p-2 text-xs font-medium">or</span>
              <hr className="border-edge w-full" />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="secondary"
                disabled={loading}
                onClick={() => handleOAuthLogin('github')}
                className="text-ink-secondary dark:bg-surface-muted font-semibold"
                icon={<Github className="h-5 w-5" />}
              >
                <span className="hidden sm:inline">GitHub</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={loading}
                onClick={() => handleOAuthLogin('google')}
                className="text-ink-secondary dark:bg-surface-muted font-semibold"
                icon={<Chrome className="h-5 w-5 text-blue-500" />}
              >
                <span className="hidden sm:inline">Google</span>
              </Button>
            </div>

            <p className="text-ink-muted mt-8 text-center text-sm">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                className="text-brand-accent hover:text-brand dark:hover:text-brand-hover cursor-pointer font-bold underline-offset-4 transition-colors hover:underline"
              >
                {mode === 'login' ? 'Sign up' : 'Log in'}
              </button>
            </p>
          </>
        )}

        {mode === 'forgotPassword' && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="text-ink-secondary hover:text-ink group inline-flex cursor-pointer items-center gap-1.5 text-sm font-bold transition-colors"
            >
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              Back to login
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
