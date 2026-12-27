import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Calculator } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { trackEvent } from '@/lib/analytics';
import { scrollRevealVariants, VIEWPORT_ONCE } from '@/lib/motion';

export function RoiCalculatorSection() {
  const [assets, setAssets] = useState(80);
  const [weeklyBookings, setWeeklyBookings] = useState(25);

  const stats = useMemo(() => {
    // Conservative estimates: ~12 mins saved per booking across availability check, invoice & WhatsApp follow-up
    const hoursSavedMonthly = Math.round(((weeklyBookings * 4.33) * 12) / 60);
    // Conservative revenue protected from avoided overlaps & missed balances (₹1,500 avg ticket, ~2% slip rate)
    const monthlyProtected = Math.round(weeklyBookings * 4.33 * 1500 * 0.03);
    const recommendedPlan =
      assets <= 150 ? 'Starter' : assets <= 1000 ? 'Growth' : 'Business';

    return {
      hoursSavedMonthly,
      monthlyProtectedFormatted: new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(monthlyProtected),
      recommendedPlan,
    };
  }, [assets, weeklyBookings]);

  return (
    <section className="py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <motion.div
          variants={scrollRevealVariants}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="bg-surface border-edge grid grid-cols-1 items-center gap-8 rounded-3xl border p-4 shadow-sm sm:p-8 lg:grid-cols-12 lg:p-10"
        >
          {/* Sliders */}
          <div className="space-y-6 lg:col-span-7">
            <div>
              <span className="bg-brand-tint text-brand-text mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                <Calculator className="h-3.5 w-3.5" />
                Impact Estimator
              </span>
              <h2 className="font-display text-ink text-2xl font-bold tracking-tight sm:text-3xl">
                Estimate what Rentive saves every month.
              </h2>
              <p className="text-ink-secondary mt-2 text-xs leading-relaxed sm:text-sm">
                Slide to match your rental operation — see time saved on invoicing, availability
                checks, and WhatsApp follow-ups.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-bold">
                  <label htmlFor="roi-assets" className="text-ink">
                    Active Rental Assets
                  </label>
                  <span className="bg-brand-tint text-brand tabular-nums rounded-md px-2 py-0.5">
                    {assets} items
                  </span>
                </div>
                <input
                  id="roi-assets"
                  type="range"
                  min={10}
                  max={1200}
                  step={10}
                  value={assets}
                  onChange={(e) => setAssets(Number(e.target.value))}
                  className="accent-brand h-2 w-full cursor-pointer rounded-lg"
                />
                <div className="text-ink-muted mt-1 flex justify-between text-[10px]">
                  <span>10</span>
                  <span>500</span>
                  <span>1,200+</span>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-bold">
                  <label htmlFor="roi-bookings" className="text-ink">
                    Bookings per Week
                  </label>
                  <span className="bg-brand-tint text-brand tabular-nums rounded-md px-2 py-0.5">
                    {weeklyBookings} / week
                  </span>
                </div>
                <input
                  id="roi-bookings"
                  type="range"
                  min={5}
                  max={150}
                  step={5}
                  value={weeklyBookings}
                  onChange={(e) => setWeeklyBookings(Number(e.target.value))}
                  className="accent-brand h-2 w-full cursor-pointer rounded-lg"
                />
                <div className="text-ink-muted mt-1 flex justify-between text-[10px]">
                  <span>5</span>
                  <span>75</span>
                  <span>150+</span>
                </div>
              </div>
            </div>
          </div>

          {/* Output Card */}
          <div className="rounded-2xl border border-[#3730A3]/35 bg-gradient-to-br from-[#1E1B4B] to-[#171512] p-5 text-[#F5F1E8] shadow-lg sm:p-6 lg:col-span-5">
            <p className="text-[10.5px] font-bold tracking-widest text-[#E3B341] uppercase">
              Illustrative Monthly Estimate
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <p className="text-xs text-[#D6CFC2]">Est. Admin Time Saved</p>
                <p className="font-display flex flex-wrap items-baseline gap-x-1.5 text-2xl font-bold text-white tabular-nums sm:text-3xl">
                  {stats.hoursSavedMonthly} hrs
                  <span className="text-xs font-medium text-[#B8AFA0]">/ month</span>
                </p>
              </div>
              <div className="border-t border-white/10 pt-4">
                <p className="text-xs text-[#D6CFC2]">Est. Revenue Protected</p>
                <p className="font-display flex flex-wrap items-baseline gap-x-1.5 text-2xl font-bold text-[#E3B341] tabular-nums sm:text-3xl">
                  {stats.monthlyProtectedFormatted}
                  <span className="text-xs font-medium text-[#B8AFA0]">/ month</span>
                </p>
                <p className="mt-1 text-[10.5px] text-[#B8AFA0]">
                  Illustrative estimate only (assumes ~12 min/booking, ₹1,500 avg ticket, 3% slip
                  rate) — actual results vary.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs">
              <span className="text-[#D6CFC2]">Recommended Plan</span>
              <span className="rounded-full bg-[#E3B341]/15 px-2.5 py-0.5 font-bold text-[#E3B341]">
                {stats.recommendedPlan}
              </span>
            </div>

            <Link
              to={ROUTES.SIGNUP}
              onClick={() =>
                trackEvent('lp_cta_start_free_click', { location: 'roi_calculator' })
              }
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#818CF8] px-5 py-3 text-xs font-bold text-[#17132E] transition-colors hover:bg-[#A5B4FC] sm:text-sm"
            >
              Start Free Trial
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
