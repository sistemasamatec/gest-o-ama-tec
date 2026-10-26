import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

export interface KpiVariation {
  value?: number;
  label?: string;
  isPositiveGood?: boolean;
  periodLabel?: string;
  rawText?: string;
  precision?: number;
}

export interface KpiCardProps {
  id?: string;
  title: string;
  subtitle?: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  variation?: KpiVariation;
  footer?: React.ReactNode;
  loading?: boolean;
  className?: string;
  onClick?: () => void;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  id,
  title,
  subtitle,
  value,
  icon,
  badge,
  variation,
  footer,
  loading = false,
  className = '',
  onClick,
}) => {
  if (loading) {
    return (
      <div
        id={id}
        className={`bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm animate-pulse ${className}`}
      >
        <div className="flex justify-between items-start mb-3">
          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/3"></div>
          <div className="w-8 h-8 bg-slate-200 dark:bg-slate-700 rounded-xl"></div>
        </div>
        <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/2 mb-2"></div>
        <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded w-2/3"></div>
      </div>
    );
  }

  // Determine variation color and icon
  let variationColor = 'text-slate-400 dark:text-slate-500';
  let VariationIcon = Minus;

  if (variation) {
    if (variation.rawText) {
      variationColor = 'text-slate-500 dark:text-slate-400';
    } else if (typeof variation.value === 'number') {
      const isPositive = variation.value > 0;
      const isNegative = variation.value < 0;
      const isPositiveGood = variation.isPositiveGood !== false; // default true

      if (isPositive) {
        VariationIcon = ArrowUpRight;
        variationColor = isPositiveGood
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-red-500 dark:text-red-400';
      } else if (isNegative) {
        VariationIcon = ArrowDownRight;
        variationColor = isPositiveGood
          ? 'text-red-500 dark:text-red-400'
          : 'text-emerald-600 dark:text-emerald-400';
      }
    }
  }

  return (
    <div
      id={id}
      onClick={onClick}
      className={`bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm transition-all duration-200 flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md' : ''
      } ${className}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {badge && <div>{badge}</div>}
            {icon && (
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-700/50">
                {icon}
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-2">
          <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {value}
          </div>
        </div>

        {variation && (
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            {variation.rawText ? (
              <span className={`text-[11px] font-bold ${variationColor}`}>
                {variation.rawText}
              </span>
            ) : (
              <>
                <div className={`inline-flex items-center gap-0.5 text-xs font-black ${variationColor}`}>
                  <VariationIcon size={14} className="stroke-[2.5]" />
                  <span>
                    {variation.value !== undefined && variation.value > 0 ? '+' : ''}
                    {variation.value !== undefined ? variation.value.toFixed(variation.precision ?? 0) : ''}%
                  </span>
                </div>
                {variation.periodLabel && (
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {variation.periodLabel}
                  </span>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {footer && (
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/60 text-xs">
          {footer}
        </div>
      )}
    </div>
  );
};
