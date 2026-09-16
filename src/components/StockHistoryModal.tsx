import React from 'react';
import { StockMovement } from '../types';
import { X, ArrowRight } from 'lucide-react';

interface StockHistoryModalProps {
  itemId: string;
  itemName: string;
  movements: StockMovement[];
  onClose: () => void;
}

export function StockHistoryModal({ itemId, itemName, movements, onClose }: StockHistoryModalProps) {
  const itemMovements = movements.filter(m => m.itemId === itemId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const formatDate = (isoStr: string) => {
     try {
       const d = new Date(isoStr);
       return new Intl.DateTimeFormat('pt-AO', {
          dateStyle: 'short',
          timeStyle: 'short'
       }).format(d);
     } catch(e) {
       return isoStr;
     }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-2xl h-[80vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-700">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Histórico de Movimentações
            </h3>
            <p className="text-xs text-slate-500">{itemName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {itemMovements.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500">
              Sem histórico registado.
            </div>
          ) : (
            <div className="space-y-3">
              {itemMovements.map((movement) => (
                <div key={movement.id} className="p-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 rounded-xl flex gap-4 items-center">
                  <div className={`p-2 rounded-lg font-bold text-xs ${
                    movement.type === 'in' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400' :
                    movement.type === 'out' ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400' :
                    'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400'
                  }`}>
                    {movement.type === 'in' ? 'ENTRADA' : movement.type === 'out' ? 'SAÍDA' : 'AJUSTE'}
                  </div>
                  
                  <div className="flex-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{movement.reason}</p>
                    <p className="text-xs text-slate-500">Por: {movement.createdBy} • {formatDate(movement.createdAt)}</p>
                  </div>
                  
                  <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    <span className="text-sm font-medium text-slate-500">{movement.previousQuantity}</span>
                    <ArrowRight size={12} className="text-slate-400" />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{movement.newQuantity}</span>
                  </div>
                  
                  <div className="text-right ml-2 w-16">
                     <span className={`text-sm font-bold ${movement.newQuantity > movement.previousQuantity ? 'text-emerald-500' : 'text-red-500'}`}>
                       {movement.newQuantity > movement.previousQuantity ? '+' : ''}{movement.newQuantity - movement.previousQuantity}
                     </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
