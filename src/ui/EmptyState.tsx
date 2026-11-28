import React from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  id?: string;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  id,
  icon,
  title,
  description,
  action,
  className = '',
}) => {
  return (
    <div
      id={id}
      className={`p-8 text-center flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200/80 dark:border-white/12 bg-white/40 dark:bg-white/[0.02] backdrop-blur-md ${className}`}
    >
      <div className="w-12 h-12 rounded-2xl bg-white/80 dark:bg-white/[0.06] border border-slate-200/60 dark:border-white/10 text-slate-400 dark:text-slate-400 flex items-center justify-center mb-3 shadow-xs">
        {icon || <Inbox size={22} />}
      </div>
      <h4 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
        {title}
      </h4>
      {description && (
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
