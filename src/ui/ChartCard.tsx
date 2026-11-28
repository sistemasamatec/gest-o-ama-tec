import React from 'react';
import { Download } from 'lucide-react';
import { EmptyState } from './EmptyState';

export interface ChartCardProps {
  id: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  onExportPNG?: () => void;
  exportLabel?: string;
  isEmpty?: boolean;
  emptyMessage?: string;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  id,
  title,
  subtitle,
  onExportPNG,
  exportLabel = 'Exportar PNG',
  isEmpty = false,
  emptyMessage = 'Sem dados suficientes para apresentar o gráfico no período selecionado.',
  headerActions,
  footer,
  children,
  className = '',
}) => {
  return (
    <div
      id={id}
      className={`glass-card p-5 rounded-2xl transition-all duration-200 hover:border-brand-accent/25 dark:hover:border-white/20 hover:shadow-[0_12px_30px_rgba(15,23,42,0.07)] dark:hover:shadow-[0_14px_34px_rgba(2,6,23,0.48)] flex flex-col justify-between ${className}`}
    >
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="space-y-0.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            {headerActions}
            {onExportPNG && (
              <button
                type="button"
                onClick={onExportPNG}
                className="flex items-center gap-1 px-2.5 py-1 bg-white/75 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-600 dark:text-slate-200 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border border-slate-200/70 dark:border-white/12 cursor-pointer whitespace-nowrap shrink-0"
                title={exportLabel}
              >
                <Download size={12} />
                <span>{exportLabel}</span>
              </button>
            )}
          </div>
        </div>

        {isEmpty ? (
          <EmptyState
            title="Sem dados"
            description={emptyMessage}
            className="py-12 my-2 border-none bg-white/40 dark:bg-white/[0.03]"
          />
        ) : (
          <div className="w-full">{children}</div>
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
