import React from 'react';
import { Calendar, Filter, RefreshCw } from 'lucide-react';

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterBarProps {
  id?: string;
  startDate?: string;
  endDate?: string;
  onStartDateChange?: (date: string) => void;
  onEndDateChange?: (date: string) => void;
  selectedCategory?: string;
  categories?: FilterOption[] | string[];
  onCategoryChange?: (category: string) => void;
  categoryLabel?: string;
  onReset?: () => void;
  resultCount?: number;
  resultLabel?: string;
  extraFilters?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  id,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  selectedCategory,
  categories,
  onCategoryChange,
  categoryLabel = 'Todas Categorias',
  onReset,
  resultCount,
  resultLabel = 'registos filtrados',
  extraFilters,
  actions,
  className = '',
}) => {
  return (
    <div
      id={id}
      className={`glass-card p-3.5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Date range pickers */}
        {(onStartDateChange || onEndDateChange) && (
          <div className="flex items-center gap-1.5 bg-white/70 dark:bg-white/[0.05] px-3 py-1.5 rounded-xl border border-slate-200/70 dark:border-white/10">
            <Calendar size={13} className="text-slate-400 shrink-0" />
            {onStartDateChange && (
              <input
                type="date"
                value={startDate || ''}
                onChange={(e) => onStartDateChange(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer focus:border-transparent focus:ring-0"
                title="Data Inicial"
              />
            )}
            <span className="text-slate-400 text-xs font-bold">até</span>
            {onEndDateChange && (
              <input
                type="date"
                value={endDate || ''}
                onChange={(e) => onEndDateChange(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer focus:border-transparent focus:ring-0"
                title="Data Final"
              />
            )}
          </div>
        )}

        {/* Category selector */}
        {categories && onCategoryChange && (
          <div className="flex items-center gap-1.5 bg-white/70 dark:bg-white/[0.05] px-3 py-1.5 rounded-xl border border-slate-200/70 dark:border-white/10">
            <Filter size={13} className="text-slate-400 shrink-0" />
            <select
              value={selectedCategory || 'all'}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer max-w-[150px] focus:border-transparent focus:ring-0"
            >
              <option value="all">{categoryLabel}</option>
              {categories.map((cat) => {
                const isObj = typeof cat === 'object';
                const val = isObj ? cat.value : cat;
                const lab = isObj ? cat.label : cat;
                return (
                  <option key={val} value={val}>
                    {lab}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        {extraFilters}

        {/* Reset button */}
        {onReset && (
          <button
            onClick={onReset}
            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
            title="Repor Filtros"
          >
            <RefreshCw size={13} />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between md:justify-end gap-3">
        {resultCount !== undefined && (
          <div className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400">
            {resultCount} {resultLabel}
          </div>
        )}

        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
};
