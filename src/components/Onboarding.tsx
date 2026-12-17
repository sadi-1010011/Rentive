import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppStore } from '@/store/useAppStore';
import { Camera, ArrowRight, CheckCircle2, Rocket, Briefcase, Plus } from 'lucide-react';
import { Button, Input, SelectInput } from '@/components/ui';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '@/lib/motion';
import api from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { toast } from '@/hooks/useToast';
import { getCurrencySymbol } from '@/lib/utils';

export default function Onboarding() {
  const { user, updateUser } = useAppStore();
  const [step, setStep] = useState(1);

  // Step 1 State
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('Gaming & Tech');

  // Step 2 State
  const [assetName, setAssetName] = useState('');
  const [assetRate, setAssetRate] = useState('');
  const [assetCategory, setAssetCategory] = useState('');

  const [isSaving, setIsSaving] = useState(false);

  const handleNext = async () => {
    if (!user?.id) return;
    setIsSaving(true);

    try {
      if (step === 1) {
        const finalBusinessName = businessName.trim() || `${user.name?.split(' ')[0]}'s Rentals`;
        const { error: upsertError } = await supabase.from('profiles').upsert({
          id: user.id,
          business_name: finalBusinessName,
          industry: businessType,
        });
        if (upsertError) throw upsertError;

        updateUser({
          businessName: finalBusinessName,
          businessType,
          avatar: '', // default for demo
        });
        setStep(2);
      } else if (step === 2) {
        if (assetName.trim() && assetRate && assetCategory.trim()) {
          const parsedRate = parseFloat(assetRate);
          if (isNaN(parsedRate) || parsedRate <= 0) {
            toast.error('Please enter a valid daily rate greater than 0.');
            return;
          }

          let categoryId: string | null = null;
          try {
            const { data: existingCats } = await api.get<Array<{ id: string; name: string }>>('/categories');
            const match = (existingCats || []).find(
              (c) => c.name.toLowerCase() === assetCategory.trim().toLowerCase(),
            );
            if (match) {
              categoryId = match.id;
            } else {
              const { data: createdCat } = await api.post<{ id: string }>('/categories', {
                name: assetCategory.trim(),
                image_url:
                  'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
              });
              categoryId = createdCat?.id || null;
            }
          } catch {
            // Proceed without category link if category endpoint fails
          }

          await api
            .post('/assets', {
              name: assetName.trim(),
              category_id: categoryId,
              daily_rate: parsedRate,
              image_url:
                'https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=2940&auto=format&fit=crop',
              sku: `NEW-${Math.floor(Math.random() * 9000) + 1000}`,
              replacement_value: parsedRate * 100,
              status: 'Available',
            })
            .catch(() => toast.error('Could not create initial asset; you can add it later.'));
        }
        setStep(3);
      } else if (step === 3) {
        const { error: updateError } = await supabase
          .from('profiles')
          .update({
            onboarding_completed: true,
          })
          .eq('id', user.id);
        if (updateError) throw updateError;

        updateUser({ hasCompletedOnboarding: true });
      }
    } catch {
      toast.error('Failed to save onboarding settings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const skipAsset = () => {
    setStep(3);
  };

  return (
    <div className="bg-canvas text-ink relative flex min-h-screen items-center justify-center overflow-hidden p-4 font-sans">
      {/* Decorative Background Elements */}
      <div className="bg-brand-accent/10 pointer-events-none absolute top-[-10%] left-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />
      <div className="bg-brand/5 pointer-events-none absolute right-[-10%] bottom-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="bg-surface shadow-ink/5 border-edge z-10 w-full max-w-2xl overflow-hidden rounded-2xl border p-6 shadow-xl md:p-10"
      >
        {/* Progress indicator */}
        <div className="mb-8 flex items-center justify-center gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-surface-subtle h-1.5 w-10 overflow-hidden rounded-full">
              <motion.div
                initial={false}
                animate={{ width: step >= i ? '100%' : '0%' }}
                transition={SPRING_SNAPPY}
                className="bg-brand-accent h-full rounded-full"
              />
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            >
              <div className="mb-10 flex flex-col items-center">
                <div className="bg-surface-field border-edge mb-4 flex h-16 w-16 items-center justify-center rounded-full border shadow-sm">
                  <Rocket className="text-brand-accent h-8 w-8 stroke-[1.5]" />
                </div>
                <h1 className="font-display text-ink text-center text-3xl font-bold tracking-tight">
                  Welcome to Rentive
                </h1>
                <p className="text-ink-muted mx-auto mt-3 max-w-sm text-center text-sm leading-relaxed">
                  Let's set up your workspace. What's the name of your rental business?
                </p>
              </div>

              <div className="mx-auto max-w-sm space-y-6">
                <div className="mb-4 flex flex-col items-center justify-center space-y-3">
                  <div className="bg-surface-field border-edge-strong hover:bg-surface-muted group flex h-20 w-20 cursor-pointer items-center justify-center rounded-full border border-dashed transition-colors">
                    <Camera className="text-ink-faint group-hover:text-brand h-6 w-6" />
                  </div>
                  <span className="text-ink-faint text-[10px] font-bold tracking-widest uppercase">
                    Upload Logo
                  </span>
                </div>

                <Input
                  label="Business Name"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Pixel Perfect Rentals"
                  icon={<Briefcase className="h-5 w-5" />}
                />

                <SelectInput
                  label="Primary Industry"
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  options={[
                    { value: 'Gaming & Tech', label: 'Gaming & Tech' },
                    { value: 'Audio & Visual', label: 'Audio & Visual' },
                    { value: 'Properties & Real Estate', label: 'Properties & Real Estate' },
                    { value: 'Vehicles', label: 'Vehicles' },
                    { value: 'Other', label: 'Other' },
                  ]}
                />

                <Button onClick={handleNext} loading={isSaving} size="lg" className="mt-4 w-full">
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            >
              <div className="mb-8 flex flex-col items-center">
                <div className="bg-brand-tint mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#f3ead3] shadow-sm">
                  <Plus className="text-brand h-8 w-8 stroke-[1.5]" />
                </div>
                <h1 className="font-display text-ink text-center text-3xl font-bold tracking-tight">
                  Add your first asset
                </h1>
                <p className="text-ink-muted mx-auto mt-3 max-w-sm text-center text-sm leading-relaxed">
                  Start building your inventory right away. What's the first thing you want to rent
                  out?
                </p>
              </div>

              <div className="mx-auto max-w-sm space-y-4">
                <div className="space-y-1.5">
                  <label className="text-ink-muted ml-1 text-[11px] font-bold tracking-wider uppercase">
                    Asset Name
                  </label>
                  <input
                    type="text"
                    value={assetName}
                    onChange={(e) => setAssetName(e.target.value)}
                    className="bg-surface-field border-edge focus:ring-brand-accent/30 focus:border-brand-accent w-full rounded-xl border px-4 py-3 text-sm font-medium transition-all outline-none focus:ring-2"
                    placeholder="e.g. Sony A7 III Camera"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-ink-muted ml-1 text-[11px] font-bold tracking-wider uppercase">
                      Daily Rate ({getCurrencySymbol(user?.currency)})
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={assetRate}
                      onChange={(e) => setAssetRate(e.target.value)}
                      className="bg-surface-field border-edge focus:ring-brand-accent/30 focus:border-brand-accent w-full rounded-xl border px-4 py-3 text-sm font-medium transition-all outline-none focus:ring-2"
                      placeholder="e.g. 1500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-ink-muted ml-1 text-[11px] font-bold tracking-wider uppercase">
                      Category
                    </label>
                    <input
                      type="text"
                      value={assetCategory}
                      onChange={(e) => setAssetCategory(e.target.value)}
                      className="bg-surface-field border-edge focus:ring-brand-accent/30 focus:border-brand-accent w-full rounded-xl border px-4 py-3 text-sm font-medium transition-all outline-none focus:ring-2"
                      placeholder="e.g. Cameras"
                    />
                  </div>
                </div>

                <div className="mt-8 flex gap-3">
                  <button
                    onClick={skipAsset}
                    className="bg-surface border-edge text-ink-secondary hover:bg-surface-alt flex flex-1 cursor-pointer items-center justify-center rounded-xl border py-3.5 text-sm font-semibold transition-all active:scale-[0.98]"
                  >
                    Skip for now
                  </button>
                  <button
                    onClick={handleNext}
                    disabled={!assetName || !assetRate || !assetCategory}
                    className="bg-ink text-surface shadow-ink/10 flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold shadow-md transition-all hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Add Asset
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
              className="space-y-6 py-6 text-center"
            >
              <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-[#e2f0e3] bg-[#f8fdf8] shadow-sm">
                <CheckCircle2 className="text-success h-12 w-12 stroke-[1.5]" />
              </div>

              <div>
                <h1 className="font-display text-ink text-3xl font-bold tracking-tight">
                  You're all set!
                </h1>
                <p className="text-ink-muted mx-auto mt-3 max-w-sm text-sm leading-relaxed">
                  Your workspace is ready. Let's head over to your dashboard and start managing your
                  rentals.
                </p>
              </div>

              <button
                onClick={handleNext}
                className="bg-brand text-brand-contrast hover:bg-brand-hover shadow-brand/20 mx-auto flex cursor-pointer items-center justify-center gap-2 rounded-xl px-10 py-3.5 text-sm font-semibold shadow-md transition-all active:scale-[0.98]"
              >
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
