import React, { useState } from "react";
import { Plus, X } from "lucide-react";
import { motion } from "motion/react";

interface PurchaseModalProps {
  darkMode: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
}

export function PurchaseModal({
  darkMode,
  onClose,
  onSave,
}: PurchaseModalProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    supplierType: "formal" as "formal" | "informal",
    supplierName: "",
    supplierNif: "",
    itemName: "",
    quantity: 1,
    purchasePrice: 0,
    sellingPrice: 0,
    resalePrice: 0,
    itemType: "part" as "part" | "scrap" | "material_empresa" | "componente",
    paymentMethod: "cash" as "cash" | "transfer" | "multicaixa",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className={`relative w-full max-w-lg p-8 rounded-3xl shadow-2xl border transition-colors duration-300 ${darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-gradient rounded-xl flex items-center justify-center text-white">
              <Plus size={20} />
            </div>
            <h2
              className={`text-xl font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}
            >
              Nova Compra de Stock
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                Tipo de Fornecedor
              </label>
              <div className="flex gap-2">
                {(["formal", "informal"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      setFormData({ ...formData, supplierType: type })
                    }
                    className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                      formData.supplierType === type
                        ? "bg-brand-gradient text-white shadow-lg shadow-brand-accent/20"
                        : darkMode
                          ? "bg-slate-700 text-slate-400"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {type === "formal" ? "Formal (NIF)" : "Mercado Informal"}
                  </button>
                ))}
              </div>
            </div>

            {formData.supplierType === "formal" && (
              <>
                <div className="col-span-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                    Nome do Fornecedor
                  </label>
                  <input
                    required
                    type="text"
                    value={formData.supplierName}
                    onChange={(e) =>
                      setFormData({ ...formData, supplierName: e.target.value })
                    }
                    className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                    NIF do Fornecedor
                  </label>
                  <input
                    required
                    type="text"
                    value={formData.supplierNif}
                    onChange={(e) =>
                      setFormData({ ...formData, supplierNif: e.target.value })
                    }
                    className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
                  />
                </div>
              </>
            )}

            <div className="col-span-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                Nome do Item
              </label>
              <input
                required
                type="text"
                value={formData.itemName}
                onChange={(e) =>
                  setFormData({ ...formData, itemName: e.target.value })
                }
                className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                Quantidade
              </label>
              <input
                required
                type="number"
                min="1"
                value={formData.quantity}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    quantity: parseInt(e.target.value),
                  })
                }
                className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                Tipo de Item
              </label>
              <select
                value={formData.itemType}
                onChange={(e) =>
                  setFormData({ ...formData, itemType: e.target.value as any })
                }
                className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
              >
                <option value="part">Peça</option>
                <option value="scrap">Sucata (p/ Desmontar)</option>
                <option value="material_empresa">Material Empresa</option>
                <option value="componente">Componente</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                Preço Custo (Total)
              </label>
              <input
                required
                type="number"
                min="0"
                value={formData.purchasePrice}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    purchasePrice: parseFloat(e.target.value),
                  })
                }
                className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                Preço Venda (Unit.)
              </label>
              <input
                required
                type="number"
                min="0"
                value={formData.sellingPrice}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    sellingPrice: parseFloat(e.target.value),
                  })
                }
                className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                Preço Revenda (Unit.)
              </label>
              <input
                required
                type="number"
                min="0"
                value={formData.resalePrice}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    resalePrice: parseFloat(e.target.value),
                  })
                }
                className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase mb-1.5 ml-1">
                Pagamento
              </label>
              <select
                value={formData.paymentMethod}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    paymentMethod: e.target.value as any,
                  })
                }
                className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
              >
                <option value="cash">Dinheiro</option>
                <option value="transfer">Transferência</option>
                <option value="multicaixa">Multicaixa</option>
              </select>
            </div>
          </div>

          <button
            disabled={loading}
            type="submit"
            className="w-full py-4 bg-brand-gradient text-white rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-brand-accent/20 active:scale-95 transition-all disabled:opacity-50 mt-4"
          >
            {loading ? "A processar..." : "Confirmar Compra"}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
