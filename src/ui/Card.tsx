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
      className={`glass-card p-4 sm:p-5 rounded-2xl transition-all duration-200 hover:border-brand-accent/25 dark:hover:border-white/20 hover:shadow-[0_12px_30px_rgba(15,23,42,0.07)] dark:hover:shadow-[0_14px_34px_rgba(2,6,23,0.48)] ${className}`}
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
