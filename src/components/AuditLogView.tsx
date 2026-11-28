import React, { useState, useMemo } from "react";
import { AuditLog } from "../types";
import {
  Search,
  History,
  Clock,
  User,
  Info,
  X,
  ChevronRight,
  ArrowRight,
  Download,
  FileText,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { toast } from "sonner";

export function AuditLogView({ logs, onRestore }: { logs: AuditLog[], onRestore?: (log: AuditLog) => void }) {
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState<string>("all");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const handleRestore = async (log: AuditLog) => {
    if (!log.oldValue || !log.oldValue.id) {
       toast.error("Não foi possível restaurar: faltam dados do documento.");
       return;
    }
    if (onRestore) {
      onRestore(log);
    }
  };

  const exportMarkdown = () => {
    const mdLines = [
      `# Relatório de Auditoria do Sistema`,
      `**Data de Emissão:** ${new Date().toLocaleString("pt-PT")}`,
      `**Total de Registos:** ${filteredLogs.length}`,
      ``,
      `| Data/Hora | Utilizador | Módulo | Ação | Detalhes |`,
      `| --- | --- | --- | --- | --- |`,
      ...filteredLogs.map(log => 
        `| ${new Date(log.timestamp).toLocaleString("pt-PT")} | ${log.userName || 'Sistema'} | ${log.module} | ${log.action} | ${(log.details || '').replace(/\|/g, '-')} |`
      )
    ];
    const blob = new Blob([mdLines.join("\n")], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `auditoria_sistema_${new Date().toISOString().slice(0, 10)}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredLogs = useMemo(() => {
    return logs
      .filter((log) => {
        const matchesSearch =
          log.userName.toLowerCase().includes(search.toLowerCase()) ||
          log.action.toLowerCase().includes(search.toLowerCase()) ||
          log.details.toLowerCase().includes(search.toLowerCase());
        const matchesModule =
          moduleFilter === "all" || log.module === moduleFilter;
        return matchesSearch && matchesModule;
      })
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );
  }, [logs, search, moduleFilter]);

  const getModuleColor = (module: string) => {
    switch (module) {
      case "finance":
        return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
      case "inventory":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
      case "sales":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
      case "technical":
        return "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400";
      case "rh":
        return "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400";
      case "auth":
        return "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
            Auditoria do Sistema
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
            Rastreabilidade completa de todas as ações
          </p>
        </div>
        <button
          onClick={exportMarkdown}
          className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all shadow-md active:scale-95 shrink-0"
        >
          <FileText size={16} className="text-emerald-400" />
          <span>Exportar Auditoria (.md)</span>
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative group">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-primary dark:group-focus-within:text-sky-400 transition-colors"
            size={18}
          />
          <input
            type="text"
            placeholder="Pesquisar por utilizador, ação ou detalhes..."
            className="w-full pl-12 pr-4 py-3.5 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl text-sm outline-none focus:border-brand-primary dark:focus:border-brand-accent transition-all shadow-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <select
            className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl px-4 py-3.5 text-sm outline-none focus:border-brand-primary transition-all shadow-sm dark:text-white"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
          >
            <option value="all">Todos os Módulos</option>
            <option value="finance">Financeiro</option>
            <option value="inventory">Inventário</option>
            <option value="sales">Vendas</option>
            <option value="technical">Serviços Técnicos</option>
            <option value="rh">RH</option>
            <option value="auth">Autenticação</option>
          </select>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse erp-table">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Data/Hora
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Utilizador
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Módulo
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Ação
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Detalhes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-700">
              {filteredLogs.map((log) => (
                <tr
                  key={log.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors"
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Clock size={14} className="text-slate-400" />
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        {new Date(log.timestamp).toLocaleString("pt-PT")}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-brand-primary/10 dark:bg-sky-500/15 flex items-center justify-center text-brand-primary dark:text-sky-400 font-black text-[10px]">
                        {(log.userName || "?").charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {log.userName || "Usuário Desconhecido"}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${getModuleColor(log.module)}`}
                    >
                      {log.module}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Info size={14} className="text-slate-400 shrink-0" />
                        <span className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {log.details}
                        </span>
                      </div>
                      {(log.oldValue || log.newValue) && (
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-brand-primary dark:hover:text-sky-400 transition-colors"
                        >
                          <ChevronRight size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredLogs.length === 0 && (
          <div className="text-center py-20">
            <History className="mx-auto text-slate-200 mb-4" size={48} />
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Nenhum registo encontrado
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Tente ajustar os seus filtros de pesquisa.
            </p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {selectedLog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedLog(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white dark:bg-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                    Detalhes da Alteração
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                    {selectedLog.action} •{" "}
                    {new Date(selectedLog.timestamp).toLocaleString("pt-PT")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {selectedLog.action === "delete" && selectedLog.oldValue && (
                    <button
                      onClick={() => handleRestore(selectedLog)}
                      className="px-3 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors dark:bg-emerald-900/30 dark:text-emerald-400 dark:hover:bg-emerald-900/50"
                    >
                      Restaurar
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedLog(null)}
                    className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-500 dark:text-slate-400 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Valor Anterior
                    </label>
                    <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-x-auto">
                      {selectedLog.oldValue ? (
                        <pre className="text-[11px] font-mono text-slate-600 dark:text-slate-400 leading-relaxed">
                          {JSON.stringify(selectedLog.oldValue, null, 2)}
                        </pre>
                      ) : (
                        <span className="text-xs italic text-slate-400">
                          Nenhum valor anterior (Criação)
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Novo Valor
                    </label>
                    <div className="p-4 bg-emerald-50/30 dark:bg-emerald-900/10 rounded-2xl border border-emerald-100/50 dark:border-emerald-900/20 overflow-x-auto">
                      {selectedLog.newValue ? (
                        <pre className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 leading-relaxed">
                          {JSON.stringify(selectedLog.newValue, null, 2)}
                        </pre>
                      ) : (
                        <span className="text-xs italic text-slate-400">
                          Nenhum novo valor (Eliminação)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {selectedLog.oldValue && selectedLog.newValue && (
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Resumo de Alterações
                    </label>
                    <div className="space-y-2">
                      {Object.keys(selectedLog.newValue).map((key) => {
                        const oldVal = selectedLog.oldValue[key];
                        const newVal = selectedLog.newValue[key];
                        if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
                          return (
                            <div
                              key={key}
                              className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl"
                            >
                              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
                                {key}
                              </span>
                              <div className="flex items-center gap-3">
                                <span className="text-xs text-slate-400 line-through">
                                  {String(oldVal)}
                                </span>
                                <ArrowRight
                                  size={12}
                                  className="text-slate-300"
                                />
                                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                  {String(newVal)}
                                </span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      })}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
