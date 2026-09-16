import React, { useMemo } from "react";
import { ServiceOrder, Client, AppUser } from "../types";
import { ClipboardList, Smartphone, Clock, Calendar, User, UserCheck, Search, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";

interface MyOSOfTodayProps {
  orders: ServiceOrder[];
  clients: Client[];
  currentUserData: AppUser | null;
  onDetail: (id: string) => void;
  darkMode: boolean;
}

export function MyOSOfToday({
  orders,
  clients,
  currentUserData,
  onDetail,
  darkMode,
}: MyOSOfTodayProps) {
  const todayOrders = useMemo(() => {
    if (!currentUserData) return [];
    
    const today = new Date();
    const todayStr = today.toDateString();

    return orders.filter((order) => {
      // 1. Check if assigned to this technician
      const nameMatch = currentUserData.name && (
        order.technician === currentUserData.name ||
        order.secondaryTechnician === currentUserData.name ||
        order.technicalName === currentUserData.name ||
        order.team?.some(member => member.name === currentUserData.name || member.id === currentUserData.uid)
      );

      if (!nameMatch) return false;

      // 2. Check if today's date
      if (!order.createdAt) return false;
      const orderDate = new Date(order.createdAt);
      return orderDate.toDateString() === todayStr;
    });
  }, [orders, currentUserData]);

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "entrada":
      case "aberto":
        return "bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300 border border-slate-200/50 dark:border-slate-600/30";
      case "diagnostico":
        return "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 border border-blue-200/50 dark:border-blue-800/30";
      case "orcamento":
        return "bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400 border border-orange-200/50 dark:border-orange-800/30";
      case "aprovacao":
      case "aprovado":
        return "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400 border border-purple-200/50 dark:border-purple-800/30";
      case "aguardando_peca":
        return "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/30";
      case "reparacao":
        return "bg-brand-accent/10 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent border border-brand-accent/20";
      case "teste":
        return "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400 border border-yellow-200/50 dark:border-yellow-800/30";
      case "irreparavel":
        return "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 border border-red-200/50 dark:border-red-800/30";
      case "entrega":
      case "concluido":
        return "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/30";
      default:
        return "bg-slate-100 text-slate-600 border border-slate-200";
    }
  };

  const getStatusLabel = (status?: string) => {
    if (!status) return "N/A";
    switch (status) {
      case "aguardando_peca":
        return "Aguardando Peça";
      case "irreparavel":
        return "Irreparável";
      case "aprovacao":
        return "Aprovação";
      case "reparacao":
        return "Reparação";
      case "diagnostico":
        return "Diagnóstico";
      case "orcamento":
        return "Orçamento";
      case "entrada":
        return "Entrada";
      case "aberto":
        return "Aberto";
      case "concluido":
        return "Concluído";
      case "entrega":
        return "Pronto p/ Entrega";
      case "teste":
        return "Fase de Testes";
      default:
        return status.toUpperCase();
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto px-4 py-6">
      {/* Welcome Banner */}
      <div className={`p-6 rounded-2xl border transition-all ${darkMode ? "bg-slate-900/60 border-slate-800/50" : "bg-white border-slate-100"} shadow-sm`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-black tracking-widest text-brand-accent uppercase">
              Área do Técnico
            </span>
            <h2 className={`text-xl font-bold tracking-tight mt-1 ${darkMode ? "text-white" : "text-slate-900"}`}>
              Olá, {currentUserData?.name || "Técnico"}!
            </h2>
            <p className={`text-xs mt-1 ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
              Aqui estão as suas Ordens de Serviço agendadas ou criadas com data de hoje.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-brand-accent/5 dark:bg-brand-accent/10 text-brand-accent px-4 py-2 rounded-xl border border-brand-accent/10">
            <Calendar size={16} />
            <span className="text-xs font-bold font-mono">
              {new Date().toLocaleDateString("pt-PT", {
                day: "numeric",
                month: "long",
                year: "numeric"
              })}
            </span>
          </div>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className={`p-4 rounded-xl border flex items-center gap-4 transition-colors ${darkMode ? "bg-slate-900/40 border-slate-800/40" : "bg-white border-slate-100"}`}>
          <div className="p-3 rounded-lg bg-brand-accent/10 text-brand-accent">
            <ClipboardList size={20} />
          </div>
          <div>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? "text-slate-500" : "text-slate-400"}`}>
              OS de Hoje
            </p>
            <p className={`text-2xl font-black ${darkMode ? "text-white" : "text-slate-800"}`}>
              {todayOrders.length}
            </p>
          </div>
        </div>

        <div className={`p-4 rounded-xl border flex items-center gap-4 transition-colors ${darkMode ? "bg-slate-900/40 border-slate-800/40" : "bg-white border-slate-100"}`}>
          <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-500">
            <UserCheck size={20} />
          </div>
          <div>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? "text-slate-500" : "text-slate-400"}`}>
              Concluídas Hoje
            </p>
            <p className={`text-2xl font-black ${darkMode ? "text-emerald-500" : "text-emerald-600"}`}>
              {todayOrders.filter(o => o.status === "concluido" || o.status === "entrega").length}
            </p>
          </div>
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-4">
        <h3 className={`text-sm font-black uppercase tracking-wider ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
          Lista das Ordens de Serviço
        </h3>

        {todayOrders.length === 0 ? (
          <div className={`p-8 rounded-xl border text-center transition-colors ${darkMode ? "bg-slate-900/20 border-slate-800/30" : "bg-slate-50 border-slate-100"}`}>
            <AlertCircle size={32} className="mx-auto text-slate-400 mb-3" />
            <p className={`text-sm font-semibold ${darkMode ? "text-slate-300" : "text-slate-700"}`}>
              Sem Ordens de Serviço para hoje
            </p>
            <p className={`text-xs mt-1 ${darkMode ? "text-slate-500" : "text-slate-400"}`}>
              Não foi encontrada nenhuma OS atribuída a si com data de criação ou agendamento para hoje.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {todayOrders.map((order) => {
              const client = clients.find(c => c.id === order.clientId);
              return (
                <motion.div
                  key={order.id}
                  onClick={() => onDetail(order.id)}
                  whileHover={{ y: -2 }}
                  className={`p-5 rounded-xl border cursor-pointer hover:shadow-md transition-all flex flex-col justify-between h-full group ${
                    darkMode 
                      ? "bg-slate-900/40 hover:bg-slate-900/60 border-slate-800/60 hover:border-slate-700/60" 
                      : "bg-white hover:bg-slate-50 border-slate-100 hover:border-slate-200"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-black uppercase font-mono px-2 py-0.5 rounded-md ${darkMode ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"}`}>
                        {order.osNumber || `#${(order.id || "").slice(-6).toUpperCase()}`}
                      </span>
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-lg ${getStatusColor(order.status)}`}>
                        {getStatusLabel(order.status)}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                        <User size={12} />
                        <span>Cliente: {client?.name || order.clientName || "Desconhecido"}</span>
                      </div>
                      <h4 className={`text-sm font-bold mt-1 group-hover:text-brand-accent transition-colors ${darkMode ? "text-slate-200" : "text-slate-800"}`}>
                        {order.brand} {order.model}
                      </h4>
                      <p className={`text-xs mt-1 line-clamp-2 ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
                        <span className="font-semibold">Defeito:</span> {order.problem || order.reportedDefect || "Não informado"}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 mt-4">
                    <div className="flex items-center gap-1">
                      <Clock size={12} />
                      <span>{new Date(order.createdAt).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                    <span className="text-brand-accent font-bold group-hover:underline flex items-center gap-0.5">
                      Ver Detalhes &rarr;
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
