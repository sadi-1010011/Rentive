import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, Smartphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicApi } from '@/api';
import { Button, Input, Modal } from '@/components/ui';
import { ROUTES } from '@/constants';
import { SUPPORT_CONTACT } from '@/constants/marketing';
import { toast } from '@/hooks/useToast';
import { trackEvent } from '@/lib/analytics';
import { getErrorMessage } from '@/types/api';
import type { AppPlatform } from './StoreBadges';

interface StoreBadgeModalProps {
  platform: AppPlatform | null;
  onClose: () => void;
}

export function StoreBadgeModal({ platform, onClose }: StoreBadgeModalProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const label = platform === 'ios' ? 'Apple App Store (iOS)' : 'Google Play Store (Android)';

  const handleClose = () => {
    setEmail('');
    setSubmitted(false);
    setSubmitting(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) return;

    setSubmitting(true);
    try {
      await publicApi.submitWaitlist({
        email: cleaned,
        platform: platform ?? 'unknown',
        source: 'store_badge_modal',
      });
      trackEvent('lp_waitlist_submit', { platform: platform ?? 'unknown' });
      setSubmitted(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save your email. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(platform)}
      onClose={handleClose}
      title={submitted ? "You're on the early-link list" : `${label} — Coming Soon`}
      size="md"
    >
      {submitted ? (
        <div className="space-y-5 py-2 text-center">
          <div className="bg-brand-tint text-brand mx-auto flex h-14 w-14 items-center justify-center rounded-full">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <p className="text-ink text-sm font-semibold">
              We&apos;ll send the direct {platform === 'ios' ? 'iOS' : 'Android'} download link to{' '}
              <span className="text-brand break-all">{email}</span> as soon as it goes live.
            </p>
            <p className="text-ink-muted text-xs leading-relaxed">
              In the meantime, you can use the full Rentive Web App (installable right to your home
              screen on iOS &amp; Android) with zero wait.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              to={ROUTES.SIGNUP}
              onClick={handleClose}
              className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors"
            >
              Launch Web App Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Button variant="secondary" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="bg-brand-tint/70 border-edge flex items-start gap-3.5 rounded-xl border p-4">
            <div className="bg-surface border-edge text-brand-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-ink text-sm font-semibold">Store links launching shortly</p>
              <p className="text-ink-secondary text-xs leading-relaxed">
                Leave your email and we&apos;ll ping you the moment our {label} link is live. Want
                to get started today? Rentive&apos;s mobile-first Web App works on every phone right
                now.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Input
              label="Email address"
              type="email"
              required
              placeholder="you@yourrentalbusiness.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={<Mail className="h-4 w-4" />}
            />
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                className="w-full sm:flex-1"
              >
                Notify Me on Launch
              </Button>
              <Link
                to={ROUTES.SIGNUP}
                onClick={handleClose}
                className="border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors sm:w-auto"
              >
                Try Web App
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </form>

          <p className="text-ink-muted text-center text-[11px]">
            Need a direct walkthrough? Reach us at{' '}
            <a
              href={SUPPORT_CONTACT.mailtoUrl}
              className="text-brand font-semibold hover:underline"
            >
              {SUPPORT_CONTACT.email}
            </a>{' '}
            or{' '}
            <a
              href={SUPPORT_CONTACT.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand font-semibold hover:underline"
            >
              WhatsApp ({SUPPORT_CONTACT.phone})
            </a>
            .
          </p>
        </div>
      )}
    </Modal>
  );
}
