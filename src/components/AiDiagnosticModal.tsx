import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { X, BrainCircuit, Loader2, Copy, Check, RotateCw, Sparkles, Wrench } from "lucide-react";
import Markdown from "react-markdown";
import { ServiceOrder } from "../types";
import { generateTechnicianDiagnostics } from "../services/aiService";

interface AiDiagnosticModalProps {
  order: ServiceOrder;
  onClose: () => void;
  onApplyDiagnosis?: (diagnosisText: string) => void;
}

export function AiDiagnosticModal({ order, onClose, onApplyDiagnosis }: AiDiagnosticModalProps) {
  const [loading, setLoading] = useState(true);
  const [diagnosis, setDiagnosis] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);

  const fetchDiagnosis = async () => {
    try {
      setLoading(true);
      setError("");
      
      const brandAndModel = `${order.brand || ""} ${order.model || ""}`.trim() || "Não informado";
      
      const result = await generateTechnicianDiagnostics({
        description: order.reportedDefect || order.problem || "Não especificado",
        equipmentType: order.equipmentType || "Equipamento",
        brandModel: brandAndModel,
        observations: (order as any).observations || (order as any).notes || "",
        status: order.status,
        accessories: order.accessories,
        orderId: order.osNumber || order.id,
      });
      setDiagnosis(result);
    } catch (err: any) {
      setError(err.message || "Erro desconhecido ao gerar diagnóstico.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiagnosis();
  }, [order.id]);

  const handleCopy = () => {
    if (!diagnosis) return;
    navigator.clipboard.writeText(diagnosis);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleApply = () => {
    if (!diagnosis || !onApplyDiagnosis) return;
    onApplyDiagnosis(diagnosis);
    setApplied(true);
    setTimeout(() => setApplied(false), 2500);
  };

  const brandModelText = `${order.brand || ""} ${order.model || ""}`.trim() || "N/A";

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-3xl shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5 shrink-0 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-purple-600 to-indigo-600 text-white rounded-2xl shadow-lg shadow-purple-500/20">
              <BrainCircuit size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Inteligência Técnica de Diagnóstico
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-black bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 rounded-full flex items-center gap-1 border border-purple-200 dark:border-purple-800">
                  <Sparkles size={10} /> IA Avançada
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Ordem de Serviço Nº: <span className="font-bold text-slate-700 dark:text-slate-300">{order.osNumber || order.id}</span>
              </p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Container */}
        <div className="space-y-4 overflow-y-auto pr-2 custom-scrollbar flex-1">
          {/* Equipment Meta Context Box */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">
                Tipo de Equipamento
              </h4>
              <p className="text-xs text-slate-800 dark:text-slate-200 font-bold flex items-center gap-1.5">
                <Wrench size={12} className="text-purple-500" />
                {order.equipmentType || "Equipamento Eletrónico"}
              </p>
            </div>

            <div>
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">
                Marca / Modelo
              </h4>
              <p className="text-xs text-slate-800 dark:text-slate-200 font-bold truncate">
                {brandModelText}
              </p>
            </div>

            <div>
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">
                Sintoma / Reclamação
              </h4>
              <p className="text-xs text-purple-700 dark:text-purple-300 font-extrabold truncate bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded border border-purple-200/50 dark:border-purple-900/50 inline-block">
                "{order.reportedDefect || order.problem || "Não informado"}"
              </p>
            </div>
          </div>

          {/* AI Result Box */}
          <div className="bg-white dark:bg-slate-800/80 p-6 rounded-2xl border border-purple-100 dark:border-purple-900/40 min-h-[280px] shadow-sm relative">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-4 py-16">
                <div className="relative">
                  <Loader2 className="animate-spin text-purple-600 dark:text-purple-400" size={40} />
                  <BrainCircuit className="absolute inset-0 m-auto text-purple-400/50" size={18} />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-sm font-black text-slate-700 dark:text-slate-200 animate-pulse">
                    Desconstruindo arquitetura técnica do equipamento...
                  </p>
                  <p className="text-xs text-slate-400">
                    Mapeando componentes de hardware, protocolos de medição de bancada e ações corretivas.
                  </p>
                </div>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center text-red-500 text-sm font-bold text-center py-12 space-y-3">
                <p className="bg-red-50 dark:bg-red-950/50 p-4 rounded-xl border border-red-200 dark:border-red-900">
                  {error}
                </p>
                <button
                  onClick={fetchDiagnosis}
                  className="px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-purple-700 transition-colors"
                >
                  <RotateCw size={14} /> Tentar Novamente
                </button>
              </div>
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none text-slate-700 dark:text-slate-200 font-medium leading-relaxed">
                <Markdown>{diagnosis}</Markdown>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            onClick={fetchDiagnosis}
            disabled={loading}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors disabled:opacity-50"
            title="Recalcular análise com novos parâmetros"
          >
            <RotateCw size={14} className={loading ? "animate-spin" : ""} /> Recalcular IA
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              disabled={loading || !diagnosis}
              className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              {copied ? "Copiado!" : "Copiar Texto"}
            </button>

            {onApplyDiagnosis && (
              <button
                onClick={handleApply}
                disabled={loading || !diagnosis}
                className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-purple-500/20 transition-all disabled:opacity-50"
              >
                {applied ? <Check size={14} /> : <Sparkles size={14} />}
                {applied ? "Aplicado à OS!" : "Aplicar à OS"}
              </button>
            )}

            <button
              onClick={onClose}
              className="px-5 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Fechar
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
