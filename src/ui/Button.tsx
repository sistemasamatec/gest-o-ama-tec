import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyle = 'inline-flex items-center justify-center whitespace-nowrap shrink-0 font-bold tracking-wider uppercase transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer rounded-xl select-none disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/50';
  
  const variants = {
    primary: 'bg-brand-500 text-white hover:bg-brand-600 shadow-sm shadow-brand-500/20 hover:shadow-md hover:shadow-brand-500/30 border border-brand-600/20',
    secondary: 'bg-white/75 dark:bg-white/[0.07] backdrop-blur-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.12] border border-slate-200/80 dark:border-white/12 shadow-xs hover:border-brand-accent/30',
    danger: 'bg-red-500 text-white hover:bg-red-600 shadow-sm shadow-red-500/20 hover:shadow-md hover:shadow-red-500/30 border border-red-600/20',
    success: 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm shadow-emerald-500/20 hover:shadow-md hover:shadow-emerald-500/30 border border-emerald-600/20',
    ghost: 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/[0.06]',
  };

  const sizes = {
    sm: 'text-[10px] px-3 py-1.5 gap-1.5 h-8',
    md: 'text-xs px-4 py-2.5 gap-2 h-10',
    lg: 'text-sm px-6 py-3.5 gap-2.5 h-12',
  };

  return (
    <button
      disabled={disabled || loading}
      className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : null}
      {children}
    </button>
  );
};
