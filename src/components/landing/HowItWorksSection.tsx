import { motion } from 'motion/react';
import { PackagePlus, Send, Sparkles } from 'lucide-react';
import { EASE_OUT_EXPO, VIEWPORT_ONCE } from '@/lib/motion';

const STEPS = [
  {
    num: '01',
    icon: Sparkles,
    time: 'Step 1',
    title: 'Create your workspace',
    desc: 'Sign up with Google, GitHub, or email. Pick your business name, industry, currency, and timezone.',
  },
  {
    num: '02',
    icon: PackagePlus,
    time: 'Step 2',
    title: 'Add your first assets',
    desc: 'Create categories, set daily rates, replacement values, and SKUs ready for QR lookup.',
  },
  {
    num: '03',
    icon: Send,
    time: 'Step 3',
    title: 'Book, invoice & share',
    desc: 'Check date overlaps, track deposits, generate GST-ready PDF invoices, and share pre-filled updates on WhatsApp.',
  },
] as const;

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-brand-text mb-2 text-xs font-bold tracking-widest uppercase">
            How It Works
          </p>
          <h2 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-[2rem] lg:text-[2.15rem]">
            Simple guided setup from signup to first booking.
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
                viewport={VIEWPORT_ONCE}
                transition={{ duration: 0.38, delay: idx * 0.06, ease: EASE_OUT_EXPO }}
                className="bg-surface border-edge hover:border-brand/30 relative flex flex-col rounded-2xl border p-6 shadow-sm transition-[transform,box-shadow,border-color] duration-150 hover:-translate-y-0.5 hover:shadow-md sm:p-7"
              >
                <div className="mb-5 flex items-center justify-between">
                  <div className="bg-brand-tint text-brand flex h-11 w-11 items-center justify-center rounded-xl">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-ink-faint text-2xl font-bold">{step.num}</span>
                </div>
                <span className="text-brand-text mb-1.5 text-[11px] font-bold tracking-wider uppercase">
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
