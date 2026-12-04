import React from "react";
import { Wrench, ShoppingBag, MessageSquare, Clock, CheckCircle2, ChevronRight, AlertCircle, Calendar, MapPin, User, Sparkles, Layers, Lightbulb, HelpCircle } from "lucide-react";
import { ServiceOrder, ServiceSchedule, Client } from "../../types";
import { extractLuandaDateAndTime, getScheduleStatusMeta } from "../../lib/schedulingUtils";

interface ClientDashboardProps {
  clientData: Client | null;
  activeOrders: ServiceOrder[];
  upcomingSchedules: ServiceSchedule[];
  onRequestService: () => void;
  onRequestPurchase: () => void;
  onOpenSupport: () => void;
  onOpenMyServices: () => void;
  onOpenCatalog?: () => void;
  onRequestAdvice?: () => void;
  onSelectOS: (os: ServiceOrder) => void;
  onSelectSchedule?: (schedule: ServiceSchedule) => void;
  loading?: boolean;
}

export function ClientDashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Welcome Banner Skeleton */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 p-6 sm:p-8 border border-slate-800 space-y-3">
        <div className="h-6 w-40 bg-cyan-500/20 rounded-full skeleton-shimmer" />
        <div className="h-8 w-52 bg-slate-700 rounded-xl skeleton-shimmer" />
        <div className="h-4 w-80 max-w-full bg-slate-700/60 rounded-md skeleton-shimmer" />
      </div>

      {/* Ama Tec 365 Banner Skeleton */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-900/40 via-indigo-900/40 to-slate-900 border border-indigo-700/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3.5 w-24 bg-cyan-500/20 rounded skeleton-shimmer" />
          <div className="h-5 w-64 max-w-full bg-slate-700 rounded skeleton-shimmer" />
          <div className="h-3 w-80 max-w-full bg-slate-700/60 rounded skeleton-shimmer" />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="h-9 w-36 bg-blue-500/30 rounded-xl flex-1 sm:flex-none skeleton-shimmer" />
          <div className="h-9 w-32 bg-slate-800 rounded-xl flex-1 sm:flex-none skeleton-shimmer" />
        </div>
      </div>

      {/* 4 Action Shortcuts Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="w-12 h-12 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 skeleton-shimmer" />
              <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 skeleton-shimmer" />
            </div>
            <div className="space-y-2">
              <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded skeleton-shimmer" />
              <div className="h-3 w-40 max-w-full bg-slate-100 dark:bg-slate-800 rounded skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>

      {/* Active Service Orders Card Skeleton */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded bg-cyan-500/20 skeleton-shimmer" />
            <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded skeleton-shimmer" />
          </div>
          <div className="h-3 w-28 bg-slate-100 dark:bg-slate-800 rounded skeleton-shimmer" />
        </div>

        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <div className="h-3.5 w-20 bg-cyan-500/20 rounded skeleton-shimmer" />
                  <div className="h-3.5 w-36 bg-slate-200 dark:bg-slate-700 rounded skeleton-shimmer" />
                </div>
                <div className="h-3 w-56 max-w-full bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
              </div>
              <div className="h-6 w-24 bg-cyan-100 dark:bg-cyan-950 rounded-full skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ClientDashboard({
  clientData,
  activeOrders,
  upcomingSchedules,
  onRequestService,
  onRequestPurchase,
  onOpenSupport,
  onOpenMyServices,
  onOpenCatalog,
  onRequestAdvice,
  onSelectOS,
  onSelectSchedule,
  loading = false,
}: ClientDashboardProps) {
  if (loading) {
    return <ClientDashboardSkeleton />;
  }
  const clientFirstName = clientData?.name ? clientData.name.split(" ")[0] : "Estimado(a) Cliente";

  // Friendly conversational status message
  const getConversationalStatusHeader = () => {
    if (activeOrders.length === 0) {
      return "Tudo em ordem com os seus equipamentos!";
    }
    const latestOS = activeOrders[0];
    switch (latestOS.status) {
      case "aberto":
        return "Recebemos o seu equipamento e dará entrada em bancada em breve.";
      case "orcamento":
        return "O seu equipamento está em diagnóstico técnico detalhado.";
      case "aguardando_aprovacao":
        return "Tem um orçamento aguardando a sua aprovação.";
      case "reparacao":
        return "O seu equipamento está em processo de reparação por um especialista.";
      case "concluido":
        return "Boa notícia! A sua reparação foi concluída com sucesso e está pronto.";
      default:
        return "Estamos a acompanhar o progresso da sua assistência.";
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 p-6 sm:p-8 text-white shadow-lg border border-slate-800">
        <div className="absolute top-0 right-0 transform translate-x-8 -translate-y-8 w-48 h-48 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-semibold backdrop-blur-xs border border-cyan-500/30">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Portal do Cliente 2.0
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Olá, {clientFirstName}! 👋
          </h1>
          <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
            {getConversationalStatusHeader()}
          </p>
        </div>
      </div>

      {/* Ama Tec 365 Public Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-900/80 via-indigo-900/80 to-slate-900 border border-indigo-700/50 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-300 uppercase tracking-wider">
            <Sparkles size={14} className="text-cyan-400" /> Ama Tec 365
          </div>
          <h3 className="font-extrabold text-sm sm:text-base">
            Equipamentos, Informática & Serviços Especializados
          </h3>
          <p className="text-xs text-slate-300">
            Uma necessidade. Uma solução. Visite a Pracinha de artigos ou solicite serviços especializados.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            onClick={() => (window.location.href = "/mercado")}
            className="px-4 py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-all whitespace-nowrap shadow-md flex items-center justify-center gap-1.5"
          >
            <ShoppingBag size={14} />
            <span>Pracinha Ama Tec 365</span>
          </button>
          <button
            onClick={() => (window.location.href = "/connect-public")}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center justify-center gap-1.5"
          >
            <span>Serviços Técnicos</span>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Banner Destaque: Peça a Nossa Opinião (Consultoria de Compra) */}
      {onRequestAdvice && (
        <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 dark:from-amber-950/90 dark:via-orange-950/80 dark:to-slate-900 border border-amber-400/40 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/20 dark:bg-amber-500/20 text-white dark:text-amber-300 flex items-center justify-center shrink-0 border border-white/20">
              <Lightbulb size={26} />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-200 uppercase tracking-wider">
                <span>Consultoria Técnica de Compra</span>
              </div>
              <h3 className="font-black text-base sm:text-lg">
                Pensando em comprar um equipamento? Peça a nossa opinião! 💡
              </h3>
              <p className="text-xs text-amber-100 dark:text-slate-300 max-w-xl leading-relaxed">
                Avaliação técnica independente e honesta de computadores, TVs, eletrodomésticos e telemóveis antes de investir o seu dinheiro.
              </p>
            </div>
          </div>

          <button
            onClick={onRequestAdvice}
            className="px-5 py-3 rounded-2xl bg-white text-amber-900 hover:bg-amber-50 font-black text-xs uppercase tracking-wider shadow-md transition-all whitespace-nowrap flex items-center justify-center gap-2 shrink-0 w-full sm:w-auto"
          >
            <HelpCircle size={16} className="text-amber-600" />
            <span>Pedir Opinião da Ama Tec</span>
          </button>
        </div>
      )}

      {/* 4 Main Action Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={onRequestService}
          className="group relative p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-cyan-500/50 dark:hover:border-cyan-500/50 transition-all text-left flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform">
              <Wrench className="w-6 h-6" />
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 group-hover:translate-x-1 transition-all" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
              Solicitar Serviço
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              TVs, Máquinas de Lavar, Air Fryers, Fornos, Café, Micro-ondas e PC.
            </p>
          </div>
        </button>

        <button
          onClick={onOpenCatalog}
          className="group relative p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-cyan-500/50 dark:hover:border-cyan-500/50 transition-all text-left flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform">
              <Layers className="w-6 h-6" />
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 group-hover:translate-x-1 transition-all" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
              Equipamentos Reparados
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Catálogo completo de eletrodomésticos, TVs, industriais e informática.
            </p>
          </div>
        </button>

        <button
          onClick={onRequestPurchase}
          className="group relative p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-cyan-500/50 dark:hover:border-cyan-500/50 transition-all text-left flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 group-hover:translate-x-1 transition-all" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
              Comprar Equipamento
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Solicitar cotação para laptops, servidores ou peças.
            </p>
          </div>
        </button>

        <button
          onClick={onOpenSupport}
          className="group relative p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-cyan-500/50 dark:hover:border-cyan-500/50 transition-all text-left flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform">
              <MessageSquare className="w-6 h-6" />
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 group-hover:translate-x-1 transition-all" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
              Ajuda & Suporte
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dúvidas sobre orçamentos, garantias ou suporte técnico.
            </p>
          </div>
        </button>
      </div>

      {/* Active Service Orders */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            <h2 className="font-bold text-sm text-slate-900 dark:text-white">
              Assistências Técnicas em Curso
            </h2>
          </div>
          <button
            onClick={onOpenMyServices}
            className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
          >
            Ver Histórico Completo <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {activeOrders.length === 0 ? (
          <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-xs bg-slate-50/50 dark:bg-slate-800/40 rounded-xl">
            Sem ordens de serviço ativas no momento.
          </div>
        ) : (
          <div className="space-y-3">
            {activeOrders.map((os) => (
              <div
                key={os.id}
                onClick={() => onSelectOS(os)}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400">
                      {os.osNumber?.startsWith("OS-") ? os.osNumber : `OS-${os.osNumber}`}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {os.equipmentType || "Equipamento"} - {os.brand} {os.model}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                    {os.reportedDefect || os.problem || "Sem anomalia detalhada"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300">
                    {os.status}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Schedules */}
      {upcomingSchedules.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                Próximas Visitas / Agendamentos
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {upcomingSchedules.length} {upcomingSchedules.length === 1 ? "agendamento" : "agendamentos"}
            </span>
          </div>
          <div className="space-y-3">
            {upcomingSchedules.map((sched) => {
              const statusMeta = getScheduleStatusMeta(sched.status);
              const { datePart, timePart } = extractLuandaDateAndTime(sched.scheduledDate);
              const confirmedTechName =
                sched.technicianAssignmentStatus === "confirmed"
                  ? sched.technicianName || sched.team?.[0]?.name
                  : null;
              return (
                <div
                  key={sched.id}
                  onClick={() => onSelectSchedule?.(sched)}
                  className={`p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between gap-3 ${
                    onSelectSchedule ? "hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer transition-all" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {(sched.scheduleNumber || sched.osNumber) && (
                        <span className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400">
                          {sched.scheduleNumber || sched.osNumber}
                        </span>
                      )}
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {sched.device || sched.desiredService || sched.serviceType || "Atendimento Técnico"}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3 mt-1">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        {datePart.split("-").reverse().join("/")} às {timePart}
                      </span>
                      {sched.durationMinutes && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {sched.durationMinutes} min
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5" />
                        {confirmedTechName ? confirmedTechName : "Técnico por confirmar"}
                      </span>
                    </div>
                    {sched.defect && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-1">
                        {sched.defect}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full ${statusMeta.badgeClass}`}>
                      {statusMeta.portalLabel}
                    </span>
                    {onSelectSchedule && (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
