import React, { useState } from "react";
import { Wrench, X, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { StockItem } from "../types";

interface ScrapToPartsModalProps {
  scrapItem: StockItem;
  darkMode: boolean;
  onClose: () => void;
  onSave: (scrapItem: StockItem, parts: any[]) => Promise<void>;
}

export function ScrapToPartsModal({
  scrapItem,
  darkMode,
  onClose,
  onSave,
}: ScrapToPartsModalProps) {
  const [loading, setLoading] = useState(false);
  const [parts, setParts] = useState<any[]>([
    { name: "", sellingPrice: 0, resalePrice: 0 },
  ]);

  const addPart = () =>
    setParts([...parts, { name: "", sellingPrice: 0, resalePrice: 0 }]);
  const removePart = (index: number) =>
    setParts(parts.filter((_, i) => i !== index));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSave(scrapItem, parts);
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
        className={`relative w-full max-w-xl p-8 rounded-3xl shadow-2xl border transition-colors duration-300 ${darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-gradient rounded-xl flex items-center justify-center text-white">
              <Wrench size={20} />
            </div>
            <div>
              <h2
                className={`text-xl font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}
              >
                Desmontar Sucata
              </h2>
              <p className="text-[10px] font-bold text-brand-accent uppercase tracking-wider">
                {scrapItem.name}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2">
            {parts.map((part, index) => (
              <div
                key={index}
                className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-900/30 border-slate-700" : "bg-slate-50 border-slate-200"} space-y-3`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-brand-primary dark:text-brand-accent uppercase tracking-widest">
                    Peça #{index + 1}
                  </span>
                  {parts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePart(index)}
                      className="text-red-500 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 ml-1">
                      Nome da Peça
                    </label>
                    <input
                      required
                      type="text"
                      value={part.name}
                      onChange={(e) => {
                        const newParts = [...parts];
                        newParts[index].name = e.target.value;
                        setParts(newParts);
                      }}
                      className={`w-full px-4 py-2 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 ml-1">
                      Preço Venda
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      value={part.sellingPrice}
                      onChange={(e) => {
                        const newParts = [...parts];
                        newParts[index].sellingPrice =
                          e.target.value === ""
                            ? 0
                            : parseFloat(e.target.value);
                        setParts(newParts);
                      }}
                      className={`w-full px-4 py-2 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 ml-1">
                      Preço Revenda
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      value={part.resalePrice}
                      onChange={(e) => {
                        const newParts = [...parts];
                        newParts[index].resalePrice =
                          e.target.value === ""
                            ? 0
                            : parseFloat(e.target.value);
                        setParts(newParts);
                      }}
                      className={`w-full px-4 py-2 rounded-xl text-sm font-medium transition-all outline-none border ${darkMode ? "bg-slate-900/50 border-slate-700 text-white focus:border-brand-accent" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-brand-primary"}`}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addPart}
            className={`w-full py-3 rounded-2xl border-2 border-dashed font-black uppercase tracking-widest text-[10px] transition-all ${darkMode ? "border-slate-700 text-slate-500 hover:border-slate-600 hover:text-slate-400" : "border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-500"}`}
          >
            + Adicionar Outra Peça
          </button>

          <button
            disabled={loading}
            type="submit"
            className="w-full py-4 bg-brand-gradient text-white rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-brand-accent/20 active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? "A processar..." : "Confirmar Extração de Peças"}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
