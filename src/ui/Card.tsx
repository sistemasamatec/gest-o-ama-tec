import React from 'react';

interface CardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  footer?: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  children,
  title,
  subtitle,
  footer,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`bg-white dark:bg-[#161c28] p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm transition-all duration-200 ${className}`}
      {...props}
    >
      {title || subtitle ? (
        <div className="mb-4">
          {title && (
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
              {title}
            </h3>
          )}
          {subtitle && (
            <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 mt-1">
              {subtitle}
            </p>
          )}
        </div>
      ) : null}
      
      <div className="text-slate-700 dark:text-slate-300">
        {children}
      </div>

      {footer ? (
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/40">
          {footer}
        </div>
      ) : null}
    </div>
  );
};
