import React, { useState } from "react";
import { motion } from "motion/react";
import { X, Trash2 } from "lucide-react";
import { Invoice, InvoiceItem, InvoiceCategory } from "../types";
import { safeFmt } from "../lib/utils";
import { generateInvoiceSecurityData } from "../lib/agtUtils";

interface CreditDebitNoteModalProps {
  invoice: Invoice;
  type: "Nota de Crédito" | "Nota de Débito";
  onClose: () => void;
  onConfirm: (
    note: Invoice,
  ) => Promise<{ invoiceId: string; invoiceNumber: string } | void>;
}

export function CreditDebitNoteModal({
  invoice,
  type,
  onClose,
  onConfirm,
}: CreditDebitNoteModalProps) {
  const [reason, setReason] = useState("");
  const [category, setCategory] = useState<InvoiceCategory>(
    invoice.category || "SRV",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [items, setItems] = useState<InvoiceItem[]>(
    invoice.items.map((item) => ({ ...item })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const subtotal = items.reduce((acc, item) => acc + item.total, 0);
  const taxAmount = items.reduce(
    (acc, item) => acc + (item.total * (item.taxRate || 0)) / 100,
    0,
  );
  const totalAmount = subtotal + taxAmount;

  const handleGenerate = async () => {
    if (!reason.trim()) {
      setErrors({ reason: "O motivo é obrigatório" });
      return;
    }
    setIsSaving(true);
    try {
      const year = new Date().getFullYear();
      const typePrefix = type === "Nota de Crédito" ? "NC" : "ND";
      const sequence = Math.floor(Math.random() * 9000) + 1000;
      const noteNo = `${typePrefix} ${category}/${year}/${sequence}`;
      const dateStr = new Date().toISOString().split("T")[0];
      const systemEntryDate = new Date()
        .toISOString()
        .replace("T", " ")
        .split(".")[0];

      const securityData = await generateInvoiceSecurityData(
        dateStr,
        systemEntryDate,
        noteNo,
        totalAmount
      );

      const { id: _originalInvoiceId, ...invoiceBase } = invoice as any;

      const note: Invoice = {
        ...invoiceBase,
        invoiceNo: noteNo,
        invoiceNumber: noteNo,
        type,
        date: dateStr,
        dueDate: dateStr,
        systemEntryDate: systemEntryDate,
        status: "pago",
        subtotal,
        taxAmount,
        totalAmount,
        netTotal: totalAmount,
        items,
        invoiceType: type,
        refInvoiceId: invoice.id,
        refInvoiceNumber: invoice.invoiceNumber || invoice.invoiceNo || invoice.id,
        relatedInvoiceId: invoice.invoiceNumber || invoice.invoiceNo || invoice.id,
        reason,
        cancellationReason: reason,
        companyId: invoice.companyId,
        hash: securityData.hash,
        hashControl: securityData.hashControl,
        softwareCertificateNo: securityData.softwareCertificateNo,
        assinaturaDigital: securityData.assinaturaDigital,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        category: category,
      };

      const result = await onConfirm(note);
      onClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  if (showPreview) {
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-700"
        >
          <div className="p-8 border-b border-slate-50 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/20">
            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Pré-visualização: {type}
              </h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                Documento retificativo para {invoice.invoiceNo || invoice.id}
              </p>
            </div>
            <button
              onClick={() => setShowPreview(false)}
              className="p-2 hover:bg-white dark:hover:bg-slate-800 rounded-full transition-colors text-slate-400 shadow-sm"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-10 space-y-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Cliente
                </p>
                <p className="text-sm font-black text-slate-900 dark:text-white uppercase">
                  {invoice.clientName}
                </p>
                <p className="text-xs font-bold text-slate-500">
                  NIF: {invoice.clientNif}
                </p>
                <p className="text-xs font-medium text-slate-400">
                  {invoice.clientAddress}
                </p>
              </div>
              <div className="text-right space-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Motivo
                </p>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 italic">
                  "{reason}"
                </p>
              </div>
            </div>

            <table className="w-full text-left border-collapse erp-table">
              <thead>
                <tr className="border-b-2 border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                  <th className="py-4">Descrição</th>
                  <th className="py-4 text-center">Qtd</th>
                  <th className="py-4 text-right">Preço</th>
                  <th className="py-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
                {items.map((item, i) => (
                  <tr key={i} className="text-xs">
                    <td className="py-4 font-bold text-slate-700 dark:text-slate-300">
                      {item.description}
                    </td>
                    <td className="py-4 text-center font-medium text-slate-500">
                      {item.quantity}
                    </td>
                    <td className="py-4 text-right font-medium text-slate-500">
                      Kz {safeFmt(item.unitPrice)}
                    </td>
                    <td className="py-4 text-right font-black text-slate-900 dark:text-white">
                      Kz {safeFmt(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end pt-6 border-t border-slate-100 dark:border-slate-700">
              <div className="w-64 space-y-3">
                <div className="flex justify-between text-xs font-bold text-slate-500">
                  <span className="uppercase tracking-widest">Subtotal:</span>
                  <span>Kz {safeFmt(subtotal)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-500">
                  <span className="uppercase tracking-widest">Impostos:</span>
                  <span>Kz {safeFmt(taxAmount)}</span>
                </div>
                <div className="flex justify-between text-lg font-black text-brand-accent pt-3 border-t-2 border-slate-100 dark:border-slate-700">
                  <span className="uppercase tracking-tighter">Total:</span>
                  <span>Kz {safeFmt(totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-8 bg-slate-50 dark:bg-slate-900/30 flex gap-4">
            <button
              onClick={() => setShowPreview(false)}
              className="flex-1 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-50 transition-all active:scale-95 shadow-sm"
            >
              Voltar
            </button>
            <button
              onClick={handleGenerate}
              className="flex-1 py-4 bg-brand-gradient text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-brand-accent/20 hover:opacity-90 transition-all active:scale-95"
            >
              Confirmar e Emitir
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-700"
      >
        <div className="p-8 border-b border-slate-50 dark:border-slate-700 flex justify-between items-center">
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
              {type}
            </h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Retificar fatura {invoice.invoiceNo || invoice.id}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto no-scrollbar">
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as InvoiceCategory)}
                className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/20 transition-all dark:text-white appearance-none"
              >
                <option value="SRV">Serviços (SRV)</option>
                <option value="COM">Comércio (COM)</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Motivo da Retificação
              </label>
              <textarea
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (errors.reason) setErrors({});
                }}
                placeholder="Ex: Erro no valor, Devolução de mercadoria, etc..."
                className={`w-full px-5 py-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border ${errors.reason ? "border-red-500" : "border-slate-100 dark:border-slate-700"} text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/20 transition-all dark:text-white min-h-[100px]`}
              />
              {errors.reason && (
                <p className="text-[10px] font-bold text-red-500 ml-1 uppercase">
                  {errors.reason}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between ml-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Itens a Retificar
              </label>
              <p className="text-[10px] font-bold text-brand-accent uppercase">
                Kz {safeFmt(totalAmount)}
              </p>
            </div>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <p className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-tight">
                      {item.description}
                    </p>
                    <button
                      onClick={() =>
                        setItems(items.filter((_, i) => i !== idx))
                      }
                      className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                        Qtd
                      </p>
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 0;
                          const newItems = [...items];
                          newItems[idx].quantity = val;
                          newItems[idx].total = val * item.unitPrice;
                          setItems(newItems);
                        }}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-brand-accent/20 transition-all dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                        Preço
                      </p>
                      <input
                        type="number"
                        value={item.unitPrice}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          const newItems = [...items];
                          newItems[idx].unitPrice = val;
                          newItems[idx].total = val * item.quantity;
                          setItems(newItems);
                        }}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-brand-accent/20 transition-all dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                        Total
                      </p>
                      <p className="px-3 py-2 text-xs font-black text-slate-900 dark:text-white">
                        Kz {safeFmt(item.total)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-8 bg-slate-50 dark:bg-slate-900/30 flex gap-4">
          <button
            onClick={onClose}
            className="flex-1 py-4 text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl transition-all"
          >
            Cancelar
          </button>
          <button
            onClick={() => setShowPreview(true)}
            className="flex-1 py-4 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-300 transition-all shadow-sm"
          >
            Pré-visualizar
          </button>
          <button
            onClick={handleGenerate}
            disabled={isSaving || items.length === 0}
            className={`flex-1 py-4 bg-brand-gradient text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-brand-accent/20 transition-all active:scale-95 flex items-center justify-center gap-2 ${isSaving || items.length === 0 ? "opacity-70 cursor-not-allowed" : "hover:opacity-90"}`}
          >
            {isSaving ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <span>Emitir</span>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
