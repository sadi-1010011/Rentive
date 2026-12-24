import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button, Input, ThemeSwitcher } from '@/components/ui';
import { AUTH_RESEND_COOLDOWN_SECONDS, ROUTES } from '@/constants';
import {
  clearPendingVerification,
  getAuthCallbackErrorMessage,
  parseAuthCallbackParams,
  readPendingVerification,
  sanitizeNextPath,
  savePendingVerification,
} from '@/lib/authCallback';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { supabase } from '@/lib/supabase';
import { getErrorMessage } from '@/types/api';

type CallbackState = 'verifying' | 'verified' | 'error';

export default function AuthCallbackPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const handledRef = useRef(false);

  const [state, setState] = useState<CallbackState>('verifying');
  const [errorMessage, setErrorMessage] = useState('');
  const [isRecoveryError, setIsRecoveryError] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(3);

  // Resend state for expired/invalid links
  const [resendEmail, setResendEmail] = useState(() => readPendingVerification()?.email || '');
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownLeft]);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const run = async () => {
      const parsed = parseAuthCallbackParams(location.search, location.hash);
      const nextPath = sanitizeNextPath(parsed.next);
      const isRecovery = parsed.type === 'recovery' || nextPath === ROUTES.RESET_PASSWORD;

      if (parsed.error || parsed.errorCode) {
        setIsRecoveryError(isRecovery);
        setErrorMessage(getAuthCallbackErrorMessage(parsed));
        setState('error');
        window.history.replaceState(null, '', location.pathname);
        return;
      }

      try {
        // Check if Supabase's built-in detectSessionInUrl already completed the exchange
        let {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session && parsed.code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(parsed.code);
          if (error) {
            // Double-check in case another concurrent call consumed the single-use PKCE code
            const retry = await supabase.auth.getSession();
            session = retry.data.session;
            if (!session) throw error;
          } else {
            session = data.session;
          }
        } else if (!session && parsed.accessToken && parsed.refreshToken) {
          const { data, error } = await supabase.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          });
          if (error) throw error;
          session = data.session;
        }

        // Remove sensitive tokens / codes from browser URL bar
        if (location.search || location.hash) {
          window.history.replaceState(null, '', location.pathname);
        }

        if (!session) {
          setIsRecoveryError(isRecovery);
          setErrorMessage(
            'This verification link could not be completed or has expired. Please request a new link below.',
          );
          setState('error');
          return;
        }

        clearPendingVerification();

        if (isRecovery) {
          navigate(ROUTES.RESET_PASSWORD, { replace: true });
          return;
        }

        setState('verified');
      } catch (err: unknown) {
        setIsRecoveryError(isRecovery);
        setErrorMessage(
          getErrorMessage(
            err,
            'This link is invalid or has expired. Please request a new link below.',
          ),
        );
        setState('error');
      }
    };

    void run();
  }, [location.hash, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (state !== 'verified') return;
    if (redirectCountdown <= 0) {
      navigate(ROUTES.DASHBOARD, { replace: true });
      return;
    }
    const timer = window.setTimeout(() => {
      setRedirectCountdown((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [state, redirectCountdown, navigate]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = resendEmail.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setResendError('Please enter a valid email address.');
      return;
    }

    setResendError(null);
    setResendSuccess(null);
    setResending(true);
    try {
      if (isRecoveryError) {
        const { error } = await supabase.auth.resetPasswordForEmail(cleaned, {
          redirectTo: `${window.location.origin}${ROUTES.AUTH_CALLBACK}?next=${encodeURIComponent(ROUTES.RESET_PASSWORD)}`,
        });
        if (error) throw error;
        setResendSuccess(`Password reset link sent to ${cleaned}.`);
      } else {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: cleaned,
          options: {
            emailRedirectTo: `${window.location.origin}${ROUTES.AUTH_CALLBACK}`,
          },
        });
        if (error) throw error;
        const now = Date.now();
        savePendingVerification({ email: cleaned, sentAt: now, lastResentAt: now });
        setResendSuccess(`Fresh verification link sent to ${cleaned}.`);
      }
      setCooldownLeft(AUTH_RESEND_COOLDOWN_SECONDS);
    } catch (err: unknown) {
      setResendError(getErrorMessage(err, 'Could not send a new link. Please try again.'));
    } finally {
      setResending(false);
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
        <ThemeSwitcher compact layoutId="authCallbackThemeSwitcher" />
      </div>

      <div className="z-10 flex flex-1 items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          className="bg-surface shadow-ink/5 border-edge w-full max-w-md space-y-5 rounded-2xl border p-6 text-center shadow-xl md:p-9"
        >
        {state === 'verifying' && (
          <div className="space-y-4 py-4">
            <div className="bg-brand-tint text-brand mx-auto flex h-14 w-14 items-center justify-center rounded-2xl">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <div>
              <h1 className="font-display text-ink text-xl font-bold">Verifying your link…</h1>
              <p className="text-ink-muted mt-1.5 text-sm">
                Please hold on while we confirm your account.
              </p>
            </div>
          </div>
        )}

        {state === 'verified' && (
          <div className="space-y-5 py-2">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-green-600 dark:bg-green-950/60 dark:text-green-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h1 className="font-display text-ink text-2xl font-bold">Email verified!</h1>
              <p className="text-ink-muted mt-2 text-sm">
                Your Rentive account is confirmed. Redirecting to your workspace in{' '}
                <span className="text-ink font-mono font-bold tabular-nums">
                  {redirectCountdown}s
                </span>
                …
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
        )}

        {state === 'error' && (
          <div className="space-y-5 text-left">
            <div className="flex flex-col items-center text-center">
              <div className="bg-danger/10 text-danger mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <h1 className="font-display text-ink text-xl font-bold">
                {isRecoveryError ? 'Reset link expired' : 'Verification link expired'}
              </h1>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">{errorMessage}</p>
            </div>

            <form onSubmit={handleResend} className="space-y-3">
              <Input
                label="Email Address"
                type="email"
                required
                placeholder="name@company.com"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                icon={<Mail className="h-4.5 w-4.5" />}
              />

              {resendSuccess && (
                <div
                  role="status"
                  className="rounded-xl border border-green-200 bg-green-50 p-3 text-xs break-words text-green-800 dark:border-green-900/50 dark:bg-green-950/40 dark:text-green-300"
                >
                  {resendSuccess}
                </div>
              )}

              {resendError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                >
                  {resendError}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                loading={resending}
                disabled={cooldownLeft > 0}
                icon={<RefreshCw className="h-4 w-4" />}
              >
                {cooldownLeft > 0
                  ? `Resend in ${cooldownLeft}s`
                  : isRecoveryError
                    ? 'Send new reset link'
                    : 'Send new verification link'}
              </Button>
            </form>

            <div className="border-edge border-t pt-4 text-center">
              <Link
                to={ROUTES.LOGIN}
                className="text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 text-sm font-bold transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to login
              </Link>
            </div>
          </div>
        )}
      </motion.div>
      </div>
    </div>
  );
}
