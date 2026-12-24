import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Clock, Mail, RefreshCw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Input, ThemeSwitcher } from '@/components/ui';
import {
  AUTH_LINK_EXPIRY_SECONDS,
  AUTH_RESEND_COOLDOWN_SECONDS,
  ROUTES,
} from '@/constants';
import {
  formatCountdown,
  readPendingVerification,
  savePendingVerification,
} from '@/lib/authCallback';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { supabase } from '@/lib/supabase';
import { getErrorMessage } from '@/types/api';

function computeRemaining(sentAt: number, durationSeconds: number): number {
  const elapsed = Math.floor((Date.now() - sentAt) / 1000);
  return Math.max(0, durationSeconds - elapsed);
}

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const initialStored = readPendingVerification();
  const queryEmail = searchParams.get('email') || '';

  const [email, setEmail] = useState(queryEmail || initialStored?.email || '');
  const [sentAt, setSentAt] = useState<number>(() => initialStored?.sentAt ?? Date.now());
  const [lastResentAt, setLastResentAt] = useState<number>(
    () => initialStored?.lastResentAt ?? Date.now(),
  );
  const [expiryLeft, setExpiryLeft] = useState(() =>
    computeRemaining(initialStored?.sentAt ?? Date.now(), AUTH_LINK_EXPIRY_SECONDS),
  );
  const [cooldownLeft, setCooldownLeft] = useState(() =>
    computeRemaining(initialStored?.lastResentAt ?? Date.now(), AUTH_RESEND_COOLDOWN_SECONDS),
  );
  const [resending, setResending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setExpiryLeft(computeRemaining(sentAt, AUTH_LINK_EXPIRY_SECONDS));
      setCooldownLeft(computeRemaining(lastResentAt, AUTH_RESEND_COOLDOWN_SECONDS));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sentAt, lastResentAt]);

  const handleResend = async () => {
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: cleaned,
        options: {
          emailRedirectTo: `${window.location.origin}${ROUTES.AUTH_CALLBACK}`,
        },
      });
      if (error) throw error;

      const now = Date.now();
      setSentAt(now);
      setLastResentAt(now);
      setExpiryLeft(AUTH_LINK_EXPIRY_SECONDS);
      setCooldownLeft(AUTH_RESEND_COOLDOWN_SECONDS);
      savePendingVerification({ email: cleaned, sentAt: now, lastResentAt: now });
      setStatusMsg(`A new verification link has been sent to ${cleaned}.`);
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, 'Could not resend verification email. Please try again.'));
    } finally {
      setResending(false);
    }
  };

  const isExpired = expiryLeft <= 0;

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
        <ThemeSwitcher compact layoutId="verifyEmailThemeSwitcher" />
      </div>

      <div className="bg-brand-accent/10 pointer-events-none absolute top-[-10%] left-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />
      <div className="bg-brand/5 pointer-events-none absolute right-[-10%] bottom-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />

      <div className="z-10 flex flex-1 items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          className="bg-surface shadow-ink/5 border-edge w-full max-w-md space-y-6 rounded-2xl border p-6 shadow-xl md:p-9"
        >
        <div className="flex flex-col items-center text-center">
          <div className="bg-brand-tint text-brand mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
            <Mail className="h-7 w-7" />
          </div>
          <h1 className="font-display text-ink text-2xl font-bold tracking-tight">
            Check your email
          </h1>
          <p className="text-ink-muted mt-2 text-sm leading-relaxed">
            We sent a verification link to{' '}
            {email ? (
              <span className="text-ink font-semibold break-all">{email}</span>
            ) : (
              'your email address'
            )}
            . Click the link inside to activate your Rentive workspace.
          </p>
        </div>

        {/* Expiry Timer Banner */}
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${
            isExpired
              ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300'
              : 'border-edge bg-surface-field text-ink-secondary'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Clock className="h-4 w-4 shrink-0" />
            {isExpired ? 'Verification link expired' : 'Link expires in'}
          </span>
          <span className="font-mono text-sm font-bold tabular-nums">
            {isExpired ? '00:00' : formatCountdown(expiryLeft)}
          </span>
        </div>

        {/* Editable email field so user can fix a typo and resend */}
        <Input
          label="Email Address"
          type="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          icon={<Mail className="h-4.5 w-4.5" />}
        />

        {statusMsg && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-xs text-green-800 dark:border-green-900/50 dark:bg-green-950/40 dark:text-green-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        <div className="space-y-2.5">
          <Button
            type="button"
            variant="primary"
            size="lg"
            className="w-full"
            loading={resending}
            disabled={cooldownLeft > 0 || !email.trim()}
            icon={<RefreshCw className="h-4 w-4" />}
            onClick={handleResend}
          >
            {cooldownLeft > 0
              ? `Resend email in ${cooldownLeft}s`
              : 'Resend verification email'}
          </Button>
          <p className="text-ink-muted text-center text-[11px]">
            Didn&apos;t see it? Check your spam or promotions folder.
          </p>
        </div>

        <div className="border-edge border-t pt-4 text-center">
          <Link
            to={ROUTES.LOGIN}
            className="text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 text-sm font-bold transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to login
          </Link>
        </div>
      </motion.div>
      </div>
    </div>
  );
}
