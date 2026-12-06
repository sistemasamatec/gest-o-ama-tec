import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wrench,
  X,
} from "lucide-react";
import type {
  Client,
  Employee,
  Equipment,
  MaintenanceContract,
  MaintenanceContractStatus,
  MaintenanceFrequency,
  PreventiveChecklistItem,
  PreventiveMaintenanceTask,
  ServiceOrder,
  Tab,
  ViewState,
} from "../types";
import {
  DEFAULT_PREVENTIVE_CHECKLIST,
  calculateContractKPIs,
  evaluatePreventiveAlerts,
  planContractSchedules,
} from "../lib/preventiveMaintenance";
import {
  completePreventiveTask,
  createMaintenanceContract,
  generateIdempotentPreventiveIntervention,
  savePlannedPreventiveTasksBatch,
  updateMaintenanceContract,
} from "../services/maintenanceService";
import { KpiCard } from "../ui/KpiCard";
import { Card } from "../ui/Card";

interface MaintenanceContractsViewProps {
  contracts: MaintenanceContract[];
  tasks: PreventiveMaintenanceTask[];
  clients: Client[];
  equipment: Equipment[];
  employees: Employee[];
  orders: ServiceOrder[];
  canManageContracts: boolean;
  currentUserUid?: string;
  currentUserName?: string;
  branchId?: string | null;
  onNavigate: (tab: Tab, view: ViewState) => void;
}

type MaintenanceSubTab = "contracts" | "agenda" | "alerts" | "kpis";

const FREQ_LABELS: Record<MaintenanceFrequency, string> = {
  monthly: "Mensal",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  annual: "Anual",
  custom: "Personalizada",
};

const STATUS_LABELS: Record<MaintenanceContractStatus, string> = {
  active: "Ativo",
  pending: "Pendente",
  suspended: "Suspenso",
  expired: "Expirado",
  cancelled: "Cancelado",
};

const fmtKz = (v: number) => `Kz ${Math.round(Number(v) || 0).toLocaleString("pt-PT")}`;

export function MaintenanceContractsView({
  contracts,
  tasks,
  clients,
  equipment,
  employees,
  orders,
  canManageContracts,
  currentUserUid,
  currentUserName,
  branchId,
  onNavigate,
}: MaintenanceContractsViewProps) {
  const [subTab, setSubTab] = useState<MaintenanceSubTab>("contracts");
  const [busy, setBusy] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [editingContract, setEditingContract] = useState<MaintenanceContract | null>(null);
  const [activeTaskModal, setActiveTaskModal] = useState<PreventiveMaintenanceTask | null>(null);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const validContracts = useMemo(
    () => contracts.filter((c) => !c.isTestData && !c.isSimulated),
    [contracts],
  );
  const validTasks = useMemo(
    () => tasks.filter((t) => !t.isTestData && !t.isSimulated),
    [tasks],
  );

  const kpiResult = useMemo(
    () => calculateContractKPIs(validContracts, validTasks, orders, todayIso),
    [validContracts, validTasks, orders, todayIso],
  );

  const alerts = useMemo(
    () => evaluatePreventiveAlerts(validContracts, validTasks, equipment, orders, todayIso),
    [validContracts, validTasks, equipment, orders, todayIso],
  );

  // Contract Form State
  const [contractTitle, setContractTitle] = useState("");
  const [contractClientId, setContractClientId] = useState("");
  const [contractEquipIds, setContractEquipIds] = useState<string[]>([]);
  const [contractFreq, setContractFreq] = useState<MaintenanceFrequency>("quarterly");
  const [customIntervalDays, setCustomIntervalDays] = useState(30);
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [monthlyValue, setMonthlyValue] = useState(0);
  const [slaHours, setSlaHours] = useState(24);
  const [defaultTechId, setDefaultTechId] = useState("");
  const [checklistText, setChecklistText] = useState(DEFAULT_PREVENTIVE_CHECKLIST.join("\n"));
  const [contractNotes, setContractNotes] = useState("");

  // Task completion modal state
  const [taskChecklist, setTaskChecklist] = useState<PreventiveChecklistItem[]>([]);
  const [taskPartsText, setTaskPartsText] = useState("");
  const [taskTests, setTaskTests] = useState("");
  const [taskNotes, setTaskNotes] = useState("");
  const [taskCost, setTaskCost] = useState(0);

  const clientEquipment = useMemo(
    () => equipment.filter((e) => !contractClientId || e.clientId === contractClientId),
    [equipment, contractClientId],
  );

  const technicians = useMemo(
    () => employees.filter((e) => e.status === "active"),
    [employees],
  );

  const openNewContract = () => {
    setEditingContract(null);
    setContractTitle("");
    setContractClientId("");
    setContractEquipIds([]);
    setContractFreq("quarterly");
    setCustomIntervalDays(30);
    setStartDate(todayIso);
    const nextYr = new Date();
    nextYr.setFullYear(nextYr.getFullYear() + 1);
    setEndDate(nextYr.toISOString().slice(0, 10));
    setMonthlyValue(0);
    setSlaHours(24);
    setDefaultTechId("");
    setChecklistText(DEFAULT_PREVENTIVE_CHECKLIST.join("\n"));
    setContractNotes("");
    setShowContractModal(true);
  };

  const openEditContract = (c: MaintenanceContract) => {
    setEditingContract(c);
    setContractTitle(c.title);
    setContractClientId(c.clientId);
    setContractEquipIds(c.equipmentIds || []);
    setContractFreq(c.frequency);
    setCustomIntervalDays(c.customIntervalDays || 30);
    setStartDate(c.startDate.slice(0, 10));
    setEndDate(c.endDate.slice(0, 10));
    setMonthlyValue(c.monthlyValue || 0);
    setSlaHours(c.slaHours || 24);
    setDefaultTechId(c.defaultTechnicianId || "");
    setChecklistText((c.checklistTemplate || DEFAULT_PREVENTIVE_CHECKLIST).join("\n"));
    setContractNotes(c.notes || "");
    setShowContractModal(true);
  };

  const handleSaveContract = async () => {
    if (!contractTitle.trim() || !contractClientId) {
      toast.warning("Preencha o título do contrato e selecione o cliente.");
      return;
    }
    setBusy(true);
    try {
      const cli = clients.find((c) => c.id === contractClientId);
      const tech = employees.find((e) => e.id === defaultTechId);
      const checklistTemplate = checklistText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      const eqSummary = contractEquipIds
        .map((id) => {
          const e = equipment.find((x) => x.id === id);
          return e ? `${e.brand} ${e.model}` : "";
        })
        .filter(Boolean)
        .join(", ");

      if (editingContract) {
        await updateMaintenanceContract(editingContract.id, {
          title: contractTitle.trim(),
          clientId: contractClientId,
          clientName: cli?.name || editingContract.clientName,
          equipmentIds: contractEquipIds,
          equipmentSummary: eqSummary,
          frequency: contractFreq,
          customIntervalDays: contractFreq === "custom" ? customIntervalDays : undefined,
          startDate,
          endDate,
          monthlyValue: Number(monthlyValue) || 0,
          annualValue: (Number(monthlyValue) || 0) * 12,
          slaHours: Number(slaHours) || 24,
          defaultTechnicianId: tech?.id,
          defaultTechnicianName: tech?.name,
          checklistTemplate,
          notes: contractNotes,
        });
        toast.success("Contrato atualizado com sucesso!");
      } else {
        const number = `CTR-${new Date().getFullYear()}/${String(validContracts.length + 1).padStart(4, "0")}`;
        await createMaintenanceContract({
          companyId: "amatec",
          branchId: branchId || undefined,
          contractNumber: number,
          title: contractTitle.trim(),
          clientId: contractClientId,
          clientName: cli?.name || "Cliente",
          equipmentIds: contractEquipIds,
          equipmentSummary: eqSummary,
          frequency: contractFreq,
          customIntervalDays: contractFreq === "custom" ? customIntervalDays : undefined,
          startDate,
          endDate,
          monthlyValue: Number(monthlyValue) || 0,
          annualValue: (Number(monthlyValue) || 0) * 12,
          slaHours: Number(slaHours) || 24,
          defaultTechnicianId: tech?.id,
          defaultTechnicianName: tech?.name,
          checklistTemplate,
          status: "active",
          autoGenerateOS: true,
          notes: contractNotes,
          createdBy: currentUserName || "Gestor",
        });
        toast.success(`Contrato ${number} criado!`);
      }
      setShowContractModal(false);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao guardar contrato.");
    } finally {
      setBusy(false);
    }
  };

  const handlePlanNextQuarter = async () => {
    setBusy(true);
    try {
      let totalCreated = 0;
      const toSave: Omit<PreventiveMaintenanceTask, "id" | "createdAt" | "updatedAt">[] = [];
      validContracts.forEach((c) => {
        const planned = planContractSchedules(c, validTasks, equipment, todayIso, 3);
        toSave.push(...planned);
      });
      if (toSave.length > 0) {
        totalCreated = await savePlannedPreventiveTasksBatch(toSave);
      }
      toast.success(
        totalCreated > 0
          ? `${totalCreated} manutenções preventivas programadas para os próximos 3 meses.`
          : "Todas as preventivas do período já se encontram programadas.",
      );
    } catch (err) {
      console.error(err);
      toast.error("Erro ao programar preventivas.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateOSForTask = async (task: PreventiveMaintenanceTask) => {
    const contract = validContracts.find((c) => c.id === task.contractId);
    const eq = equipment.find((e) => e.id === task.equipmentId);
    if (!contract || !eq) {
      toast.error("Contrato ou equipamento associado não encontrado.");
      return;
    }
    setBusy(true);
    try {
      const cli = clients.find((c) => c.id === contract.clientId);
      const res = await generateIdempotentPreventiveIntervention({
        contract,
        equipment: eq,
        client: cli,
        scheduledDate: task.scheduledDate,
        existingTask: task,
        currentUserUid,
        currentUserName,
      });
      if (res.created) {
        toast.success("OS preventiva e Agendamento criados com sucesso!");
      } else {
        toast.info("Esta preventiva já possuía OS e Agendamento vinculados (idempotência garantida).");
      }
    } catch (err) {
      console.error(err);
      toast.error("Erro ao gerar OS preventiva.");
    } finally {
      setBusy(false);
    }
  };

  const openTaskCompletion = (task: PreventiveMaintenanceTask) => {
    setActiveTaskModal(task);
    setTaskChecklist(
      task.checklist && task.checklist.length > 0
        ? task.checklist
        : DEFAULT_PREVENTIVE_CHECKLIST.map((item) => ({ item, checked: false })),
    );
    setTaskPartsText(
      (task.partsReplaced || []).map((p) => `${p.name} x${p.quantity}`).join(", "),
    );
    setTaskTests(task.postMaintenanceTests || "");
    setTaskNotes(task.technicalNotes || "");
    setTaskCost(task.cost || 0);
  };

  const handleCompleteTask = async () => {
    if (!activeTaskModal) return;
    setBusy(true);
    try {
      const contract = validContracts.find((c) => c.id === activeTaskModal.contractId);
      const partsReplaced = taskPartsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ name, quantity: 1 }));

      await completePreventiveTask({
        task: activeTaskModal,
        contract,
        checklist: taskChecklist,
        partsReplaced,
        postMaintenanceTests: taskTests,
        technicalNotes: taskNotes,
        cost: Number(taskCost) || 0,
      });
      toast.success("Manutenção preventiva registada como concluída!");
      setActiveTaskModal(null);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao concluir manutenção preventiva.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase flex items-center gap-2">
            <ShieldCheck className="text-brand-accent" size={24} />
            Manutenção Preventiva & Contratos
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mt-0.5">
            Planos periódicos, contratos de assistência técnica, alertas e cumprimento SLA
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageContracts && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handlePlanNextQuarter}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 text-white text-xs font-bold disabled:opacity-50"
              >
                <RefreshCw size={14} /> Programar Ciclo (3 Meses)
              </button>
              <button
                type="button"
                onClick={openNewContract}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-black uppercase tracking-wider shadow-sm"
              >
                <Plus size={16} /> Novo Contrato
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Contratos Ativos"
          subtitle={`${kpiResult.summary.expiringContracts} a vencer • ${kpiResult.summary.expiredContracts} expirados`}
          value={kpiResult.summary.activeContracts}
          icon={<FileText size={18} className="text-indigo-500" />}
        />
        <KpiCard
          title="Cumprimento Preventivo"
          subtitle={`${kpiResult.summary.completedTasks} concluídas • ${kpiResult.summary.overdueTasks} atrasadas`}
          value={`${kpiResult.summary.overallComplianceRate.toFixed(1)}%`}
          icon={<CheckCircle2 size={18} className="text-emerald-500" />}
        />
        <KpiCard
          title="Receita Contratual"
          subtitle={`Custos preventivos: ${fmtKz(kpiResult.summary.totalContractCost)}`}
          value={fmtKz(kpiResult.summary.totalContractRevenue)}
          icon={<TrendingUp size={18} className="text-teal-500" />}
        />
        <KpiCard
          title="Alertas Preventivos"
          subtitle={`${kpiResult.summary.pendingTasks} manutenções agendadas`}
          value={alerts.length}
          icon={<AlertTriangle size={18} className="text-amber-500" />}
        />
      </div>

      {/* Subtabs */}
      <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 w-fit">
        {(
          [
            { id: "contracts", label: `Contratos (${validContracts.length})` },
            { id: "agenda", label: `Agenda Preventiva (${validTasks.length})` },
            { id: "alerts", label: `Alertas (${alerts.length})` },
            { id: "kpis", label: "KPIs & Rentabilidade" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
              subTab === t.id
                ? "bg-brand-accent text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Subtab Views */}
      {subTab === "contracts" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {validContracts.map((c) => (
            <Card key={c.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {c.contractNumber} • {FREQ_LABELS[c.frequency]}
                  </span>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                    {c.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {c.clientName}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                    c.status === "active"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                      : c.status === "expired" || c.status === "cancelled"
                        ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                  }`}
                >
                  {STATUS_LABELS[c.status]}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/40">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Equipamentos</p>
                  <p className="font-black text-slate-800 dark:text-slate-100">
                    {(c.equipmentIds || []).length}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/40">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Mensalidade</p>
                  <p className="font-black text-slate-800 dark:text-slate-100">
                    {fmtKz(c.monthlyValue)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/40">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Vigência</p>
                  <p className="font-bold text-slate-700 dark:text-slate-200 truncate">
                    {c.endDate?.slice(0, 10)}
                  </p>
                </div>
              </div>

              {c.equipmentSummary && (
                <p className="mt-3 text-[11px] text-slate-500 truncate">
                  Equipamentos: {c.equipmentSummary}
                </p>
              )}

              {canManageContracts && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEditContract(c)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-600"
                  >
                    Editar Contrato
                  </button>
                  {c.status === "active" && (
                    <button
                      type="button"
                      onClick={() => updateMaintenanceContract(c.id, { status: "suspended" })}
                      className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-xs font-bold"
                    >
                      Suspender
                    </button>
                  )}
                  {c.status === "suspended" && (
                    <button
                      type="button"
                      onClick={() => updateMaintenanceContract(c.id, { status: "active" })}
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
                    >
                      Reativar
                    </button>
                  )}
                </div>
              )}
            </Card>
          ))}

          {validContracts.length === 0 && (
            <Card className="md:col-span-2 text-center py-10">
              <p className="text-sm font-bold text-slate-500">
                Nenhum contrato de manutenção preventiva registado.
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Crie um contrato para automatizar o plano preventivo e alertas de equipamentos.
              </p>
            </Card>
          )}
        </div>
      )}

      {subTab === "agenda" && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                  <th className="py-3 px-3">Data Prevista</th>
                  <th className="py-3 px-3">Contrato</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Equipamento</th>
                  <th className="py-3 px-3">Técnico</th>
                  <th className="py-3 px-3">Estado</th>
                  <th className="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {validTasks
                  .slice()
                  .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
                  .map((task) => {
                    const isLate =
                      task.status !== "completed" &&
                      task.status !== "cancelled" &&
                      task.scheduledDate.slice(0, 10) < todayIso;
                    return (
                      <tr key={task.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 font-bold">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar size={13} className="text-indigo-500" />
                            {task.scheduledDate.slice(0, 10)}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold">{task.contractNumber || task.contractId}</td>
                        <td className="py-3 px-3">{task.clientName}</td>
                        <td className="py-3 px-3 font-semibold">{task.equipmentName}</td>
                        <td className="py-3 px-3 text-slate-500">
                          {task.technicianName || "Por definir"}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              task.status === "completed"
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                : isLate || task.status === "overdue"
                                  ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                                  : "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
                            }`}
                          >
                            {task.status === "completed"
                              ? "Concluída"
                              : isLate
                                ? "Atrasada"
                                : "Programada"}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right space-x-2">
                          {task.serviceOrderId ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate("os", { type: "detail", id: task.serviceOrderId! })
                              }
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 font-bold"
                            >
                              Ver OS
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleGenerateOSForTask(task)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
                            >
                              Gerar OS & Agenda
                            </button>
                          )}
                          {task.status !== "completed" && (
                            <button
                              type="button"
                              onClick={() => openTaskCompletion(task)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            >
                              Checklist & Concluir
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                {validTasks.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Nenhuma intervenção preventiva programada. Clique em "Programar Ciclo (3 Meses)" acima.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {subTab === "alerts" && (
        <Card>
          <div className="space-y-3">
            {alerts.map((al) => (
              <div
                key={al.id}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                  al.severity === "high"
                    ? "bg-red-50/50 dark:bg-red-950/20 border-red-200 dark:border-red-900/40"
                    : al.severity === "medium"
                      ? "bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40"
                      : "bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700"
                }`}
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    size={18}
                    className={
                      al.severity === "high"
                        ? "text-red-500 mt-0.5"
                        : al.severity === "medium"
                          ? "text-amber-500 mt-0.5"
                          : "text-indigo-500 mt-0.5"
                    }
                  />
                  <div>
                    <p className="text-xs font-black text-slate-900 dark:text-white">{al.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{al.description}</p>
                  </div>
                </div>
                {al.equipmentId && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate("equipment", { type: "detail", id: al.equipmentId! })
                    }
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold shrink-0"
                  >
                    Ver Equipamento
                  </button>
                )}
              </div>
            ))}
            {alerts.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">
                Sem alertas de manutenção preventiva ou vencimento de contratos.
              </p>
            )}
          </div>
        </Card>
      )}

      {subTab === "kpis" && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                  <th className="py-3 px-3">Contrato</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3 text-right">Concluídas / Total</th>
                  <th className="py-3 px-3 text-right">Cumprimento</th>
                  <th className="py-3 px-3 text-right">Receita Contrato</th>
                  <th className="py-3 px-3 text-right">Custo Preventivo</th>
                  <th className="py-3 px-3 text-right">Rentabilidade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {kpiResult.contracts.map((k) => (
                  <tr key={k.contractId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 font-bold">
                      {k.contractNumber} • {k.title}
                    </td>
                    <td className="py-3 px-3">{k.clientName}</td>
                    <td className="py-3 px-3 text-right">
                      {k.completedTasks} / {k.totalTasks}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      {k.complianceRatePercent.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-semibold">{fmtKz(k.contractRevenue)}</td>
                    <td className="py-3 px-3 text-right text-rose-600">{fmtKz(k.totalCost)}</td>
                    <td
                      className={`py-3 px-3 text-right font-black ${
                        k.profitabilityAmount >= 0 ? "text-emerald-600" : "text-red-600"
                      }`}
                    >
                      {fmtKz(k.profitabilityAmount)} ({k.profitabilityMarginPercent.toFixed(1)}%)
                    </td>
                  </tr>
                ))}
                {kpiResult.contracts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Sem contratos para apresentar indicadores.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal Criar / Editar Contrato */}
      {showContractModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="text-base font-black uppercase text-slate-900 dark:text-white flex items-center gap-2">
                <Wrench size={18} className="text-brand-accent" />
                {editingContract ? "Editar Contrato Preventivo" : "Novo Contrato de Manutenção"}
              </h3>
              <button
                type="button"
                onClick={() => setShowContractModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-xl"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase block mb-1">
                    Título do Contrato *
                  </label>
                  <input
                    type="text"
                    value={contractTitle}
                    onChange={(e) => setContractTitle(e.target.value)}
                    placeholder="Ex.: Contrato Climatização Sede"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase block mb-1">
                    Cliente *
                  </label>
                  <select
                    value={contractClientId}
                    onChange={(e) => {
                      setContractClientId(e.target.value);
                      setContractEquipIds([]);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  >
                    <option value="">-- Selecionar Cliente --</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-500 uppercase block mb-1">
                  Equipamentos Abrangidos ({contractEquipIds.length})
                </label>
                <div className="max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {clientEquipment.map((eq) => {
                    const checked = contractEquipIds.includes(eq.id);
                    return (
                      <label
                        key={eq.id}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border ${
                          checked
                            ? "bg-indigo-50 dark:bg-indigo-900/30 border-indigo-300"
                            : "border-transparent hover:bg-slate-50 dark:hover:bg-slate-900/40"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setContractEquipIds((prev) =>
                              e.target.checked
                                ? [...prev, eq.id]
                                : prev.filter((id) => id !== eq.id),
                            );
                          }}
                        />
                        <span className="truncate font-semibold">
                          {eq.type} • {eq.brand} {eq.model}
                        </span>
                      </label>
                    );
                  })}
                  {clientEquipment.length === 0 && (
                    <p className="text-slate-400 col-span-2 p-2">
                      Selecione um cliente com equipamentos registados.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase block mb-1">
                    Periodicidade
                  </label>
                  <select
                    value={contractFreq}
                    onChange={(e) => setContractFreq(e.target.value as MaintenanceFrequency)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  >
                    <option value="monthly">Mensal</option>
                    <option value="quarterly">Trimestral</option>
                    <option value="semiannual">Semestral</option>
                    <option value="annual">Anual</option>
                    <option value="custom">Personalizada</option>
                  </select>
                </div>
                {contractFreq === "custom" && (
                  <div>
                    <label className="font-bold text-slate-500 uppercase block mb-1">
                      Intervalo (dias)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={customIntervalDays}
                      onChange={(e) => setCustomIntervalDays(Number(e.target.value) || 30)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                )}
                <div>
                  <label className="font-bold text-slate-500 uppercase block mb-1">Início</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase block mb-1">Fim</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase block mb-1">
                    Valor Mensal (Kz)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyValue}
                    onChange={(e) => setMonthlyValue(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase block mb-1">
                    SLA Atendimento (h)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={slaHours}
                    onChange={(e) => setSlaHours(Number(e.target.value) || 24)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase block mb-1">
                    Técnico Responsável
                  </label>
                  <select
                    value={defaultTechId}
                    onChange={(e) => setDefaultTechId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  >
                    <option value="">-- Por definir --</option>
                    {technicians.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-500 uppercase block mb-1">
                  Checklist Técnico Padrão (1 item por linha)
                </label>
                <textarea
                  rows={4}
                  value={checklistText}
                  onChange={(e) => setChecklistText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-500 uppercase block mb-1">Observações</label>
                <input
                  type="text"
                  value={contractNotes}
                  onChange={(e) => setContractNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowContractModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveContract}
                className="px-5 py-2 rounded-xl bg-brand-gradient text-white text-xs font-black uppercase disabled:opacity-50"
              >
                {busy ? "A guardar..." : "Guardar Contrato"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Concluir Checklist Preventiva */}
      {activeTaskModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardCheck size={18} className="text-emerald-500" />
                Registo Preventivo: {activeTaskModal.equipmentName}
              </h3>
              <button
                type="button"
                onClick={() => setActiveTaskModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="space-y-2">
                <p className="font-bold uppercase text-slate-500">Checklist Técnico</p>
                {taskChecklist.map((item, idx) => (
                  <label
                    key={idx}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/40 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => {
                        setTaskChecklist((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, checked: e.target.checked } : it,
                          ),
                        );
                      }}
                    />
                    <span className={item.checked ? "line-through text-slate-400" : "font-medium"}>
                      {item.item}
                    </span>
                  </label>
                ))}
              </div>

              <div>
                <label className="font-bold uppercase text-slate-500 block mb-1">
                  Peças Substituídas (separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={taskPartsText}
                  onChange={(e) => setTaskPartsText(e.target.value)}
                  placeholder="Ex.: Filtro de ar, Pasta térmica"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="font-bold uppercase text-slate-500 block mb-1">
                  Testes Realizados Pós-Manutenção
                </label>
                <input
                  type="text"
                  value={taskTests}
                  onChange={(e) => setTaskTests(e.target.value)}
                  placeholder="Ex.: Teste de carga 30min OK, temperatura estável 21°C"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold uppercase text-slate-500 block mb-1">
                    Custo Direto (Kz)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={taskCost}
                    onChange={(e) => setTaskCost(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold uppercase text-slate-500 block mb-1">
                    Observações Técnicas
                  </label>
                  <input
                    type="text"
                    value={taskNotes}
                    onChange={(e) => setTaskNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveTaskModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCompleteTask}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50"
              >
                {busy ? "A finalizar..." : "Confirmar Conclusão"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
