import { motion } from 'motion/react';
import { PackagePlus, Send, Sparkles } from 'lucide-react';
import { EASE_OUT_EXPO } from '@/lib/motion';

const STEPS = [
  {
    num: '01',
    icon: Sparkles,
    time: '30 seconds',
    title: 'Create your workspace',
    desc: 'Sign up with Google, GitHub, or email. Pick your business name, industry, currency, and timezone.',
  },
  {
    num: '02',
    icon: PackagePlus,
    time: '60 seconds',
    title: 'Add your first assets',
    desc: 'Create categories, set daily rates, replacement values, and SKUs ready for instant QR lookup.',
  },
  {
    num: '03',
    icon: Send,
    time: 'Ready right away',
    title: 'Book, invoice & collect',
    desc: 'Run conflict-free bookings, track deposits, generate GST-ready PDF invoices, and notify clients on WhatsApp.',
  },
] as const;

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-brand dark:text-brand-accent mb-2 text-xs font-bold tracking-widest uppercase">
            How It Works
          </p>
          <h2 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-[2rem] lg:text-[2.15rem]">
            Live in under 2 minutes. Zero training required.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: EASE_OUT_EXPO }}
                className="bg-surface border-edge relative flex flex-col rounded-2xl border p-6 shadow-sm sm:p-7"
              >
                <div className="mb-5 flex items-center justify-between">
                  <div className="bg-brand-tint text-brand flex h-11 w-11 items-center justify-center rounded-xl">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-ink-faint text-2xl font-bold">{step.num}</span>
                </div>
                <span className="text-brand dark:text-brand-accent mb-1.5 text-[11px] font-bold tracking-wider uppercase">
                  {step.time}
                </span>
                <h3 className="font-display text-ink text-xl font-bold">{step.title}</h3>
                <p className="text-ink-secondary mt-2 text-sm leading-relaxed">{step.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
