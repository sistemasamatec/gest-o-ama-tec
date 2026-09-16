import React, { useMemo } from "react";
import { 
  Calendar, Clock, CheckCircle, RefreshCw, XCircle, AlertTriangle, 
  Car, Wrench, FileText, ChevronRight, ArrowUpRight, CheckCircle2
} from "lucide-react";
import { ServiceSchedule, Booking } from "../../types";
import { isSameDay, parseISO, isBefore } from "date-fns";

interface SchedulingDashboardProps {
  schedules: ServiceSchedule[];
  bookings: Booking[];
  darkMode?: boolean;
  onNavigateToSchedules?: () => void;
  onNavigateToBookings?: () => void;
  onScheduleClick?: (schedule: ServiceSchedule) => void;
}

export function SchedulingDashboard({
  schedules = [],
  bookings = [],
  darkMode = false,
  onNavigateToSchedules,
  onNavigateToBookings,
  onScheduleClick
}: SchedulingDashboardProps) {
  const now = new Date();

  // Consolidação diária de indicadores em memória
  const indicators = useMemo(() => {
    const todaySchedules = schedules.filter(s => {
      if (!s.scheduledDate) return false;
      try {
        const d = typeof s.scheduledDate === "string" ? parseISO(s.scheduledDate) : new Date(s.scheduledDate);
        return isSameDay(d, now);
      } catch {
        return false;
      }
    });

    const confirmed = schedules.filter(s => 
      s.status === "pending" || s.status === "confirmado"
    ).length;

    const enRoute = schedules.filter(s => 
      (s as any).status === "em_deslocacao" || 
      (s as any).status === "en_route" || 
      (s as any).executionStatus === "em_deslocacao"
    ).length;

    const inProgress = schedules.filter(s => 
      (s as any).status === "em_atendimento" || 
      (s as any).status === "in_progress" || 
      (s as any).executionStatus === "em_atendimento"
    ).length;

    const completed = schedules.filter(s => 
      s.status === "converted" || 
      (s as any).status === "concluido" || 
      (s as any).status === "completed"
    ).length;

    const cancelled = schedules.filter(s => 
      s.status === "cancelled" || 
      (s as any).status === "cancelado"
    ).length;

    // Atrasados: agendamentos marcados para antes de agora que ainda não foram concluídos nem cancelados
    const delayed = schedules.filter(s => {
      if (!s.scheduledDate) return false;
      if (s.status === "converted" || (s as any).status === "concluido" || s.status === "cancelled" || (s as any).status === "cancelado") {
        return false;
      }
      try {
        const d = typeof s.scheduledDate === "string" ? parseISO(s.scheduledDate) : new Date(s.scheduledDate);
        return isBefore(d, now);
      } catch {
        return false;
      }
    }).length;

    // Pedidos pendentes de triagem lidos de bookings
    const pendingTriages = bookings.filter(b => 
      b.status === "pendente" || b.status === "pending"
    ).length;

    return {
      todayCount: todaySchedules.length,
      todayList: todaySchedules,
      confirmed,
      enRoute,
      inProgress,
      completed,
      cancelled,
      delayed,
      pendingTriages
    };
  }, [schedules, bookings, now]);

  return (
    <div className="space-y-6">
      
      {/* Top Banner KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        
        {/* Serviços Hoje */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Hoje</span>
            <Calendar size={15} className="text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{indicators.todayCount}</p>
          <span className="text-[10px] text-slate-500 font-medium">Serviços Hoje</span>
        </div>

        {/* Confirmados */}
        <div className="bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/40 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">Confirmados</span>
            <CheckCircle2 size={15} className="text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">{indicators.confirmed}</p>
          <span className="text-[10px] text-slate-500 font-medium">Na Agenda</span>
        </div>

        {/* Em Deslocação */}
        <div className="bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-900/40 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-wider text-sky-600 dark:text-sky-400">Em Rota</span>
            <Car size={15} className="text-sky-500" />
          </div>
          <p className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1">{indicators.enRoute}</p>
          <span className="text-[10px] text-slate-500 font-medium">Em Deslocação</span>
        </div>

        {/* Em Atendimento */}
        <div className="bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-900/40 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">Atendimento</span>
            <Wrench size={15} className="text-purple-500" />
          </div>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">{indicators.inProgress}</p>
          <span className="text-[10px] text-slate-500 font-medium">Em Execução</span>
        </div>

        {/* Concluídos */}
        <div className="bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-900/40 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Concluídos</span>
            <CheckCircle size={15} className="text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{indicators.completed}</p>
          <span className="text-[10px] text-slate-500 font-medium">Convertidos / OS</span>
        </div>

        {/* Cancelados */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Cancelados</span>
            <XCircle size={15} className="text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-600 dark:text-slate-400 mt-1">{indicators.cancelled}</p>
          <span className="text-[10px] text-slate-500 font-medium">Anulados</span>
        </div>

        {/* Atrasados */}
        <div className="bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/40 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">Atrasados</span>
            <AlertTriangle size={15} className="text-rose-500" />
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">{indicators.delayed}</p>
          <span className="text-[10px] text-slate-500 font-medium">Atenção Crítica</span>
        </div>

        {/* Pendentes Triagem (Bookings) */}
        <div className="bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-900/40 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Triagem</span>
            <FileText size={15} className="text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{indicators.pendingTriages}</p>
          <span className="text-[10px] text-slate-500 font-medium">Novos Pedidos</span>
        </div>

      </div>

      {/* Action / Quick Dispatch Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Today's Schedule Feed */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Itinerário e Serviços de Hoje
              </h3>
              <p className="text-xs text-slate-500">
                Agendamentos marcados na agenda técnica para {now.toLocaleDateString("pt-PT")}
              </p>
            </div>
            {onNavigateToSchedules && (
              <button
                onClick={onNavigateToSchedules}
                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                Abrir Calendário Completo <ChevronRight size={14} />
              </button>
            )}
          </div>

          {indicators.todayList.length === 0 ? (
            <div className="py-10 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
              <Calendar size={32} className="mx-auto mb-2 opacity-50" />
              <p className="text-xs font-bold">Sem serviços agendados para hoje.</p>
              <p className="text-[11px] text-slate-400">Pode converter pedidos da triagem na agenda técnica.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {indicators.todayList.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onScheduleClick && onScheduleClick(item)}
                  className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 rounded-xl font-bold text-xs">
                      {item.scheduledDate ? new Date(item.scheduledDate).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }) : "--:--"}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.clientName}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {item.device} — {item.defect || "Sem anotações"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 capitalize">
                      {item.status}
                    </span>
                    <ArrowUpRight size={14} className="text-slate-400" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Triage Status */}
        <div className="lg:col-span-4 bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-3xl p-6 shadow-md flex flex-col justify-between space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full text-[10px] font-black uppercase tracking-wider text-amber-300">
              <Clock size={12} /> Caixa de Triagem
            </span>
            <h3 className="text-lg font-black leading-tight">
              {indicators.pendingTriages} Pedidos Aguardam Confirmação
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pedidos de assistência técnica submetidos através de QR Code, WhatsApp e Link Público.
            </p>
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            {onNavigateToBookings && (
              <button
                onClick={onNavigateToBookings}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-white text-slate-900 rounded-2xl text-xs font-black uppercase tracking-wider hover:bg-slate-100 transition-all shadow-lg active:scale-95"
              >
                Abrir Triagem de Pedidos <ChevronRight size={15} />
              </button>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
