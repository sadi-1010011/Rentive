import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { INDUSTRIES } from '@/constants/marketing';
import { trackEvent } from '@/lib/analytics';
import { EASE_OUT_EXPO, SPRING_SNAPPY, scrollRevealVariants, VIEWPORT_ONCE } from '@/lib/motion';

export function IndustriesSection() {
  const [activeId, setActiveId] = useState(INDUSTRIES[0].id);
  const current = INDUSTRIES.find((i) => i.id === activeId) ?? INDUSTRIES[0];

  const handleSelect = (id: string) => {
    setActiveId(id);
    trackEvent('lp_industry_tab_select', { industry: id });
  };

  return (
    <section id="industries" className="border-edge bg-surface-alt border-y py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div
          variants={scrollRevealVariants}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="mx-auto mb-10 max-w-2xl text-center"
        >
          <p className="text-brand-text mb-2 text-xs font-bold tracking-widest uppercase">
            Built For What You Rent
          </p>
          <h2 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-[2rem] lg:text-[2.15rem]">
            Tailored for modern physical-asset rentals.
          </h2>
        </motion.div>

        <div className="no-scrollbar mb-8 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center">
          {INDUSTRIES.map((industry) => {
            const isActive = industry.id === activeId;
            return (
              <button
                key={industry.id}
                type="button"
                onClick={() => handleSelect(industry.id)}
                className={`relative shrink-0 cursor-pointer rounded-full border px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  isActive
                    ? 'border-brand/30 text-brand-contrast'
                    : 'border-edge bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="industryPill"
                    transition={SPRING_SNAPPY}
                    className="bg-brand absolute inset-0 rounded-full"
                  />
                )}
                <span className="relative z-10">{industry.label}</span>
              </button>
            );
          })}
        </div>

        <div className="bg-surface border-edge rounded-3xl border p-6 shadow-sm sm:p-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
            >
              <div className="space-y-4 lg:col-span-7">
                <div className="flex flex-wrap gap-2">
                  {current.examples.map((ex) => (
                    <span
                      key={ex}
                      className="bg-surface-muted text-ink-secondary rounded-lg px-2.5 py-1 text-xs font-semibold"
                    >
                      {ex}
                    </span>
                  ))}
                </div>
                <h3 className="font-display text-ink text-2xl font-bold tracking-tight sm:text-3xl">
                  {current.headline}
                </h3>
                <p className="text-ink-secondary max-w-xl text-sm leading-relaxed sm:text-base">
                  {current.description}
                </p>
                <div className="pt-2">
                  <Link
                    to={ROUTES.SIGNUP}
                    onClick={() =>
                      trackEvent('lp_cta_start_free_click', { location: `industry_${current.id}` })
                    }
                    className="text-brand-text hover:text-brand-hover inline-flex items-center gap-1.5 text-sm font-bold transition-colors"
                  >
                    Start your {current.label} workspace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="bg-brand-tint/55 border-edge space-y-3.5 rounded-2xl border p-6 lg:col-span-5">
                <p className="text-brand text-xs font-bold tracking-wider uppercase">
                  How Rentive Helps
                </p>
                <ul className="space-y-3">
                  {current.wins.map((win) => (
                    <li
                      key={win}
                      className="text-ink flex items-start gap-2.5 text-sm font-medium"
                    >
                      <Check className="text-success mt-0.5 h-4 w-4 shrink-0 stroke-[2.5]" />
                      <span>{win}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
