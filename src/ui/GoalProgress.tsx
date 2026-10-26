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
      className={`bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm ${className}`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
              <Target size={16} />
            </span>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
              {title}
            </h3>
          </div>
          {subtitle && (
            <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 mt-1">
              {subtitle}
            </p>
          )}
        </div>

        <div className="text-right">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black ${
              isCompleted
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {isCompleted ? <CheckCircle2 size={12} /> : null}
            {percentage}%
          </span>
          {periodLabel && (
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">
              {periodLabel}
            </p>
          )}
        </div>
      </div>

      {/* Numerical values */}
      <div className="flex items-baseline justify-between gap-2 mt-2 mb-2">
        <div>
          <span className="text-lg font-black text-slate-900 dark:text-white">
            {unit ? `${unit} ` : ''}
            {formatValue(current)}
          </span>
          <span className="text-xs font-bold text-slate-400 ml-1">
            / {unit ? `${unit} ` : ''}
            {formatValue(target)}
          </span>
        </div>
      </div>

      {/* Progress track */}
      <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>

      {/* Status note */}
      <div className="flex items-center justify-between mt-3 text-[11px] font-bold text-slate-500 dark:text-slate-400">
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
