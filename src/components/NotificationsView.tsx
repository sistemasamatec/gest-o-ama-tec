import React, { useState } from "react";
import { NotificationConfig } from "../types";
import {
  Bell,
  MessageCircle,
  Mail,
  Smartphone,
  Plus,
  Save,
  Trash2,
  CheckCircle2,
  XCircle,
  Settings2,
  Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "../contexts/AuthContext";

const maskCurrencyText = (text: string, isTecnico: boolean): string => {
  if (!isTecnico || !text) return text;
  
  const lower = text.toLowerCase();
  
  // If the text is purely or mainly about a value update or proposal acceptance, return generic terms:
  if (lower.includes("kz")) {
    if (lower.includes("aprovado") || lower.includes("aprovação")) {
      return "Orçamento aprovado";
    }
    if (lower.includes("rejeitado") || lower.includes("rejeição")) {
      return "Orçamento rejeitado";
    }
    if (lower.includes("aceitou") || lower.includes("aceite")) {
      return "Proposta de orçamento aceite";
    }
    if (lower.includes("alter") || lower.includes("atualiz") || lower.includes("defin") || lower.includes("mud") || lower.includes("orçamento")) {
      return "Orçamento atualizado";
    }
  }

  let cleaned = text;
  cleaned = cleaned.replace(/(no valor de|no total de)\s+Kz\s?\d+([\s\.]\d+)*/gi, "");
  cleaned = cleaned.replace(/(de|por)\s+Kz\s?\d+([\s\.]\d+)*/gi, "");
  cleaned = cleaned.replace(/Kz\s?\d+([\s\.]\d+)*/gi, "[Valor Oculto]");
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  
  return cleaned;
};

export function NotificationsView({
  configs,
  onUpdate,
  onDelete,
  onAdd,
}: {
  configs: NotificationConfig[];
  onUpdate: (config: NotificationConfig) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
}) {
  const { currentUserData } = useAuth();
  const isTecnico = currentUserData?.role === "tecnico";
  const [editingId, setEditingId] = useState<string | null>(null);

  const getTriggerLabel = (trigger: string) => {
    switch (trigger) {
      case "os_created":
        return "OS Criada";
      case "os_status_change":
        return "Alteração de Status da OS";
      case "invoice_created":
        return "Fatura Criada";
      case "payment_received":
        return "Pagamento Recebido";
      default:
        return trigger;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "whatsapp":
        return <MessageCircle size={18} className="text-emerald-500" />;
      case "sms":
        return <Smartphone size={18} className="text-blue-500" />;
      case "email":
        return <Mail size={18} className="text-rose-500" />;
      default:
        return <Bell size={18} />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
            Notificações Automáticas
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
            Configure gatilhos de comunicação com clientes
          </p>
        </div>
        <button
          onClick={onAdd}
          className="bg-brand-gradient text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-brand-accent/20 flex items-center gap-2 active:scale-95 transition-all"
        >
          <Plus size={18} />
          Novo Gatilho
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {configs.map((config) => (
          <motion.div
            layout
            key={config.id}
            className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
                  {getTypeIcon(config.type)}
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    {getTriggerLabel(config.trigger)}
                  </h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {config.type?.toUpperCase() || 'DESCONHECIDO'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    onUpdate({ ...config, enabled: !config.enabled })
                  }
                  className={`w-12 h-6 rounded-full transition-all relative ${config.enabled ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"}`}
                >
                  <div
                    className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${config.enabled ? "left-7" : "left-1"}`}
                  />
                </button>
                <button
                  onClick={() => onDelete(config.id)}
                  className="p-2 text-slate-400 hover:text-rose-500 rounded-xl transition-all"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-2 mb-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  <Zap size={12} className="text-brand-primary dark:text-sky-400" />
                  Template da Mensagem
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed italic">
                  "{maskCurrencyText(config.template, isTecnico)}"
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 text-[8px] font-black uppercase tracking-widest rounded-lg">
                  [CLIENTE]
                </span>
                <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 text-[8px] font-black uppercase tracking-widest rounded-lg">
                  [OS_ID]
                </span>
                <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 text-[8px] font-black uppercase tracking-widest rounded-lg">
                  [STATUS]
                </span>
                <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 text-[8px] font-black uppercase tracking-widest rounded-lg">
                  [EQUIPAMENTO]
                </span>
              </div>
            </div>
          </motion.div>
        ))}

        {configs.length === 0 && (
          <div className="col-span-full text-center py-20 bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
            <Bell className="mx-auto text-slate-200 mb-4" size={48} />
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Nenhuma notificação configurada
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Adicione gatilhos para automatizar a comunicação com os seus
              clientes.
            </p>
          </div>
        )}
      </div>

      <div className="bg-brand-primary/5 dark:bg-sky-500/10 p-6 rounded-3xl border border-brand-primary/10 dark:border-sky-500/25">
        <div className="flex items-center gap-3 mb-4">
          <Settings2 className="text-brand-primary dark:text-sky-400" size={24} />
          <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Configurações de API
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              WhatsApp API Key
            </label>
            <input
              type="password"
              value="••••••••••••••••"
              readOnly
              className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl text-xs outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              SMS Gateway ID
            </label>
            <input
              type="text"
              value="AMATEC_SMS_01"
              readOnly
              className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl text-xs outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              Email SMTP Server
            </label>
            <input
              type="text"
              value="Configurado via servidor (não exposto)"
              readOnly
              className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl text-xs outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
