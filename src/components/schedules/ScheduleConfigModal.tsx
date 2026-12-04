import React, { useState } from "react";
import { CalendarOff, Clock, Plus, Save, Trash2, X } from "lucide-react";
import type {
  Employee,
  ScheduleServiceTypeConfig,
  TechnicianWorkBlock,
} from "../../types";
import { DEFAULT_SERVICE_TYPE_CONFIGS } from "../../lib/schedulingUtils";
import {
  deleteWorkBlock,
  saveServiceTypeConfig,
  saveWorkBlock,
} from "../../services/schedulingService";

interface ScheduleConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  serviceTypeConfigs: ScheduleServiceTypeConfig[];
  workBlocks: TechnicianWorkBlock[];
  companyId?: string;
  showToast?: (message: string, type?: "success" | "error" | "warning" | "info") => void;
}

export function ScheduleConfigModal({
  isOpen,
  onClose,
  employees,
  serviceTypeConfigs,
  workBlocks,
  companyId = "amatec",
  showToast,
}: ScheduleConfigModalProps) {
  const [tab, setTab] = useState<"durations" | "blocks">("durations");
  const [savingId, setSavingId] = useState<string | null>(null);

  const effectiveTypes = serviceTypeConfigs.length > 0 ? serviceTypeConfigs : DEFAULT_SERVICE_TYPE_CONFIGS;
  const [durations, setDurations] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    effectiveTypes.forEach((t) => {
      init[t.id] = t.defaultDurationMinutes;
    });
    return init;
  });

  // Work block form
  const [blockEmployeeId, setBlockEmployeeId] = useState("");
  const [blockType, setBlockType] = useState<"folga" | "bloqueio" | "feriado" | "formacao">("folga");
  const [blockStartDate, setBlockStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [blockStartTime, setBlockStartTime] = useState("08:00");
  const [blockEndDate, setBlockEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [blockEndTime, setBlockEndTime] = useState("18:00");
  const [blockReason, setBlockReason] = useState("");

  if (!isOpen) return null;

  const handleSaveDuration = async (cfg: ScheduleServiceTypeConfig) => {
    setSavingId(cfg.id);
    try {
      await saveServiceTypeConfig(
        {
          ...cfg,
          defaultDurationMinutes: Math.max(15, Number(durations[cfg.id] || cfg.defaultDurationMinutes)),
        },
        companyId
      );
      showToast?.(`Duração de "${cfg.name}" atualizada.`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar duração.", "error");
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockEmployeeId || !blockReason.trim()) {
      showToast?.("Selecione o técnico e o motivo do bloqueio/folga.", "warning");
      return;
    }
    const emp = employees.find((x) => x.id === blockEmployeeId);
    setSavingId("block_create");
    try {
      await saveWorkBlock(
        {
          technicianId: blockEmployeeId,
          technicianName: emp?.name || "Técnico",
          employeeId: blockEmployeeId,
          employeeName: emp?.name || "Técnico",
          type: blockType,
          startDate: `${blockStartDate}T${blockStartTime}:00+01:00`,
          endDate: `${blockEndDate}T${blockEndTime}:00+01:00`,
          reason: blockReason.trim(),
          active: true,
          createdAt: new Date().toISOString(),
        },
        companyId
      );
      setBlockReason("");
      showToast?.("Bloqueio/folga registado com sucesso.", "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao criar bloqueio.", "error");
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteBlock = async (id: string) => {
    try {
      await deleteWorkBlock(id);
      showToast?.("Bloqueio removido.", "info");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao remover bloqueio.", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Configurações de Agenda & Disponibilidade
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Durações padrão por tipo de serviço e bloqueios/folgas dos técnicos
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6 pt-3 flex gap-2 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab("durations")}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors ${
              tab === "durations"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500"
            }`}
          >
            <Clock size={14} className="inline mr-1.5" /> Durações por Serviço
          </button>
          <button
            type="button"
            onClick={() => setTab("blocks")}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors ${
              tab === "blocks"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500"
            }`}
          >
            <CalendarOff size={14} className="inline mr-1.5" /> Folgas & Bloqueios ({workBlocks.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {tab === "durations" ? (
            <div className="space-y-3">
              {effectiveTypes.map((cfg) => (
                <div
                  key={cfg.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{cfg.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Categoria: {cfg.category}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={15}
                      step={15}
                      value={durations[cfg.id] ?? cfg.defaultDurationMinutes}
                      onChange={(e) =>
                        setDurations((prev) => ({
                          ...prev,
                          [cfg.id]: Number(e.target.value || 60),
                        }))
                      }
                      className="w-20 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-right tabular-nums"
                    />
                    <span className="text-xs text-slate-500">min</span>
                    <button
                      type="button"
                      disabled={savingId === cfg.id}
                      onClick={() => handleSaveDuration(cfg)}
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Save size={13} /> Guardar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateBlock}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
              >
                <p className="text-xs font-black uppercase text-slate-500">Registar Novo Bloqueio / Folga</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={blockEmployeeId}
                    onChange={(e) => setBlockEmployeeId(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                  >
                    <option value="">Selecionar Técnico...</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={blockType}
                    onChange={(e) => setBlockType(e.target.value as any)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                  >
                    <option value="folga">Folga</option>
                    <option value="bloqueio">Bloqueio de Agenda</option>
                    <option value="feriado">Feriado / Dispensa</option>
                    <option value="formacao">Formação</option>
                  </select>
                  <input
                    type="date"
                    value={blockStartDate}
                    onChange={(e) => setBlockStartDate(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                  <input
                    type="time"
                    value={blockStartTime}
                    onChange={(e) => setBlockStartTime(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                  <input
                    type="date"
                    value={blockEndDate}
                    onChange={(e) => setBlockEndDate(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                  <input
                    type="time"
                    value={blockEndTime}
                    onChange={(e) => setBlockEndTime(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    placeholder="Motivo (ex: Folga compensatória, curso técnico...)"
                    className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                  <button
                    type="submit"
                    disabled={savingId === "block_create"}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Plus size={14} /> Adicionar
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {workBlocks.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 py-4">Nenhum bloqueio registado.</p>
                ) : (
                  workBlocks.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {b.employeeName || b.employeeId} • <span className="uppercase text-indigo-600">{b.type}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {new Date(b.startDate).toLocaleString("pt-PT")} → {new Date(b.endDate).toLocaleString("pt-PT")}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{b.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(b.id)}
                        className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                        title="Remover bloqueio"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
