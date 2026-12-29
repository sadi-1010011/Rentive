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
import { EASE_OUT_EXPO, VIEWPORT_ONCE } from '@/lib/motion';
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
        <div className="relative overflow-hidden rounded-3xl border border-[#3730A3]/35 bg-gradient-to-br from-[#1E1B4B] via-[#171512] to-[#121110] p-7 text-[#F5F1E8] shadow-2xl sm:p-9 lg:p-11">
          <div className="pointer-events-none absolute top-[-20%] right-[-10%] h-80 w-80 rounded-full bg-[#818CF8]/18 blur-3xl" />
          <div className="pointer-events-none absolute bottom-[-25%] left-[-10%] h-64 w-64 rounded-full bg-[#E3B341]/10 blur-3xl" />

          <div className="relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Copy + Badges */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E3B341]/30 bg-[#E3B341]/10 px-3.5 py-1.5 text-xs font-bold text-[#E3B341]">
                <Smartphone className="h-3.5 w-3.5" />
                Mobile Apps Coming Soon
              </div>

              <h2 className="font-display text-3xl leading-[1.1] font-bold tracking-tight text-white sm:text-[2rem] lg:text-[2.2rem]">
                Your entire rental counter. Right in your pocket.
              </h2>

              <p className="max-w-lg text-sm leading-relaxed text-[#D6CFC2] sm:text-base">
                Use Rentive today on any desktop or mobile browser to scan QR codes, verify
                availability, confirm handovers, open one-tap pre-filled WhatsApp messages, and
                share GST-ready PDF invoices via download or share link. Native Android and iOS
                apps are coming soon — join the list for launch access.
              </p>

              <div className="pt-1">
                <StoreBadges
                  variant="dark"
                  location="mobile_apps_section"
                  onOpenComingSoon={onOpenComingSoon}
                />
              </div>

              <p className="text-xs text-[#B8AFA0]">
                Store links will be published right here shortly. Want to start immediately?
              </p>

              <Link
                to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.SIGNUP}
                className="inline-flex items-center gap-2 text-sm font-bold text-[#A5B4FC] transition-colors hover:text-[#C7D2FE]"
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
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
              className="flex items-center justify-center gap-4 sm:gap-6 lg:col-span-6 lg:justify-end"
            >
              {/* Phone 1: Dashboard (Light v2 preview) */}
              <div className="w-[185px] rounded-[2rem] border-2 border-[#332E27] bg-[#121110] p-2.5 shadow-2xl sm:w-[215px]">
                <div className="space-y-3 rounded-[1.5rem] bg-[#F7F5F0] p-3 text-[#1C1917]">
                  <div className="mx-auto h-1 w-10 rounded-full bg-[#8A8175]/50" />
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold">Rentive</span>
                    <img src="/favicon.svg" alt="" className="h-5 w-5 rounded-md" />
                  </div>
                  <div className="rounded-xl bg-gradient-to-br from-[#1E1B4B] to-[#171512] p-3 text-[#F5F1E8]">
                    <p className="text-[9px] text-[#B8AFA0] uppercase">This Month (Sample)</p>
                    <p className="font-display tabular-nums text-lg font-bold">₹4,82,500</p>
                    <p className="text-[9px] font-semibold text-[#6EE7A8]">+18.4% vs last mo</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-[#E7E2D8] bg-white p-2 text-center">
                      <QrCode className="mx-auto h-4 w-4 text-[#4F46E5]" />
                      <p className="mt-1 text-[9px] font-bold">Scan QR</p>
                    </div>
                    <div className="rounded-xl border border-[#E7E2D8] bg-white p-2 text-center">
                      <Plus className="mx-auto h-4 w-4 text-[#4F46E5]" />
                      <p className="mt-1 text-[9px] font-bold">Book</p>
                    </div>
                  </div>
                  {/* Mini floating dock */}
                  <div className="flex items-center justify-around rounded-xl border border-[#E7E2D8] bg-white py-1.5 text-[#57534E]">
                    <LayoutGrid className="h-3.5 w-3.5 text-[#4F46E5]" />
                    <Package className="h-3.5 w-3.5" />
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#4F46E5] text-white">
                      <Plus className="h-3 w-3" />
                    </span>
                    <CalendarCheck2 className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>

              {/* Phone 2: Dark Mode Handover (Dark v2 preview) */}
              <div className="mt-10 hidden w-[185px] rounded-[2rem] border-2 border-[#332E27] bg-[#121110] p-2.5 shadow-2xl sm:block sm:w-[205px]">
                <div className="space-y-3 rounded-[1.5rem] bg-[#1C1A17] p-3 text-[#F5F1E8]">
                  <div className="mx-auto h-1 w-10 rounded-full bg-[#786E5F]/60" />
                  <p className="text-[10px] font-bold text-[#E3B341] uppercase">Handover Queue</p>
                  <div className="space-y-2">
                    <div className="rounded-xl border border-[#332E27] bg-[#24211D] p-2.5">
                      <p className="text-[10.5px] font-bold">DJI Ronin RS4</p>
                      <p className="text-[9px] text-[#B8AFA0]">Today · Deposit ₹5,000</p>
                      <div className="mt-2 rounded-lg bg-[#818CF8] py-1 text-center text-[9px] font-bold text-[#17132E]">
                        Mark Handed Over
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#332E27] bg-[#24211D] p-2.5">
                      <p className="text-[10.5px] font-bold">MacBook Pro M3</p>
                      <p className="text-[9px] text-[#B8AFA0]">Return due · 5:00 PM</p>
                      <div className="mt-2 rounded-lg border border-[#1F5C3A] bg-[#123524] py-1 text-center text-[9px] font-bold text-[#6EE7A8]">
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
