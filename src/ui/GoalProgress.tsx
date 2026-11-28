import React from 'react';
import { Target, CheckCircle2, AlertCircle } from 'lucide-react';

export interface GoalProgressProps {
  id?: string;
  title: string;
  subtitle?: string;
  current: number;
  target: number;
  formatValue?: (val: number) => string;
  unit?: string;
  className?: string;
  periodLabel?: string;
}

export const GoalProgress: React.FC<GoalProgressProps> = ({
  id,
  title,
  subtitle,
  current,
  target,
  formatValue = (v) => v.toLocaleString('pt-AO'),
  unit = 'Kz',
  className = '',
  periodLabel,
}) => {
  const percentage = target > 0 ? Math.min(Math.round((current / target) * 100), 100) : 0;
  const isCompleted = target > 0 && current >= target;
  const remaining = Math.max(0, target - current);

  // Status colors
  const progressColor = isCompleted
    ? 'bg-emerald-500'
    : percentage >= 70
    ? 'bg-indigo-600 dark:bg-indigo-500'
    : percentage >= 40
    ? 'bg-amber-500'
    : 'bg-rose-500';

  return (
    <div
      id={id}
      className={`group glass-card hover-lift-card p-4 sm:p-5 rounded-2xl min-w-0 hover:border-brand-accent/40 dark:hover:border-sky-400/35 hover:shadow-[0_14px_30px_rgba(15,23,42,0.08)] dark:hover:shadow-[0_16px_36px_rgba(2,6,23,0.55)] ${className}`}
    >
      <div className="flex items-start justify-between gap-2.5 mb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-brand-accent/12 dark:bg-brand-accent/20 text-brand-600 dark:text-sky-300 border border-brand-accent/20 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
              <Target size={15} />
            </span>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 truncate">
              {title}
            </h3>
          </div>
          {subtitle && (
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-1">
              {subtitle}
            </p>
          )}
        </div>

        <div className="text-right tabular-nums shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black ${
              isCompleted
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                : 'bg-slate-900/5 dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
            }`}
          >
            {isCompleted ? <CheckCircle2 size={12} /> : null}
            {percentage}%
          </span>
          {periodLabel && (
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
              {periodLabel}
            </p>
          )}
        </div>
      </div>

      {/* Numerical values */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 mt-2 mb-2.5 tabular-nums">
        <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
          {unit ? `${unit} ` : ''}
          {formatValue(current)}
        </span>
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
          Meta: {unit ? `${unit} ` : ''}
          {formatValue(target)}
        </span>
      </div>

      {/* Progress track */}
      <div className="w-full bg-slate-200/80 dark:bg-white/10 rounded-full h-2 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>

      {/* Status note */}
      <div className="flex items-center justify-between mt-2.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
        {isCompleted ? (
          <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <CheckCircle2 size={13} /> Meta atingida com sucesso!
          </span>
        ) : (
          <span>
            Restante:{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {unit ? `${unit} ` : ''}
              {formatValue(remaining)}
            </strong>
          </span>
        )}
      </div>
    </div>
  );
};
