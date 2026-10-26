import React from 'react';

export interface StatusBadgeProps {
  status?: string;
  customLabel?: string;
  showDot?: boolean;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status = '',
  customLabel,
  showDot = true,
  className = '',
}) => {
  const normalized = (status || '').toLowerCase().trim();

  let label = customLabel || status || 'Indefinido';
  let variantClasses = 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700/60';
  let dotColor = 'bg-slate-400';

  switch (normalized) {
    case 'pago':
    case 'paid':
    case 'approved':
    case 'aprovado':
    case 'concluido':
    case 'concluído':
    case 'completed':
    case 'ativo':
      variantClasses = 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      dotColor = 'bg-emerald-500';
      if (!customLabel) {
        if (normalized === 'pago') label = 'Pago';
        else if (normalized === 'approved' || normalized === 'aprovado') label = 'Aprovado';
        else if (normalized === 'concluido' || normalized === 'concluído') label = 'Concluído';
        else if (normalized === 'ativo') label = 'Ativo';
      }
      break;

    case 'pendente':
    case 'pending':
    case 'aguardando':
    case 'rascunho':
    case 'draft':
      variantClasses = 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      dotColor = 'bg-amber-500';
      if (!customLabel) {
        if (normalized === 'pendente' || normalized === 'pending') label = 'Pendente';
        else if (normalized === 'rascunho' || normalized === 'draft') label = 'Rascunho';
      }
      break;

    case 'cancelado':
    case 'cancelled':
    case 'rejeitado':
    case 'rejected':
    case 'estornado':
    case 'anulado':
    case 'recusado':
      variantClasses = 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20';
      dotColor = 'bg-red-500';
      if (!customLabel) {
        if (normalized === 'cancelado' || normalized === 'cancelled') label = 'Cancelado';
        else if (normalized === 'rejeitado' || normalized === 'rejected') label = 'Rejeitado';
        else if (normalized === 'estornado') label = 'Estornado';
        else if (normalized === 'anulado') label = 'Anulado';
      }
      break;

    case 'em_curso':
    case 'em_andamento':
    case 'in_progress':
    case 'processando':
      variantClasses = 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
      dotColor = 'bg-blue-500';
      if (!customLabel) label = 'Em Curso';
      break;

    default:
      variantClasses = 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700/60';
      dotColor = 'bg-slate-400';
      break;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-all h-[22px] whitespace-nowrap ${variantClasses} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />}
      <span>{label}</span>
    </span>
  );
};
