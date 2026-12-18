import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { getTranslations } from '../i18n';
import { Language, WorkRequestStatus } from '../types';

interface RequestLifecycleStepperProps {
  lang: Language;
  status: WorkRequestStatus;
}

export function RequestLifecycleStepper({ lang, status }: RequestLifecycleStepperProps) {
  const t = getTranslations(lang);

  const steps = [
    { key: 'pending', label: t.stepPending },
    { key: 'commission', label: t.stepPayCommission },
    { key: 'confirm', label: t.stepAdminConfirm },
    {
      key: 'final',
      label:
        status === 'declined' || status === 'payment_rejected' ? t.stepRejected : t.stepCompleted,
    },
  ];

  // Determine step state: 'done' | 'active' | 'rejected' | 'upcoming'
  const getStepState = (index: number): 'done' | 'active' | 'rejected' | 'upcoming' => {
    if (status === 'completed') {
      return 'done';
    }
    if (status === 'awaiting_payment_confirmation') {
      if (index === 0 || index === 1) return 'done';
      if (index === 2) return 'active';
      return 'upcoming';
    }
    if (status === 'payment_rejected') {
      if (index === 0 || index === 1) return 'done';
      if (index === 2 || index === 3) return 'rejected';
      return 'upcoming';
    }
    if (status === 'declined') {
      if (index === 0) return 'rejected';
      if (index === 3) return 'rejected';
      return 'upcoming';
    }
    // 'pending' -> step 0 is active (waiting response) and step 1 is next
    if (index === 0) return 'active';
    return 'upcoming';
  };

  return (
    <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {steps.map((step, idx) => {
          const state = getStepState(idx);
          return (
            <div
              key={step.key}
              className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                state === 'done'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-[#10B981]'
                  : state === 'active'
                    ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-[#0F172A] dark:text-[#38BDF8]'
                    : state === 'rejected'
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                      : 'bg-white dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-700 text-slate-400 dark:text-slate-500'
              }`}
            >
              {state === 'done' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#10B981]" />
              ) : state === 'active' ? (
                <Clock className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" />
              ) : state === 'rejected' ? (
                <XCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
              ) : (
                <span className="w-3.5 h-3.5 rounded-full border border-current shrink-0 flex items-center justify-center text-[9px] font-mono-num">
                  {idx + 1}
                </span>
              )}
              <span className="truncate">{step.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
