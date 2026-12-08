import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { X, BrainCircuit, Loader2, ShieldCheck, RefreshCw } from "lucide-react";
import Markdown from "react-markdown";
import { generateHRAnalysis } from "../services/aiService";
import {
  Attendance,
  Employee,
  PerformanceReview,
  LeaveRequest,
  Payroll,
  HRTraining,
  HRDisciplinaryRecord,
} from "../types";
import { computeHRTeamMetrics, normalizeEmployeeStatus } from "../lib/hrManagement";

interface AiHRModalProps {
  employees: Employee[];
  performanceReviews: PerformanceReview[];
  leaveRequests: LeaveRequest[];
  attendance?: Attendance[];
  payrolls?: Payroll[];
  trainings?: HRTraining[];
  disciplinaryRecords?: HRDisciplinaryRecord[];
  onClose: () => void;
}

export function AiHRModal({
  employees,
  performanceReviews,
  leaveRequests,
  attendance = [],
  payrolls = [],
  trainings = [],
  disciplinaryRecords = [],
  onClose,
}: AiHRModalProps) {
  const [selectedScope, setSelectedScope] = useState<string>("__team__");
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState("");
  const [error, setError] = useState("");

  const runAnalysis = async (scope: string) => {
    setLoading(true);
    setError("");
    try {
      if (employees.length === 0) {
        setAnalysis("Sem funcionários registados para avaliação.");
        setLoading(false);
        return;
      }

      if (scope === "__team__") {
        const metrics = computeHRTeamMetrics({
          employees,
          payrolls,
          attendance,
          performanceReviews,
        });
        const expiringContracts = employees
          .filter((e) => e.contractExpirationDate && normalizeEmployeeStatus(e.status) !== "desligado")
          .slice(0, 10)
          .map((e) => ({ name: e.name, expires: e.contractExpirationDate }));

        const result = await generateHRAnalysis(
          `Equipa Ama Tec (${metrics.totalHeadcount} colaboradores)`,
          "Análise Estratégica Global de RH",
          performanceReviews.slice(0, 15).map((r) => ({
            employeeId: r.employeeId,
            rating: r.rating,
            date: r.date,
          })),
          attendance.filter((a) => a.status === "absent").length,
          {
            scope: "team",
            teamMetrics: metrics,
            expiringContracts,
            completedTrainings: trainings.filter((t) => t.status === "concluida").length,
            disciplinaryAlerts: disciplinaryRecords.filter((d) => d.type !== "elogio").length,
          },
        );
        setAnalysis(result);
      } else {
        const emp = employees.find((e) => e.id === scope) || employees[0];
        const evaluations = performanceReviews.filter(
          (r) => r.employeeId === emp.id,
        );
        const approvedLeaves = leaveRequests.filter(
          (l) => l.employeeId === emp.id && l.status === "approved",
        ).length;
        const empAbsences = attendance.filter(
          (a) => a.employeeId === emp.id && a.status === "absent",
        ).length;

        const result = await generateHRAnalysis(
          emp.name,
          emp.function || emp.role,
          evaluations,
          empAbsences + approvedLeaves,
          {
            scope: "employee",
            department: emp.department || "Geral",
            status: normalizeEmployeeStatus(emp.status),
            admissionDate: emp.admissionDate,
            contractExpirationDate: emp.contractExpirationDate,
            trainingsCount: trainings.filter((t) => t.employeeId === emp.id).length,
            disciplinaryCount: disciplinaryRecords.filter(
              (d) => d.employeeId === emp.id && d.type !== "elogio",
            ).length,
          },
        );
        setAnalysis(result);
      }
    } catch (err: any) {
      setError(err.message || "Erro desconhecido ao gerar avaliação de RH.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis(selectedScope);
  }, [selectedScope]);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-2xl shadow-xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between mb-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl">
              <BrainCircuit size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Diretor de RH Virtual Sénior
              </h2>
              <p className="text-xs text-slate-500 font-bold">
                Auditoria, LGT e Estratégia de Retenção (Consultivo)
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

        {/* Scope selector + Advisory banner */}
        <div className="mb-4 space-y-2.5 flex-shrink-0">
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={selectedScope}
              onChange={(e) => setSelectedScope(e.target.value)}
              className="flex-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none"
            >
              <option value="__team__">Equipa Completa — Visão Executiva RH</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  Individual: {e.name} ({e.function || e.role})
                </option>
              ))}
            </select>
            <button
              onClick={() => runAnalysis(selectedScope)}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-brand-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-brand-600 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Atualizar
            </button>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <ShieldCheck size={14} className="shrink-0" />
            Modo Consultivo: esta análise apoia a gestão humana e nunca executa alterações salariais, contratuais ou disciplinares automaticamente.
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-amber-100 dark:border-amber-900/30 min-h-[200px] flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-3 py-8">
              <Loader2 className="animate-spin text-amber-500" size={32} />
              <p className="text-sm font-bold animate-pulse">
                A analisar indicadores reais de assiduidade, folha e LGT...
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

        <div className="mt-4 flex justify-end flex-shrink-0">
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
