import { motion } from 'motion/react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { SPRING_SNAPPY } from '@/lib/motion';

export type WizardStepNumber = 1 | 2 | 3 | 4;

const WIZARD_STEPS = [
  { step: 1 as const, label: 'Customer' },
  { step: 2 as const, label: 'Items' },
  { step: 3 as const, label: 'Details' },
  { step: 4 as const, label: 'Review' },
];

interface WizardStepperProps {
  currentStep: WizardStepNumber;
  isEditingDraft: boolean;
  onStepChange: (step: WizardStepNumber) => void;
  onBackOrClose: () => void;
  onCancel: () => void;
}

export function WizardStepper({
  currentStep,
  isEditingDraft,
  onStepChange,
  onBackOrClose,
  onCancel,
}: WizardStepperProps) {
  const currentMeta = WIZARD_STEPS.find((s) => s.step === currentStep)!;

  return (
    <>
      <header className="bg-canvas/90 border-edge sticky top-[65px] z-20 -mx-4 flex items-center justify-between border-b px-4 py-2.5 backdrop-blur-md md:top-0 md:mx-0 md:px-0 md:py-3">
        <button
          type="button"
          aria-label={currentStep > 1 ? 'Previous step' : 'Close wizard'}
          onClick={onBackOrClose}
          className="hover:bg-surface-subtle text-brand -ml-2 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 text-center">
          <h1 className="text-ink truncate text-base font-bold sm:text-xl">
            {isEditingDraft ? 'Edit Draft Booking' : 'New Booking'}
          </h1>
          <p className="text-ink-muted text-[11px] font-semibold sm:hidden">
            Step {currentStep} of 4 &middot; {currentMeta.label}
          </p>
        </div>
        <button
          type="button"
          aria-label="Cancel booking"
          onClick={onCancel}
          className="hover:bg-surface-subtle text-ink-subtle -mr-2 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="bg-surface border-edge rounded-xl border px-3.5 py-2.5 shadow-xs sm:hidden">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
          <span className="text-brand">{currentMeta.label}</span>
          <span className="text-ink-muted tabular-nums">{currentStep}/4</span>
        </div>
        <div className="bg-surface-muted h-1.5 w-full overflow-hidden rounded-full">
          <motion.div
            initial={false}
            animate={{ width: `${(currentStep / 4) * 100}%` }}
            transition={SPRING_SNAPPY}
            className="bg-brand h-full rounded-full"
          />
        </div>
      </div>

      <div className="bg-surface border-edge hidden rounded-2xl border p-4 shadow-xs sm:block">
        <div className="relative mx-auto flex max-w-md items-center justify-between text-center">
          <div className="bg-edge-strong absolute top-4 right-7 left-7 z-0 h-0.5">
            <motion.div
              initial={false}
              animate={{ width: `${(currentStep - 1) * 33.33}%` }}
              transition={SPRING_SNAPPY}
              className="bg-brand h-full rounded-full"
            />
          </div>

          {WIZARD_STEPS.map((s) => {
            const isCompleted = currentStep > s.step;
            const isCurrent = currentStep === s.step;
            return (
              <button
                key={s.step}
                type="button"
                disabled={!isCompleted}
                onClick={() => isCompleted && onStepChange(s.step)}
                className={`bg-surface relative z-10 flex flex-col items-center gap-1.5 px-2 ${
                  isCompleted ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all ${
                    isCompleted || isCurrent
                      ? 'bg-brand text-brand-contrast shadow-sm'
                      : 'bg-surface-muted text-ink-subtle border-edge border'
                  } ${isCompleted ? 'hover:scale-105' : ''}`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : s.step}
                </div>
                <span
                  className={`text-[10px] font-bold tracking-wider uppercase ${
                    isCompleted || isCurrent ? 'text-brand' : 'text-ink-muted'
                  }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
