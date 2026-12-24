import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Briefcase, CheckCircle2, Plus, Rocket } from 'lucide-react';
import { assetsApi, categoriesApi, profileApi } from '@/api';
import { Button, Input, SelectInput } from '@/components/ui';
import { DEFAULT_ASSET_IMAGE, INDUSTRY_OPTIONS } from '@/constants';
import { toast } from '@/hooks/useToast';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '@/lib/motion';
import { generateId, getCurrencySymbol } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

export default function Onboarding() {
  const { user, updateUser } = useAppStore();
  const [step, setStep] = useState(1);

  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('Gaming & Tech');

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
        await profileApi.saveOnboardingStep({
          userId: user.id,
          businessName: finalBusinessName,
          industry: businessType,
        });

        updateUser({
          businessName: finalBusinessName,
          businessType,
          avatar: '',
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
            const existingCats = await categoriesApi.list();
            const match = existingCats.find(
              (c) => c.name.toLowerCase() === assetCategory.trim().toLowerCase(),
            );
            if (match) {
              categoryId = match.id;
            } else {
              const { data: createdCat } = await categoriesApi.create({
                title: assetCategory.trim(),
                image: DEFAULT_ASSET_IMAGE,
              });
              categoryId = createdCat?.id || null;
            }
          } catch {
            // Proceed without category link if category endpoint fails
          }

          await assetsApi
            .create({
              name: assetName.trim(),
              category_id: categoryId || '',
              daily_rate: parsedRate,
              image_url: DEFAULT_ASSET_IMAGE,
              sku: generateId('NEW'),
              replacement_value: parsedRate * 100,
            })
            .catch(() => toast.error('Could not create initial asset; you can add it later.'));
        }
        setStep(3);
      } else if (step === 3) {
        await profileApi.completeOnboarding(user.id);
        updateUser({ hasCompletedOnboarding: true });
      }
    } catch {
      toast.error('Failed to save onboarding settings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-canvas text-ink relative flex min-h-screen items-center justify-center overflow-hidden p-4 font-sans">
      <div className="bg-brand-accent/10 pointer-events-none absolute top-[-10%] left-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />
      <div className="bg-brand/5 pointer-events-none absolute right-[-10%] bottom-[-10%] h-[40%] w-[40%] rounded-full opacity-50 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="bg-surface shadow-ink/5 border-edge z-10 w-full max-w-2xl overflow-hidden rounded-2xl border p-6 shadow-xl md:p-10"
      >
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
              <div className="mb-8 flex flex-col items-center">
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
                  options={INDUSTRY_OPTIONS}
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
                <Input
                  label="Asset Name"
                  type="text"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder="e.g. Sony A7 III Camera"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label={`Daily Rate (${getCurrencySymbol(user?.currency)})`}
                    type="number"
                    min="1"
                    step="any"
                    value={assetRate}
                    onChange={(e) => setAssetRate(e.target.value)}
                    placeholder="e.g. 1500"
                  />
                  <Input
                    label="Category"
                    type="text"
                    value={assetCategory}
                    onChange={(e) => setAssetCategory(e.target.value)}
                    placeholder="e.g. Cameras"
                  />
                </div>

                <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={() => setStep(3)}
                    className="flex-1"
                  >
                    Skip for now
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    loading={isSaving}
                    onClick={handleNext}
                    disabled={!assetName || !assetRate || !assetCategory}
                    className="flex-1"
                  >
                    Add Asset
                  </Button>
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

              <Button
                type="button"
                variant="primary"
                size="lg"
                loading={isSaving}
                onClick={handleNext}
                className="mx-auto px-10"
              >
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
