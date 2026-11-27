import React, { useState } from 'react';
import { StockItem } from '../types';
import { X } from 'lucide-react';
import { toast } from 'sonner';

interface StockAdjustModalProps {
  item: StockItem;
  onClose: () => void;
  onSave: (itemId: string, newQuantity: number, reason: string) => Promise<void>;
}

export function StockAdjustModal({ item, onClose, onSave }: StockAdjustModalProps) {
  const [quantity, setQuantity] = useState(item.quantity);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity === item.quantity) {
      toast.warning("A nova quantidade é idêntica à quantidade atual. Altere o valor para ajustar o stock.");
      return;
    }
    if (!reason.trim()) {
      toast.warning("Por favor, introduza uma razão para o ajuste.");
      return;
    }
    
    setLoading(true);
    try {
      await onSave(item.id, quantity, reason);
      onClose();
    } catch (e) {
      console.error(e);
      toast.error("Erro ao salvar ajuste");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-700">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Ajustar Stock: {item.name}
          </h3>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 flex flex-col gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 uppercase">
              Quantidade Atual
            </label>
            <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-sm opacity-70">
              {item.quantity}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 uppercase">
              Nova Quantidade
            </label>
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 dark:text-white"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 uppercase">
              Razão (Ex: Desperdício, Oferta, Recontagem)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 dark:text-white min-h-[80px]"
              required
              placeholder="Justificativa para a alteração..."
            />
          </div>
          
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-bold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-brand-gradient text-white rounded-xl font-bold hover:shadow-lg hover:shadow-brand-accent/20 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              {loading ? "A Salvar..." : "Salvar Ajuste"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
