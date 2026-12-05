import { AlertCircle, CheckCircle2, Circle } from 'lucide-react';

export interface GenerationStepItem {
  label: string;
}

const STEPS: GenerationStepItem[] = [
  { label: 'Validation' },
  { label: 'Sécurisation HTML' },
  { label: 'Rendu PDF' },
  { label: 'Finalisation' },
];

interface GenerationStepperProps {
  activeStep: number; // 0..3 while generating, 4 when done
  state: 'running' | 'completed' | 'error';
}

export function GenerationStepper({ activeStep, state }: GenerationStepperProps) {
  return (
    <div
      aria-live="polite"
      className="p-3.5 bg-[#F3F8F8] border border-[#DCE7E7] rounded-xl space-y-2.5"
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#0D2B30]">
          {state === 'completed'
            ? 'Document prêt'
            : state === 'error'
              ? 'Échec lors du traitement'
              : `Étape ${Math.min(activeStep + 1, STEPS.length)} sur ${STEPS.length} — ${STEPS[Math.min(activeStep, STEPS.length - 1)].label}`}
        </span>
        <span className="font-mono text-[11px] text-[#59777C] tabular-nums">
          {state === 'completed'
            ? '100 %'
            : `${Math.round((Math.min(activeStep + 1, STEPS.length) / STEPS.length) * 100)} %`}
        </span>
      </div>

      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {STEPS.map((step, index) => {
          const isDone = state === 'completed' || index < activeStep;
          const isCurrent = state !== 'completed' && index === activeStep;
          const isFailed = state === 'error' && isCurrent;

          return (
            <li
              key={step.label}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                isFailed
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : isDone
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                    : isCurrent
                      ? 'bg-[#E6F3F1] border-[#B4DBD5] text-[#0B3137]'
                      : 'bg-white border-[#DCE7E7] text-[#6B888D]'
              }`}
            >
              {isFailed ? (
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" strokeWidth={1.75} />
              ) : isDone ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" strokeWidth={1.75} />
              ) : (
                <Circle
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isCurrent ? 'text-[#0F766E]' : 'text-[#BED1D3]'
                  }`}
                  strokeWidth={1.75}
                />
              )}
              <span className="truncate">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
