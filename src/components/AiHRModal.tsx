import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { X, BrainCircuit, Loader2 } from "lucide-react";
import Markdown from "react-markdown";
import { generateHRAnalysis } from "../services/aiService";
import { Employee, PerformanceReview, LeaveRequest } from "../types";

interface AiHRModalProps {
  employees: Employee[];
  performanceReviews: PerformanceReview[];
  leaveRequests: LeaveRequest[];
  onClose: () => void;
}

export function AiHRModal({
  employees,
  performanceReviews,
  leaveRequests,
  onClose,
}: AiHRModalProps) {
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchHRAnalysis = async () => {
      try {
        // Em um caso real escolheríamos o funcionário ou enviaríamos da equipa inteira.
        // Aqui vamos simular o 1º funcionário encontrado ou um resumo geral se a lista estiver completa.
        const emp = employees[0];
        if (!emp) {
          setAnalysis("Sem funcionários registados para avaliação.");
          setLoading(false);
          return;
        }

        const evaluations = performanceReviews.filter(
          (r) => r.employeeId === emp.id,
        );
        const absences = leaveRequests.filter(
          (l) => l.employeeId === emp.id && l.status === "approved",
        ).length;

        const result = await generateHRAnalysis(
          emp.name,
          emp.function,
          evaluations,
          absences,
        );
        setAnalysis(result);
      } catch (err: any) {
        setError(err.message || "Erro desconhecido ao gerar avaliação de RH.");
      } finally {
        setLoading(false);
      }
    };
    fetchHRAnalysis();
  }, [employees, performanceReviews, leaveRequests]);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-2xl shadow-xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between mb-6 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl">
              <BrainCircuit size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Diretor de RH Virtual Sénior
              </h2>
              <p className="text-xs text-slate-500 font-bold">
                Auditoria, LGT e Estratégia de Retenção
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X size={20} />
          </button>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-amber-100 dark:border-amber-900/30 min-h-[200px] flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-3 py-8">
              <Loader2 className="animate-spin text-amber-500" size={32} />
              <p className="text-sm font-bold animate-pulse">
                A calcular pontuações e métricas de risco...
              </p>
            </div>
          ) : error ? (
            <div className="text-red-500 text-sm font-bold text-center py-8">
              {error}
            </div>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none text-slate-700 dark:text-slate-300 font-medium whitespace-pre-wrap">
              <Markdown>{analysis}</Markdown>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end flex-shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-white rounded-xl text-xs font-black uppercase tracking-widest transition-colors"
          >
            Fechar
          </button>
        </div>
      </motion.div>
    </div>
  );
}
