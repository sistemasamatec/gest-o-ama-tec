import React, { useState } from "react";
import { X, ShoppingCart, Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { ServiceOrder, Client, TechnicalReport } from "../types";
import { auth } from "../firebase";

interface TechnicalReportModalProps {
  order: ServiceOrder;
  client: Client;
  onClose: () => void;
  onConfirm: (report: TechnicalReport) => void;
}

export function TechnicalReportModal({
  order,
  client,
  onClose,
  onConfirm,
}: TechnicalReportModalProps) {
  const [attendant, setAttendant] = useState(
    auth.currentUser?.displayName ||
      auth.currentUser?.email?.split("@")[0] ||
      "Admin",
  );
  const [technician, setTechnician] = useState(order.technician || "Técnico");
  const [progressNotes, setProgressNotes] = useState("");
  const [clientVisible, setClientVisible] = useState(false);
  const [partsPurchased, setPartsPurchased] = useState<
    { name: string; cost: number; supplier: string }[]
  >([]);
  const [newPartName, setNewPartName] = useState("");
  const [newPartPrice, setNewPartPrice] = useState<number>(0);
  const [newPartSupplier, setNewPartSupplier] = useState("");

  const handleAddPart = () => {
    if (newPartName && newPartPrice > 0) {
      setPartsPurchased([
        ...partsPurchased,
        {
          name: newPartName,
          cost: newPartPrice,
          supplier: newPartSupplier || "N/A",
        },
      ]);
      setNewPartName("");
      setNewPartPrice(0);
      setNewPartSupplier("");
    }
  };

  const handleRemovePart = (index: number) => {
    setPartsPurchased(partsPurchased.filter((_, i) => i !== index));
  };

  const handleGenerate = () => {
    const report: TechnicalReport = {
      id: `REL-${Math.floor(Math.random() * 1000000)}`,
      orderId: order.id,
      clientId: client.id,
      clientName: client.name,
      date: new Date().toLocaleDateString("pt-PT"),
      equipmentType: order.equipmentType,
      brand: order.brand,
      model: order.model,
      serialNumber: order.serialNumber,
      reportedDefect: order.reportedDefect,
      technicalDiagnosis:
        order.technicalDiagnosis || "Diagnóstico em andamento.",
      cause: "Desgaste natural ou falha de componente.",
      solution: "Reparação efetuada conforme diagnóstico.",
      status: "reparado",
      recommendation: "Evitar quedas e humidade.",
      budget: order.priceCharged,
      technician: technician,
      attendant: attendant,
      partsPurchased: partsPurchased,
      progressNotes: progressNotes,
      clientVisible: clientVisible,
      createdAt: new Date().toISOString(),
    };
    onConfirm(report);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-700 max-h-[90vh] flex flex-col"
      >
        <div className="p-6 border-b border-slate-50 dark:border-slate-700 flex justify-between items-center shrink-0">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Gerar Relatório Técnico
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configurar detalhes para {order.id}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">
              Atendente
            </label>
            <input
              type="text"
              value={attendant}
              onChange={(e) => setAttendant(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm dark:text-white outline-none focus:border-indigo-300 transition-colors"
              placeholder="Nome do atendente"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">
              Técnico
            </label>
            <input
              type="text"
              value={technician}
              onChange={(e) => setTechnician(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm dark:text-white outline-none focus:border-indigo-300 transition-colors"
              placeholder="Nome do técnico"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">
              Notas de Andamento
            </label>
            <textarea
              value={progressNotes}
              onChange={(e) => setProgressNotes(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm dark:text-white outline-none focus:border-indigo-300 transition-colors resize-none h-24"
              placeholder="Descreva o andamento do conserto..."
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="clientVisible"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.target.checked)}
              className="w-4 h-4 text-indigo-600 bg-slate-50 border-slate-300 rounded focus:ring-indigo-500 dark:focus:ring-indigo-600 dark:ring-offset-slate-800 focus:ring-2 dark:bg-slate-700 dark:border-slate-600"
            />
            <label
              htmlFor="clientVisible"
              className="text-sm font-medium text-slate-900 dark:text-slate-300"
            >
              Disponibilizar ao cliente
            </label>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b border-slate-50 dark:border-slate-700 pb-1">
              <label className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Compras de Peças
              </label>
              <ShoppingCart size={14} className="text-indigo-600" />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPartName}
                  onChange={(e) => setNewPartName(e.target.value)}
                  placeholder="Nome da peça"
                  className="flex-1 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-2.5 text-xs dark:text-white outline-none focus:border-indigo-300 transition-colors"
                />
                <input
                  type="number"
                  value={newPartPrice || ""}
                  onChange={(e) => setNewPartPrice(parseFloat(e.target.value))}
                  placeholder="Preço"
                  className="w-24 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-2.5 text-xs dark:text-white outline-none focus:border-indigo-300 transition-colors"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPartSupplier}
                  onChange={(e) => setNewPartSupplier(e.target.value)}
                  placeholder="Fornecedor (ex: Mercado Informal)"
                  className="flex-1 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-2.5 text-xs dark:text-white outline-none focus:border-indigo-300 transition-colors"
                />
                <button
                  onClick={handleAddPart}
                  className="p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {partsPurchased.map((part, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {part.name}
                    </p>
                    <div className="flex items-center gap-2">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Kz {(part.cost || 0).toLocaleString()}
                      </p>
                      <span className="text-[8px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-700 rounded text-slate-600 dark:text-slate-400 uppercase font-bold">
                        {part.supplier}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemovePart(index)}
                    className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {partsPurchased.length === 0 && (
                <p className="text-[10px] text-slate-400 italic text-center py-2">
                  Nenhuma peça adicionada
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 bg-slate-50 dark:bg-slate-900/30 flex gap-3 shrink-0">
          <button
            onClick={onClose}
            className="flex-1 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleGenerate}
            className="flex-1 py-3 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-all active:scale-95"
          >
            Gerar e Baixar PDF
          </button>
        </div>
      </motion.div>
    </div>
  );
}
