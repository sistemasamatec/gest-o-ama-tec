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
      className={`bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm transition-all duration-200 flex flex-col justify-between ${className}`}
    >
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="space-y-0.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {headerActions}
            {onExportPNG && (
              <button
                type="button"
                onClick={onExportPNG}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border border-slate-200/60 dark:border-slate-700 cursor-pointer"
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
            className="py-12 my-2 border-none bg-slate-50/50 dark:bg-slate-900/30"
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
