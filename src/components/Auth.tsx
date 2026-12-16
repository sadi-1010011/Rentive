import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  KeyRound,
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
import { EASE_OUT_EXPO } from '@/lib/motion';

import { supabase } from '@/lib/supabase';
import { getErrorMessage } from '@/types/api';

interface AuthProps {
  onLogin: () => void;
}

type AuthMode = 'login' | 'signup' | 'forgotPassword';

export default function Auth({ onLogin }: AuthProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isResetSent, setIsResetSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleOAuthLogin = async (provider: 'github' | 'google') => {
    setError(null);
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) throw error;
    } catch (err: unknown) {
      setError(getErrorMessage(err, `Failed to sign in with ${provider}`));
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'forgotPassword') {
        const { error } = await supabase.auth.resetPasswordForEmail(email);
        if (error) throw error;
        setIsResetSent(true);
        return;
      }

      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
          },
        });
        if (error) throw error;

        if (data.session) {
          onLogin();
        } else {
          setError('Check your email for the confirmation link.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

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
      {/* Top-right theme switcher */}
      <div className="absolute top-4 right-4 z-20">
        <ThemeSwitcher compact layoutId="authThemeSwitcher" />
      </div>

      {/* Decorative Background Elements */}
      <div className="bg-brand-accent/10 pointer-events-none absolute top-[-10%] left-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />
      <div className="bg-brand/5 pointer-events-none absolute right-[-10%] bottom-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="bg-surface shadow-ink/5 border-edge z-10 w-full max-w-md rounded-2xl border p-6 shadow-xl md:p-10"
      >
        {/* Header / Logo */}
        <div className="mb-8 flex flex-col items-center">
          <div className="bg-surface-field border-edge mb-4 flex h-14 w-14 items-center justify-center rounded-full border shadow-sm">
            <KeyRound className="text-brand-accent h-7 w-7 stroke-[1.5]" />
          </div>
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <Input
              label="Full Name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
              icon={<User className="h-5 w-5" />}
            />
          )}

          <Input
            label="Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            disabled={isResetSent && mode === 'forgotPassword'}
            icon={<Mail className="h-5 w-5" />}
          />

          {mode !== 'forgotPassword' && (
            <div className="space-y-1">
              <div className="flex items-center justify-end">
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setMode('forgotPassword')}
                    className="text-brand hover:text-brand-accent cursor-pointer text-[11px] font-bold transition-colors"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  inputClassName="pr-11"
                  icon={<Lock className="h-5 w-5" />}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-ink-muted hover:text-ink absolute right-3 bottom-2.5 cursor-pointer p-1 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4.5 w-4.5" />
                  ) : (
                    <Eye className="h-4.5 w-4.5" />
                  )}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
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
              <button
                type="button"
                disabled={loading}
                onClick={() => handleOAuthLogin('github')}
                className="bg-surface dark:bg-surface-muted border-edge text-ink-secondary hover:bg-surface-alt dark:hover:bg-surface-subtle flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                <Github className="h-5 w-5" />
                <span className="hidden sm:inline">GitHub</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleOAuthLogin('google')}
                className="bg-surface dark:bg-surface-muted border-edge text-ink-secondary hover:bg-surface-alt dark:hover:bg-surface-subtle flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                <Chrome className="h-5 w-5 text-blue-500" />
                <span className="hidden sm:inline">Google</span>
              </button>
            </div>

            {/* Toggle Mode */}
            <p className="text-ink-muted mt-8 text-center text-sm">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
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
              onClick={() => {
                setMode('login');
                setIsResetSent(false);
              }}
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
