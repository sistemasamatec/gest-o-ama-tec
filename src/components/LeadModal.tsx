import React, { useState, useEffect } from "react";
import { X, Save } from "lucide-react";
import { Lead } from "../types";
import { InputField, TextAreaField } from "./FormFields";

interface LeadModalProps {
  lead?: Lead | null;
  onClose: () => void;
  onSave: (lead: Omit<Lead, "id" | "createdAt">) => void;
  darkMode?: boolean;
}

export function LeadModal({ lead, onClose, onSave, darkMode }: LeadModalProps) {
  const [formData, setFormData] = useState<Partial<Lead>>({
    name: "",
    company: "",
    email: "",
    phone: "",
    stage: "prospeccao",
    value: 0,
    expectedCloseDate: "",
    source: "",
    notes: "",
  });

  useEffect(() => {
    if (lead) {
      setFormData(lead);
    }
  }, [lead]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.phone) return;

    onSave(formData as Omit<Lead, "id" | "createdAt">);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div
        className={`w-full max-w-lg ${darkMode ? "bg-slate-900" : "bg-white"} rounded-2xl shadow-xl overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <h2 className="text-xl font-bold dark:text-white">
            {lead ? "Editar Lead" : "Nova Lead"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <InputField
                label="Nome *"
                value={formData.name || ""}
                onChange={(v) => setFormData({ ...formData, name: v })}
                required
              />
              <InputField
                label="Empresa"
                value={formData.company || ""}
                onChange={(v) => setFormData({ ...formData, company: v })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <InputField
                label="Email"
                type="email"
                value={formData.email || ""}
                onChange={(v) => setFormData({ ...formData, email: v })}
              />
              <InputField
                label="Telemóvel *"
                value={formData.phone || ""}
                onChange={(v) => setFormData({ ...formData, phone: v })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Fase
                </label>
                <select
                  value={formData.stage}
                  onChange={(e) =>
                    setFormData({ ...formData, stage: e.target.value as any })
                  }
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-brand-500 transition-colors"
                >
                  <option value="prospeccao">Prospecção</option>
                  <option value="qualificacao">Qualificação</option>
                  <option value="proposta">Proposta</option>
                  <option value="negociacao">Negociação</option>
                  <option value="fechado_ganho">Ganho (Convertido)</option>
                  <option value="fechado_perdido">Perdido</option>
                </select>
              </div>
              <InputField
                label="Valor (AOA)"
                type="number"
                value={formData.value || ""}
                onChange={(v) => setFormData({ ...formData, value: Number(v) })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <InputField
                label="Fecho Previsto"
                type="date"
                value={formData.expectedCloseDate || ""}
                onChange={(v) =>
                  setFormData({ ...formData, expectedCloseDate: v })
                }
              />
              <InputField
                label="Fonte (Ex: Instagram, Indicação)"
                value={formData.source || ""}
                onChange={(v) => setFormData({ ...formData, source: v })}
              />
            </div>

            <TextAreaField
              label="Notas e Observações"
              placeholder=""
              value={formData.notes || ""}
              onChange={(v) => setFormData({ ...formData, notes: v })}
              rows={3}
            />
          </div>

          <div className="mt-8 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 text-sm font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-2 py-3 flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-bold transition-all shadow-sm shadow-brand-500/20"
            >
              <Save size={18} />
              Guardar Lead
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
