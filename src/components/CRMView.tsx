import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  Search,
  Plus,
  Phone,
  Mail,
  DollarSign,
  Edit,
  Trash2,
  Calendar,
  MessageSquare,
  CheckSquare,
  TrendingUp,
  Target,
  Award,
} from "lucide-react";
import { Lead, FunnelStage } from "../types";

interface CRMViewProps {
  leads: Lead[];
  onAdd: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdateStage: (id: string, stage: FunnelStage) => void;
  onViewLead?: (lead: Lead) => void;
  loading?: boolean;
}

export function CRMSkeleton() {
  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-[#0B0F19] animate-pulse space-y-6">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-2">
        <div className="space-y-2">
          <div className="h-7 w-48 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-4 w-64 bg-slate-100 dark:bg-slate-700/60 rounded" />
        </div>
        <div className="flex w-full sm:w-auto items-center gap-3">
          <div className="h-10 w-full sm:w-64 bg-white dark:bg-slate-800 rounded-lg border border-slate-200/60 dark:border-slate-700/60" />
          <div className="h-10 w-32 bg-slate-200 dark:bg-slate-700 rounded-lg shrink-0" />
        </div>
      </div>

      {/* KPI Cards Skeleton (3 cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-700 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-3 w-24 bg-slate-100 dark:bg-slate-700/60 rounded" />
              <div className="h-6 w-36 bg-slate-200 dark:bg-slate-700 rounded-lg" />
            </div>
          </div>
        ))}
      </div>

      {/* Kanban Board Columns Skeleton (6 columns) */}
      <div className="flex-1 overflow-x-auto pb-4 custom-scrollbar">
        <div className="flex gap-4 min-w-max h-full">
          {[1, 2, 3, 4, 5, 6].map((col) => (
            <div
              key={col}
              className="w-[320px] flex flex-col bg-slate-100/50 dark:bg-slate-800/30 rounded-2xl border border-slate-200 dark:border-slate-700/50 overflow-hidden"
            >
              {/* Column Header */}
              <div className="p-4 border-b border-slate-200 dark:border-slate-700/50 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm space-y-2">
                <div className="flex justify-between items-center">
                  <div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
                  <div className="h-5 w-6 bg-slate-200 dark:bg-slate-700 rounded-lg" />
                </div>
                <div className="h-3 w-20 bg-slate-100 dark:bg-slate-700/60 rounded" />
              </div>

              {/* Column Cards (dummy cards) */}
              <div className="p-3 space-y-3">
                {col <= 4 && (
                  <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                    <div className="flex justify-between items-start">
                      <div className="space-y-1.5 flex-1">
                        <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded" />
                        <div className="h-3 w-24 bg-slate-100 dark:bg-slate-700/60 rounded" />
                      </div>
                      <div className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700/60" />
                    </div>
                    <div className="h-5 w-24 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex justify-between items-center">
                      <div className="h-3 w-16 bg-slate-100 dark:bg-slate-700/50 rounded" />
                      <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700" />
                    </div>
                  </div>
                )}
                {col <= 2 && (
                  <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                    <div className="space-y-1.5">
                      <div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
                      <div className="h-3 w-20 bg-slate-100 dark:bg-slate-700/60 rounded" />
                    </div>
                    <div className="h-5 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const FUNNEL_STAGES: { id: FunnelStage; label: string; color: string }[] = [
  {
    id: "prospeccao",
    label: "Prospecção",
    color: "bg-slate-100 border-slate-200 text-slate-800",
  },
  {
    id: "qualificacao",
    label: "Qualificação",
    color: "bg-blue-50 border-blue-200 text-blue-800",
  },
  {
    id: "proposta",
    label: "Proposta",
    color: "bg-purple-50 border-purple-200 text-purple-800",
  },
  {
    id: "negociacao",
    label: "Negociação",
    color: "bg-amber-50 border-amber-200 text-amber-800",
  },
  {
    id: "fechado_ganho",
    label: "Ganho",
    color: "bg-emerald-50 border-emerald-200 text-emerald-800",
  },
  {
    id: "fechado_perdido",
    label: "Perdido",
    color: "bg-red-50 border-red-200 text-red-800",
  },
];

export function CRMView({
  leads,
  onAdd,
  onEdit,
  onDelete,
  onUpdateStage,
  onViewLead,
  loading: propsLoading,
}: CRMViewProps) {
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = leads && leads.length > 0;

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fallback: dismiss skeleton after 1000ms if leads collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, [leads]);

  const isLoading = propsLoading !== undefined ? propsLoading : isInitialLoading;

  const [search, setSearch] = useState("");
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);

  const filteredLeads = leads.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.company?.toLowerCase().includes(search.toLowerCase()),
  );

  const calculateTotalValue = (stageIds: FunnelStage[]) => {
    return leads
      .filter((l) => stageIds.includes(l.stage))
      .reduce((acc, l) => acc + (l.value || 0), 0);
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedLeadId(id);
    e.dataTransfer.setData('text/plain', id);
    // Needed for Firefox
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, stageId: FunnelStage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    if (id && draggedLeadId) {
      onUpdateStage(id, stageId);
    }
    setDraggedLeadId(null);
  };

  if (isLoading) {
    return <CRMSkeleton />;
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-[#0B0F19]">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            CRM Avançado
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            Gestão de leads, follow-ups e oportunidades
          </p>
        </div>
        <div className="flex w-full sm:w-auto items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={18}
            />
            <input
              type="text"
              placeholder="Pesquisar leads..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-brand-500 transition-all shadow-sm"
            />
          </div>
          <button
            onClick={onAdd}
            className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg font-bold transition-all shadow-sm shadow-brand-500/20"
          >
            <Plus size={18} />
            <span className="hidden sm:inline">Nova Lead</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-4">
           <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
             <Target size={24} />
           </div>
           <div>
             <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Pipeline Ativo</p>
             <p className="text-xl font-bold text-slate-900 dark:text-white">
               {calculateTotalValue(["prospeccao", "qualificacao", "proposta", "negociacao"]).toLocaleString("pt-AO", { style: "currency", currency: "AOA" })}
             </p>
           </div>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-4">
           <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
             <Award size={24} />
           </div>
           <div>
             <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Ganho</p>
             <p className="text-xl font-bold text-slate-900 dark:text-white">
               {calculateTotalValue(["fechado_ganho"]).toLocaleString("pt-AO", { style: "currency", currency: "AOA" })}
             </p>
           </div>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-4">
           <div className="w-12 h-12 rounded-xl bg-brand-100 flex items-center justify-center text-brand-600">
             <TrendingUp size={24} />
           </div>
           <div>
             <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Taxa de Conversão</p>
             <p className="text-xl font-bold text-slate-900 dark:text-white">
               {leads.length > 0 ? Math.round((leads.filter(l => l.stage === "fechado_ganho").length / leads.length) * 100) : 0}%
             </p>
           </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto pb-4 custom-scrollbar">
        <div className="flex gap-4 min-w-max h-full">
          {FUNNEL_STAGES.map((stage) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stage.id);
            const stageValue = stageLeads.reduce((acc, l) => acc + (l.value || 0), 0);
            return (
            <div
              key={stage.id}
              className="w-[320px] flex flex-col bg-slate-100/50 dark:bg-slate-800/30 rounded-2xl border border-slate-200 dark:border-slate-700/50 overflow-hidden"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, stage.id)}
            >
              <div className="p-4 border-b border-slate-200 dark:border-slate-700/50 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm">
                <div className="flex justify-between items-center mb-1">
                  <h3 className="font-bold text-sm text-slate-700 dark:text-slate-300">
                    {stage.label}
                  </h3>
                  <span className="bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 text-xs px-2 py-0.5 rounded-lg font-bold">
                    {stageLeads.length}
                  </span>
                </div>
                {stageValue > 0 && (
                   <p className="text-xs font-bold text-slate-500">
                     {stageValue.toLocaleString("pt-AO", { style: "currency", currency: "AOA", maximumFractionDigits: 0 })}
                   </p>
                )}
              </div>

              <div className="p-3 flex-1 overflow-y-auto space-y-3 custom-scrollbar">
                {stageLeads.map((lead) => (
                    <motion.div
                      key={lead.id}
                      layoutId={lead.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      draggable
                      onDragStart={(e: any) => handleDragStart(e, lead.id)}
                      onClick={() => onViewLead && onViewLead(lead)}
                      className={`bg-white dark:bg-slate-800 p-4 rounded-2xl border shadow-sm cursor-grab active:cursor-grabbing group hover:shadow-md transition-all ${stage.color.split(" ")[1]} dark:border-slate-700 ${draggedLeadId === lead.id ? 'opacity-50' : ''}`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-slate-900 dark:text-white line-clamp-1">
                          {lead.name}
                        </h4>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => { e.stopPropagation(); onEdit(lead.id); }}
                            className="p-1.5 text-slate-400 hover:text-brand-600 bg-slate-50 dark:bg-slate-700 rounded-md transition-colors"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); onDelete(lead.id); }}
                            className="p-1.5 text-slate-400 hover:text-red-600 bg-slate-50 dark:bg-slate-700 rounded-md transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      {lead.company && (
                        <p className="text-xs font-medium text-slate-500 mb-3">
                          {lead.company}
                        </p>
                      )}

                      <div className="space-y-1.5 mb-3">
                        {lead.value && lead.value > 0 && (
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                            <DollarSign
                              size={12}
                              className="text-emerald-500"
                            />
                            <span>
                              {lead.value.toLocaleString("pt-AO", {
                                style: "currency",
                                currency: "AOA",
                                maximumFractionDigits: 0
                              })}
                            </span>
                          </div>
                        )}
                        {lead.expectedCloseDate && (
                           <div className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
                             <Calendar size={10} />
                             {new Date(lead.expectedCloseDate).toLocaleDateString("pt-AO")}
                           </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                         {lead.interactions && lead.interactions.length > 0 && (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400" title="Interações">
                              <MessageSquare size={10} /> {lead.interactions.length}
                            </div>
                         )}
                         {lead.tasks && lead.tasks.length > 0 && (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400" title="Tarefas pendentes">
                              <CheckSquare size={10} className={lead.tasks.some(t => !t.completed && new Date(t.dueDate) < new Date()) ? "text-red-400" : ""} /> 
                              {lead.tasks.filter(t => !t.completed).length}
                            </div>
                         )}
                      </div>
                    </motion.div>
                  ))}
                {stageLeads.length === 0 && (
                  <div className="h-24 flex items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-700/50 rounded-2xl">
                    <p className="text-xs font-medium text-slate-400">
                      Arraste leads para aqui
                    </p>
                  </div>
                )}
              </div>
            </div>
          )})}
        </div>
      </div>
    </div>
  );
}
