import { motion } from 'motion/react';
import {
  ArrowRight,
  CalendarCheck2,
  Globe,
  LayoutGrid,
  Package,
  Plus,
  QrCode,
  Smartphone,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { StoreBadges, type AppPlatform } from './StoreBadges';

interface MobileAppsSectionProps {
  onOpenComingSoon: (platform: AppPlatform) => void;
  isAuthenticated?: boolean;
}

export function MobileAppsSection({
  onOpenComingSoon,
  isAuthenticated = false,
}: MobileAppsSectionProps) {
  return (
    <section id="apps" className="py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-[#2a2924] bg-gradient-to-br from-[#1f1f1c] via-[#151513] to-[#0e0e0d] p-7 text-[#f5f4f0] shadow-2xl sm:p-9 lg:p-11">
          <div className="pointer-events-none absolute top-[-20%] right-[-10%] h-80 w-80 rounded-full bg-[#d4af37]/15 blur-3xl" />
          <div className="pointer-events-none absolute bottom-[-25%] left-[-10%] h-64 w-64 rounded-full bg-[#d4af37]/10 blur-3xl" />

          <div className="relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Copy + Badges */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 px-3.5 py-1.5 text-xs font-bold text-[#ead078]">
                <Smartphone className="h-3.5 w-3.5" />
                Mobile Apps Coming Soon
              </div>

              <h2 className="font-display text-3xl leading-[1.1] font-bold tracking-tight text-white sm:text-[2rem] lg:text-[2.2rem]">
                Your entire rental counter. Right in your pocket.
              </h2>

              <p className="max-w-lg text-sm leading-relaxed text-[#c8c2b4] sm:text-base">
                Use Rentive today on any desktop or mobile browser to scan QR codes, verify
                availability, confirm handovers, and share GST-ready PDF invoices via WhatsApp.
                Native Android and iOS apps are coming soon — join the list for launch access.
              </p>

              <div className="pt-1">
                <StoreBadges
                  variant="dark"
                  location="mobile_apps_section"
                  onOpenComingSoon={onOpenComingSoon}
                />
              </div>

              <p className="text-xs text-[#948d7e]">
                Store links will be published right here shortly. Want to start immediately?
              </p>

              <Link
                to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.SIGNUP}
                className="inline-flex items-center gap-2 text-sm font-bold text-[#d4af37] transition-colors hover:text-[#ead078]"
              >
                <Globe className="h-4 w-4" />
                {isAuthenticated ? 'Open Dashboard' : 'Open the installable Web App now'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Dual Minimal Phone Mockups */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
              className="flex items-center justify-center gap-4 sm:gap-6 lg:col-span-6 lg:justify-end"
            >
              {/* Phone 1: Dashboard */}
              <div className="w-[185px] rounded-[2rem] border-2 border-[#3d3a31] bg-[#0e0e0d] p-2.5 shadow-2xl sm:w-[215px]">
                <div className="space-y-3 rounded-[1.5rem] bg-[#faf9f6] p-3 text-[#1a1c1a]">
                  <div className="mx-auto h-1 w-10 rounded-full bg-[#d0c5af]" />
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold">Rentive</span>
                    <img src="/favicon.svg" alt="" className="h-5 w-5 rounded-md" />
                  </div>
                  <div className="rounded-xl bg-[#171715] p-3 text-white">
                    <p className="text-[9px] text-[#948d7e] uppercase">This Month (Sample)</p>
                    <p className="font-display tabular-nums text-lg font-bold">₹4,82,500</p>
                    <p className="text-[9px] font-semibold text-emerald-400">+18.4% vs last mo</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-[#efeeeb] bg-white p-2 text-center">
                      <QrCode className="mx-auto h-4 w-4 text-[#735c00]" />
                      <p className="mt-1 text-[9px] font-bold">Scan QR</p>
                    </div>
                    <div className="rounded-xl border border-[#efeeeb] bg-white p-2 text-center">
                      <Plus className="mx-auto h-4 w-4 text-[#735c00]" />
                      <p className="mt-1 text-[9px] font-bold">Book</p>
                    </div>
                  </div>
                  {/* Mini floating dock */}
                  <div className="flex items-center justify-around rounded-xl border border-[#efeeeb] bg-white py-1.5 text-[#7f7663]">
                    <LayoutGrid className="h-3.5 w-3.5 text-[#735c00]" />
                    <Package className="h-3.5 w-3.5" />
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#735c00] text-white">
                      <Plus className="h-3 w-3" />
                    </span>
                    <CalendarCheck2 className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>

              {/* Phone 2: Dark Mode Handover */}
              <div className="mt-10 hidden w-[185px] rounded-[2rem] border-2 border-[#3d3a31] bg-[#0e0e0d] p-2.5 shadow-2xl sm:block sm:w-[205px]">
                <div className="space-y-3 rounded-[1.5rem] bg-[#171715] p-3 text-[#f5f4f0]">
                  <div className="mx-auto h-1 w-10 rounded-full bg-[#3d3a31]" />
                  <p className="text-[10px] font-bold text-[#d4af37] uppercase">Handover Queue</p>
                  <div className="space-y-2">
                    <div className="rounded-xl border border-[#2a2924] bg-[#1f1f1c] p-2.5">
                      <p className="text-[10.5px] font-bold">DJI Ronin RS4</p>
                      <p className="text-[9px] text-[#948d7e]">Today · Deposit ₹5,000</p>
                      <div className="mt-2 rounded-lg bg-[#d4af37] py-1 text-center text-[9px] font-bold text-[#111111]">
                        Mark Handed Over
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#2a2924] bg-[#1f1f1c] p-2.5">
                      <p className="text-[10.5px] font-bold">MacBook Pro M3</p>
                      <p className="text-[9px] text-[#948d7e]">Return due · 5:00 PM</p>
                      <div className="mt-2 rounded-lg bg-emerald-500/20 py-1 text-center text-[9px] font-bold text-emerald-300">
                        Share on WhatsApp
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
