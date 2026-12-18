import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { FAQ_ITEMS } from '@/constants/marketing';
import { trackEvent } from '@/lib/analytics';
import { EASE_OUT_EXPO } from '@/lib/motion';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (idx: number, question: string) => {
    const next = openIndex === idx ? null : idx;
    setOpenIndex(next);
    if (next !== null) {
      trackEvent('lp_faq_expand', { question });
    }
  };

  return (
    <section id="faq" className="border-edge bg-surface-alt border-t py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="mb-10 text-center">
          <p className="text-brand dark:text-brand-accent mb-2 text-xs font-bold tracking-widest uppercase">
            FAQ
          </p>
          <h2 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-[2rem] lg:text-[2.15rem]">
            Questions, answered clearly.
          </h2>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.question}
                className="bg-surface border-edge overflow-hidden rounded-2xl border"
              >
                <button
                  type="button"
                  onClick={() => toggle(idx, item.question)}
                  aria-expanded={isOpen}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left sm:px-6 sm:py-5"
                >
                  <span className="font-display text-ink text-sm font-bold sm:text-base">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`text-ink-muted h-5 w-5 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'text-brand rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                      className="overflow-hidden"
                    >
                      <p className="text-ink-secondary px-5 pb-5 text-sm leading-relaxed sm:px-6">
                        {item.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
