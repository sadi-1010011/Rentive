import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Clock, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicApi } from '@/api';
import { PublicLayout } from '@/components/landing/PublicLayout';
import { SeoHead } from '@/components/shared/SeoHead';
import { Button, Input, SelectInput, Textarea } from '@/components/ui';
import { INDUSTRY_OPTIONS, ROUTES } from '@/constants';
import { BRAND_META, SUPPORT_CONTACT } from '@/constants/marketing';
import { toast } from '@/hooks/useToast';
import { trackEvent } from '@/lib/analytics';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { getErrorMessage } from '@/types/api';

const TOPIC_OPTIONS = [
  { value: 'Product Demo', label: 'Request a Product Demo' },
  { value: 'Sales & Pricing', label: 'Sales & Custom Pricing' },
  { value: 'Mobile App Early Access', label: 'Mobile App Early Access' },
  { value: 'Support', label: 'Technical Support' },
  { value: 'Partnership', label: 'Partnerships & General Inquiry' },
] as const;

interface ContactPageProps {
  isAuthenticated?: boolean;
}

export default function ContactPage({ isAuthenticated = false }: ContactPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState('Gaming & Tech');
  const [topic, setTopic] = useState('Product Demo');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const buildMessageBody = () =>
    [
      `Name: ${name}`,
      `Email: ${email}`,
      phone ? `Phone: ${phone}` : null,
      `Business Type: ${businessType}`,
      `Topic: ${topic}`,
      '',
      message,
    ]
      .filter(Boolean)
      .join('\n');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitting(true);
    try {
      await publicApi.submitContact({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        business_type: businessType,
        topic,
        message: message.trim(),
      });
      trackEvent('contact_form_submit', { topic, businessType });
      setSubmitted(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit inquiry. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappInquiryUrl = `https://wa.me/${SUPPORT_CONTACT.whatsappDigits}?text=${encodeURIComponent(
    `Hi ${BRAND_META.name} team!\n\n${buildMessageBody()}`,
  )}`;

  const mailtoInquiryUrl = `${SUPPORT_CONTACT.mailtoUrl}?subject=${encodeURIComponent(
    `[${BRAND_META.name}] ${topic} — ${name}`,
  )}&body=${encodeURIComponent(buildMessageBody())}`;

  return (
    <PublicLayout isAuthenticated={isAuthenticated}>
      {() => (
        <>
          <SeoHead
            title="Contact Rentive — Demos, Support & Inquiries"
            description={`Get in touch with the Rentive team for product demos, pricing, or support. Email ${SUPPORT_CONTACT.email}, call ${SUPPORT_CONTACT.phone}, or chat with us directly on WhatsApp.`}
            path={ROUTES.CONTACT}
            jsonLd={{
              '@context': 'https://schema.org',
              '@type': 'ContactPage',
              name: 'Contact Rentive',
              mainEntity: {
                '@type': 'Organization',
                name: BRAND_META.name,
                email: SUPPORT_CONTACT.email,
                telephone: SUPPORT_CONTACT.phone,
              },
            }}
          />

          <section className="relative overflow-hidden py-12 sm:py-16 lg:py-18">
            <div className="bg-brand-accent/10 pointer-events-none absolute top-[-15%] right-[10%] h-80 w-80 rounded-full blur-3xl" />

            <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              {/* Header */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                className="mx-auto mb-12 max-w-2xl text-center"
              >
                <span className="bg-brand-tint border-edge-strong/60 text-brand mb-4 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold">
                  <MessageCircle className="h-3.5 w-3.5" />
                  Contact &amp; Support
                </span>
                <h1 className="font-display text-ink text-3xl leading-[1.1] font-bold tracking-tight sm:text-4xl lg:text-[2.6rem]">
                  Let&apos;s talk about your rental business.
                </h1>
                <p className="text-ink-secondary mt-3 text-sm leading-relaxed sm:text-base">
                  Book a walkthrough, ask about plans, request migration help, or say hello — we
                  aim to respond during support hours.
                </p>
              </motion.div>

              <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                {/* Direct Contact Cards */}
                <div className="space-y-4 lg:col-span-5">
                  <a
                    href={SUPPORT_CONTACT.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-surface border-edge hover:border-emerald-500/40 group flex items-start gap-4 rounded-2xl border p-5 shadow-xs transition-all"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                      <MessageCircle className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-ink group-hover:text-brand text-base font-bold transition-colors">
                        Chat on WhatsApp
                      </p>
                      <p className="text-ink-secondary mt-0.5 text-xs">
                        Fastest way to reach us for demos &amp; quick questions.
                      </p>
                      <p className="text-ink mt-2 text-sm font-semibold">{SUPPORT_CONTACT.phone}</p>
                    </div>
                  </a>

                  <a
                    href={SUPPORT_CONTACT.telUrl}
                    className="bg-surface border-edge hover:border-brand-accent/50 group flex items-start gap-4 rounded-2xl border p-5 shadow-xs transition-all"
                  >
                    <div className="bg-brand-tint text-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-ink group-hover:text-brand text-base font-bold transition-colors">
                        Call Us Directly
                      </p>
                      <p className="text-ink-secondary mt-0.5 text-xs">
                        Speak with our onboarding &amp; support desk.
                      </p>
                      <p className="text-ink mt-2 text-sm font-semibold">{SUPPORT_CONTACT.phone}</p>
                    </div>
                  </a>

                  <a
                    href={SUPPORT_CONTACT.mailtoUrl}
                    className="bg-surface border-edge hover:border-brand-accent/50 group flex items-start gap-4 rounded-2xl border p-5 shadow-xs transition-all"
                  >
                    <div className="bg-brand-tint text-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                      <Mail className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-ink group-hover:text-brand text-base font-bold transition-colors">
                        Email Support
                      </p>
                      <p className="text-ink-secondary mt-0.5 text-xs">
                        For detailed inquiries, billing, or data requests.
                      </p>
                      <p className="text-ink mt-2 text-sm font-semibold break-all">
                        {SUPPORT_CONTACT.email}
                      </p>
                    </div>
                  </a>

                  <div className="bg-surface-alt border-edge flex items-start gap-3.5 rounded-2xl border p-5">
                    <Clock className="text-brand-accent mt-0.5 h-5 w-5 shrink-0" />
                    <div className="text-xs leading-relaxed">
                      <p className="text-ink font-bold">Support Hours</p>
                      <p className="text-ink-secondary mt-0.5">
                        Monday – Saturday, 9:00 AM – 8:00 PM IST. Messages sent outside hours are
                        answered first thing next morning.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Inquiry Form */}
                <div className="bg-surface border-edge rounded-3xl border p-6 shadow-sm sm:p-8 lg:col-span-7">
                  {submitted ? (
                    <div className="space-y-5 py-8 text-center">
                      <div className="bg-brand-tint text-brand mx-auto flex h-14 w-14 items-center justify-center rounded-full">
                        <CheckCircle2 className="h-7 w-7" />
                      </div>
                      <div className="space-y-2">
                        <h2 className="font-display text-ink text-2xl font-bold">
                          Message prepared for our team!
                        </h2>
                        <p className="text-ink-secondary mx-auto max-w-md text-sm leading-relaxed">
                          Choose how you&apos;d like to send it right now — WhatsApp opens a
                          pre-filled chat, or send it directly via your email app.
                        </p>
                      </div>
                      <div className="flex flex-col justify-center gap-3 sm:flex-row">
                        <a
                          href={whatsappInquiryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Send via WhatsApp
                        </a>
                        <a
                          href={mailtoInquiryUrl}
                          className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-colors"
                        >
                          <Mail className="h-4 w-4" />
                          Send via Email
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSubmitted(false)}
                        className="text-ink-muted hover:text-ink cursor-pointer text-xs font-semibold underline-offset-4 hover:underline"
                      >
                        Edit message
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        <h2 className="font-display text-ink text-xl font-bold">
                          Send us a message
                        </h2>
                        <p className="text-ink-muted mt-1 text-xs">
                          Looking for quick answers? Check our{' '}
                          <Link to="/#faq" className="text-brand font-semibold hover:underline">
                            FAQ section
                          </Link>
                          .
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          label="Full Name"
                          required
                          placeholder="Your name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                        <Input
                          label="Email Address"
                          type="email"
                          required
                          placeholder="you@company.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          label="Phone / WhatsApp"
                          type="tel"
                          placeholder="+91 ..."
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                        <SelectInput
                          label="Business Category"
                          value={businessType}
                          onChange={(e) => setBusinessType(e.target.value)}
                          options={INDUSTRY_OPTIONS}
                        />
                      </div>

                      <SelectInput
                        label="Topic"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        options={TOPIC_OPTIONS}
                      />

                      <Textarea
                        label="How can we help?"
                        required
                        rows={4}
                        placeholder="Tell us about your rental fleet size, what you rent out, or what you'd like to see in a demo..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                      />

                      <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-ink-muted text-[11px]">
                          Prefer not to wait?{' '}
                          <a
                            href={SUPPORT_CONTACT.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand font-semibold hover:underline"
                          >
                            Message us directly on WhatsApp
                          </a>
                          .
                        </p>
                        <Button
                          type="submit"
                          variant="primary"
                          loading={submitting}
                          icon={<Send className="h-4 w-4" />}
                          className="w-full sm:w-auto"
                        >
                          Send Message
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </PublicLayout>
  );
}
