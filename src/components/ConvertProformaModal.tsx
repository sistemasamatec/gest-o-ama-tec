import React, { useState } from "react";
import {
  X,
  ArrowRightLeft,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Lock,
  RefreshCw,
  Info,
} from "lucide-react";
import { motion } from "motion/react";
import { Invoice } from "../types";

interface ConvertProformaModalProps {
  proforma: Invoice;
  companyInfo?: any;
  onClose: () => void;
  onConfirm: (customReason: string) => Promise<void>;
}

export const ConvertProformaModal: React.FC<ConvertProformaModalProps> = ({
  proforma,
  companyInfo,
  onClose,
  onConfirm,
}) => {
  const [customReason, setCustomReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatKz = (val: number) => {
    return new Intl.NumberFormat("pt-AO", {
      style: "currency",
      currency: "AOA",
      minimumFractionDigits: 2,
    }).format(val || 0);
  };

  const totalAmount = Number(proforma.totalAmount || proforma.netTotal || 0);
  const proformaNo = proforma.invoiceNumber || proforma.invoiceNo || proforma.id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(customReason);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Erro ao converter Pro Forma em Fatura Final.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-cyan-50/50 dark:bg-cyan-950/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-600/10 dark:bg-cyan-400/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Conversão de Pro Forma em Fatura Final
              </h3>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Norma Interna de Substituição Fiscal & Conciliação
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-2 hover:bg-white dark:hover:bg-slate-800 rounded-full transition-colors text-slate-400 shadow-xs"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1 custom-scrollbar">
          {error && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Resumo da Pro Forma Atual */}
          <div className="bg-slate-50 dark:bg-slate-950/50 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800/80 space-y-3">
            <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-800 text-xs">
              <span className="font-semibold text-slate-500">Documento de Origem:</span>
              <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-cyan-600" />
                {proformaNo}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Cliente:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{proforma.clientName}</span>
                <span className="text-[10px] text-slate-400 block">NIF: {proforma.clientNif || "Consumidor Final"}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block text-[11px]">Valor Total:</span>
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {formatKz(totalAmount)}
                </span>
                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 mt-1">
                  Pagamento Confirmado
                </span>
              </div>
            </div>
          </div>

          {/* O que acontecerá automaticamente */}
          <div className="border border-cyan-100 dark:border-cyan-900/60 bg-cyan-50/30 dark:bg-cyan-950/20 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-cyan-900 dark:text-cyan-300">
              <Info className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Ações que serão executadas atomicamente:</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pl-6 list-disc">
              <li>
                Emissão da <strong>Nota de Cancelamento</strong> referenciando a Pro Forma {proformaNo}.
              </li>
              <li>
                Emissão da <strong>Fatura Final</strong> com a numeração sequencial da série ativa.
              </li>
              <li>
                <strong>Reassociação direta dos pagamentos</strong> sem duplicação de saldo no Caixa ou Banco.
              </li>
              <li>
                <strong>Trancamento irreversível</strong> da Pro Forma original para auditoria fiscal.
              </li>
            </ul>
          </div>

          {/* Observação Adicional Opcional */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Observação / Motivo Opcional
            </label>
            <textarea
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Ex: Conversão autorizada pelo cliente para efeitos de dedução fiscal..."
              rows={2}
              className="w-full p-3 border rounded-xl bg-white dark:bg-slate-950 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 outline-hidden transition"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex items-center gap-2 px-5 py-2.5 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow-lg shadow-cyan-600/20 active:scale-95"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Processando Conversão...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirmar e Emitir Fatura Final</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
