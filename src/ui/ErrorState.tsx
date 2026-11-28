import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export interface ErrorStateProps {
  id?: string;
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  id,
  title = 'Erro ao carregar dados',
  message = 'Ocorreu uma falha na obtenção das informações. Verifique a sua ligação ou tente novamente.',
  onRetry,
  className = '',
}) => {
  return (
    <div
      id={id}
      className={`p-8 text-center flex flex-col items-center justify-center rounded-2xl bg-red-500/8 backdrop-blur-md border border-red-500/20 ${className}`}
    >
      <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mb-3">
        <AlertTriangle size={22} />
      </div>
      <h4 className="text-sm font-black uppercase tracking-wider text-red-600 dark:text-red-400">
        {title}
      </h4>
      {message && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
          {message}
        </p>
      )}
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
        >
          <RefreshCw size={13} />
          Tentar Novamente
        </button>
      )}
    </div>
  );
};
