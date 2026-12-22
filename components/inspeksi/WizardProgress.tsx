import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

interface WizardProgressProps {
  currentStep: number;
  totalSteps: number;
  steps: { id: number; label: string; shortLabel: string }[];
}

export function WizardProgress({ currentStep, totalSteps, steps }: WizardProgressProps) {
  return (
    <div className="px-4 py-4 bg-card border-b border-border-light">
      {/* Step indicators */}
      <div className="flex items-center justify-between relative">
        {/* Progress line */}
        <div className="absolute top-4 left-4 right-4 h-0.5 bg-border-light z-0">
          <div
            className="h-full bg-primary transition-all duration-500 ease-out"
            style={{
              width: `${((currentStep - 1) / (totalSteps - 1)) * 100}%`,
            }}
          />
        </div>

        {steps.map((step) => {
          const isCompleted = step.id < currentStep;
          const isCurrent = step.id === currentStep;

          return (
            <div key={step.id} className="flex flex-col items-center gap-1.5 relative z-10">
              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300',
                  isCompleted && 'bg-primary text-white shadow-sm shadow-primary/40',
                  isCurrent &&
                    'bg-primary text-white shadow-md shadow-primary/40 ring-4 ring-primary/20',
                  !isCompleted && !isCurrent && 'bg-border text-text-muted',
                )}
              >
                {isCompleted ? <Check className="w-3.5 h-3.5" /> : step.shortLabel}
              </div>
              <span
                className={cn(
                  'text-[9px] font-medium leading-none text-center max-w-[52px]',
                  isCurrent ? 'text-primary font-semibold' : 'text-text-muted',
                  isCompleted && 'text-primary',
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Current step info */}
      <p className="text-center text-xs text-text-muted mt-3">
        Langkah{' '}
        <span className="font-semibold text-primary">
          {currentStep}
        </span>{' '}
        dari {totalSteps}
      </p>
    </div>
  );
}
