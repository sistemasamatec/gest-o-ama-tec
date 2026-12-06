import React, { useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { toast } from "sonner";
import {
  Activity,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  TrendingUp,
  UserCheck,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { db } from "../firebase";
import type {
  CommissionCalculationBase,
  CommissionEntry,
  CommissionRule,
  CommissionRuleType,
  Employee,
  Invoice,
  PerformanceReview,
  ServiceOrder,
  ServiceSchedule,
  StockItem,
  ToolAssignment,
  Transaction,
  UserRole,
} from "../types";
import {
  calculateTechnicianCommissions,
  computeTechnicianProductivity,
  type TechnicianProductivityStats,
} from "../lib/technicianProductivity";
import { AMATEC_CHART_COLORS } from "../lib/financeAnalytics";
import { canPerformAction } from "../utils/rbac";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";
import { ChartCard } from "../ui/ChartCard";
import { DenseTable } from "../ui/DenseTable";
import { KpiCard } from "../ui/KpiCard";

const fmtKz = (v: number) =>
  `Kz ${Math.round(Number(v) || 0).toLocaleString("pt-PT")}`;

const fmtMinutes = (mins: number | null): string => {
  if (mins === null || !Number.isFinite(mins)) return "N/D";
  if (mins < 60) return `${Math.round(mins)} min`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `${h}h ${m}m`;
};

const RULE_TYPE_LABELS: Record<CommissionRuleType, string> = {
  per_service: "Por Serviço",
  participation: "Participação Equipa",
  productivity_bonus: "Bónus Produtividade",
  quality_bonus: "Bónus Qualidade",
  target_bonus: "Meta Mensal",
};

const BASE_LABELS: Record<CommissionCalculationBase, string> = {
  net_revenue: "Receita Líquida",
  operating_profit: "Lucro Operacional",
  labor_cost: "Mão de Obra",
};

interface TechnicianProductivityViewProps {
  orders?: ServiceOrder[];
  stock?: StockItem[];
  invoices?: Invoice[];
  transactions?: Transaction[];
  employees?: Employee[];
  serviceSchedules?: ServiceSchedule[];
  performanceReviews?: PerformanceReview[];
  toolAssignments?: ToolAssignment[];
  commissionRules?: CommissionRule[];
  commissionEntries?: CommissionEntry[];
  currentUserRole?: UserRole | string;
  currentUserId?: string;
  currentUserName?: string;
  companyId?: string;
  branchId?: string | null;
}

export function TechnicianProductivityView({
  orders = [],
  stock = [],
  invoices = [],
  transactions = [],
  employees = [],
  serviceSchedules = [],
  performanceReviews = [],
  toolAssignments = [],
  commissionRules = [],
  commissionEntries = [],
  currentUserRole,
  currentUserId,
  currentUserName,
  companyId = "amatec",
  branchId,
}: TechnicianProductivityViewProps) {
  const isTecnico = String(currentUserRole || "").toLowerCase() === "tecnico";
  const canManageCommissions =
    !isTecnico && canPerformAction(currentUserRole, "manage_commissions");

  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [techFilter, setTechFilter] = useState<string>("all");
  const [activeSection, setActiveSection] = useState<
    "scorecard" | "commissions" | "rules"
  >("scorecard");

  // Commission rule form state
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [ruleName, setRuleName] = useState("");
  const [ruleType, setRuleType] = useState<CommissionRuleType>("participation");
  const [ruleBase, setRuleBase] =
    useState<CommissionCalculationBase>("operating_profit");
  const [rulePercentage, setRulePercentage] = useState<string>("10");
  const [ruleFixedAmount, setRuleFixedAmount] = useState<string>("0");
  const [ruleCategory, setRuleCategory] = useState<string>("all");
  const [ruleMinFTF, setRuleMinFTF] = useState<string>("");
  const [ruleMinRating, setRuleMinRating] = useState<string>("");
  const [ruleMonthlyTarget, setRuleMonthlyTarget] = useState<string>("");
  const [savingRule, setSavingRule] = useState(false);
  const [syncingCommissions, setSyncingCommissions] = useState(false);

  const availablePeriods = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.isTestData || o.isSimulated) return;
      const d = String(o.checkOutAt || o.updatedAt || o.createdAt || "");
      if (/^\d{4}-\d{2}/.test(d)) set.add(d.slice(0, 7));
    });
    const currentMonth = new Date().toISOString().slice(0, 7);
    set.add(currentMonth);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [orders]);

  const rawStats = useMemo(
    () =>
      computeTechnicianProductivity({
        orders,
        stock,
        invoices,
        transactions,
        employees,
        serviceSchedules,
        performanceReviews,
        toolAssignments,
        period: periodFilter,
      }),
    [
      orders,
      stock,
      invoices,
      transactions,
      employees,
      serviceSchedules,
      performanceReviews,
      toolAssignments,
      periodFilter,
    ],
  );

  const visibleStats = useMemo(() => {
    let list = rawStats;
    if (isTecnico) {
      const normalizedMe = String(currentUserName || "").trim().toLowerCase();
      list = list.filter(
        (s) =>
          (currentUserId && s.technicianId === currentUserId) ||
          (normalizedMe && s.technicianName.trim().toLowerCase() === normalizedMe),
      );
    } else if (techFilter !== "all") {
      list = list.filter((s) => s.technicianId === techFilter);
    }
    return list;
  }, [rawStats, isTecnico, currentUserId, currentUserName, techFilter]);

  const previewCommissions = useMemo(
    () =>
      calculateTechnicianCommissions({
        orders,
        stock,
        invoices,
        transactions,
        rules: commissionRules,
        employees,
        techniciansStats: rawStats,
        existingEntries: commissionEntries,
        period: periodFilter,
      }),
    [
      orders,
      stock,
      invoices,
      transactions,
      commissionRules,
      employees,
      rawStats,
      commissionEntries,
      periodFilter,
    ],
  );

  const savedEntriesMap = useMemo(() => {
    const m = new Map<string, CommissionEntry>();
    commissionEntries.forEach((e) => {
      if (e?.id && !e.isTestData && !e.isSimulated) m.set(e.id, e);
    });
    return m;
  }, [commissionEntries]);

  const visibleCommissionEntries = useMemo(() => {
    const merged = new Map<string, CommissionEntry>();
    commissionEntries
      .filter((e) => !e.isTestData && !e.isSimulated)
      .filter((e) => periodFilter === "all" || e.period === periodFilter)
      .forEach((e) => merged.set(e.id, e));
    previewCommissions.forEach((e) => {
      if (!merged.has(e.id)) merged.set(e.id, e);
    });

    let list = Array.from(merged.values());
    if (isTecnico) {
      const normalizedMe = String(currentUserName || "").trim().toLowerCase();
      list = list.filter(
        (e) =>
          (currentUserId && e.technicianId === currentUserId) ||
          (normalizedMe && e.technicianName.trim().toLowerCase() === normalizedMe),
      );
    } else if (techFilter !== "all") {
      list = list.filter((e) => e.technicianId === techFilter);
    }
    return list.sort((a, b) => b.commissionAmount - a.commissionAmount);
  }, [
    commissionEntries,
    previewCommissions,
    periodFilter,
    isTecnico,
    currentUserId,
    currentUserName,
    techFilter,
  ]);

  const kpis = useMemo(() => {
    const totalCompleted = visibleStats.reduce((s, t) => s + t.completedCount, 0);
    const totalAssigned = visibleStats.reduce((s, t) => s + t.assignedCount, 0);
    const totalOverdue = visibleStats.reduce((s, t) => s + t.overdueCount, 0);
    const ftfNum = visibleStats.reduce((s, t) => s + t.firstTimeFixCount, 0);
    const avgFTF = totalCompleted > 0 ? (ftfNum / totalCompleted) * 100 : 0;
    const totalProfit = visibleStats.reduce(
      (s, t) => s + t.operatingProfitGenerated,
      0,
    );
    const totalCommissions = visibleCommissionEntries
      .filter((c) => c.status !== "cancelled")
      .reduce((s, c) => s + c.commissionAmount, 0);
    return {
      techCount: visibleStats.length,
      totalCompleted,
      totalAssigned,
      totalOverdue,
      avgFTF,
      totalProfit,
      totalCommissions,
    };
  }, [visibleStats, visibleCommissionEntries]);

  const chartData = useMemo(
    () =>
      visibleStats.slice(0, 10).map((s) => ({
        name: s.technicianName.split(" ")[0],
        concluidas: s.completedCount,
        qualidade: Math.round(s.qualityScore),
        ftf: Math.round(s.firstTimeFixRatePct),
      })),
    [visibleStats],
  );

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCommissions) return;
    if (!ruleName.trim()) {
      toast.error("Indique o nome da regra de comissão.");
      return;
    }
    try {
      setSavingRule(true);
      const nowIso = new Date().toISOString();
      const payload: Record<string, any> = {
        companyId,
        ...(branchId ? { branchId } : {}),
        name: ruleName.trim(),
        type: ruleType,
        calculationBase: ruleBase,
        percentage: Number(rulePercentage) || 0,
        fixedAmount: Number(ruleFixedAmount) || 0,
        serviceCategory: ruleCategory,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (ruleMinFTF !== "") payload.minFirstTimeFixRate = Number(ruleMinFTF);
      if (ruleMinRating !== "") payload.minRating = Number(ruleMinRating);
      if (ruleMonthlyTarget !== "")
        payload.monthlyOrderTarget = Number(ruleMonthlyTarget);

      await addDoc(collection(db, "commission_rules"), payload);
      toast.success("Regra de comissão criada com sucesso.");
      setRuleName("");
      setShowRuleForm(false);
    } catch (err: any) {
      toast.error(err?.message || "Erro ao criar regra de comissão.");
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (rule: CommissionRule) => {
    if (!canManageCommissions) return;
    try {
      await updateDoc(doc(db, "commission_rules", rule.id), {
        active: !rule.active,
        updatedAt: new Date().toISOString(),
      });
      toast.success(rule.active ? "Regra desativada." : "Regra ativada.");
    } catch (err: any) {
      toast.error(err?.message || "Erro ao atualizar regra.");
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    if (!canManageCommissions) return;
    try {
      await deleteDoc(doc(db, "commission_rules", ruleId));
      toast.success("Regra removida.");
    } catch (err: any) {
      toast.error(err?.message || "Erro ao remover regra.");
    }
  };

  const handleSyncCommissions = async () => {
    if (!canManageCommissions) return;
    if (previewCommissions.length === 0) {
      toast.info("Nenhuma comissão elegível encontrada para o período selecionado.");
      return;
    }
    try {
      setSyncingCommissions(true);
      let createdCount = 0;
      for (const entry of previewCommissions) {
        if (savedEntriesMap.has(entry.id)) continue;
        const cleanEntry: Record<string, any> = { ...entry };
        Object.keys(cleanEntry).forEach((k) => {
          if (cleanEntry[k] === undefined) delete cleanEntry[k];
        });
        await setDoc(doc(db, "commission_entries", entry.id), cleanEntry, {
          merge: true,
        });
        createdCount += 1;
      }
      toast.success(
        createdCount > 0
          ? `${createdCount} lançamento(s) de comissão registados com idempotência.`
          : "Todas as comissões do período já se encontram sincronizadas.",
      );
    } catch (err: any) {
      toast.error(err?.message || "Erro ao sincronizar comissões.");
    } finally {
      setSyncingCommissions(false);
    }
  };

  const handleUpdateCommissionStatus = async (
    entry: CommissionEntry,
    status: "approved" | "paid" | "cancelled",
  ) => {
    if (!canManageCommissions) return;
    try {
      const nowIso = new Date().toISOString();
      const payload: Record<string, any> = {
        ...entry,
        status,
        approvedBy: currentUserName || "Gestor",
        approvedAt: nowIso,
      };
      Object.keys(payload).forEach((k) => {
        if (payload[k] === undefined) delete payload[k];
      });
      await setDoc(doc(db, "commission_entries", entry.id), payload, {
        merge: true,
      });
      toast.success(
        status === "approved"
          ? "Comissão aprovada."
          : status === "paid"
            ? "Comissão marcada como paga."
            : "Comissão cancelada.",
      );
    } catch (err: any) {
      toast.error(err?.message || "Erro ao atualizar estado da comissão.");
    }
  };

  const scorecardColumns = useMemo(() => {
    const cols = [
      {
        header: "Técnico",
        sortKey: "technicianName",
        accessor: (row: TechnicianProductivityStats) => (
          <div>
            <p className="font-bold text-slate-900 dark:text-white">
              {row.technicianName}
            </p>
            <p className="text-[10px] text-slate-400 uppercase tracking-wider">
              {row.employee?.specialty || row.employee?.function || "Técnico"} •{" "}
              {row.activeToolsCount} ferram.
            </p>
          </div>
        ),
      },
      {
        header: "OS (Atrib. / Concl. / Atraso)",
        sortKey: "completedCount",
        className: "tabular-nums",
        accessor: (row: TechnicianProductivityStats) => (
          <div className="flex items-center gap-1.5 tabular-nums">
            <span className="font-bold">{row.assignedCount}</span>
            <span className="text-slate-400">/</span>
            <span className="font-black text-emerald-600 dark:text-emerald-400">
              {row.completedCount}
            </span>
            <span className="text-slate-400">/</span>
            <span
              className={`font-bold ${row.overdueCount > 0 ? "text-red-500" : "text-slate-400"}`}
            >
              {row.overdueCount}
            </span>
          </div>
        ),
      },
      {
        header: "1ª Resolução / Retornos",
        sortKey: "firstTimeFixRatePct",
        className: "tabular-nums",
        accessor: (row: TechnicianProductivityStats) => (
          <div className="tabular-nums">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {row.firstTimeFixRatePct.toFixed(1)}%
            </span>
            <span className="block text-[10px] text-slate-400">
              Garantia: {row.warrantyReturnsCount} ({row.recurrenceRatePct.toFixed(1)}%)
            </span>
          </div>
        ),
      },
      {
        header: "Tempo Médio (Diag. / Rep.)",
        className: "tabular-nums",
        accessor: (row: TechnicianProductivityStats) => (
          <div className="text-xs tabular-nums">
            <div>Diag: {fmtMinutes(row.avgDiagnosisMinutes)}</div>
            <div className="text-slate-400">Rep: {fmtMinutes(row.avgRepairMinutes)}</div>
          </div>
        ),
      },
      {
        header: "Pontualidade & Qualidade",
        sortKey: "qualityScore",
        className: "tabular-nums",
        accessor: (row: TechnicianProductivityStats) => (
          <div className="space-y-1 tabular-nums">
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  row.qualityScore >= 80
                    ? "success"
                    : row.qualityScore >= 55
                      ? "warning"
                      : "neutral"
                }
              >
                {row.qualityScore.toFixed(0)} pts
              </Badge>
              <span className="text-[11px] text-slate-500">
                {row.punctualityRatePct !== null
                  ? `${row.punctualityRatePct.toFixed(0)}% prazo`
                  : "Prazo N/D"}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Cliente:{" "}
              {row.avgClientRating !== null ? `${row.avgClientRating}/5` : "—"} •
              Normas:{" "}
              {row.procedureComplianceAvg !== null
                ? `${row.procedureComplianceAvg}/5`
                : "—"}
            </p>
          </div>
        ),
      },
    ];

    if (!isTecnico) {
      cols.push({
        header: "Receita & Lucro Gerado",
        sortKey: "operatingProfitGenerated",
        className: "tabular-nums text-right",
        accessor: (row: TechnicianProductivityStats) => (
          <div className="text-right tabular-nums">
            <div className="text-xs text-slate-500">
              Rec: {fmtKz(row.revenueGenerated)}
            </div>
            <div
              className={`font-black ${
                row.operatingProfitGenerated >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-500"
              }`}
            >
              {fmtKz(row.operatingProfitGenerated)} ({row.marginPercent.toFixed(1)}%)
            </div>
          </div>
        ),
      });
    }

    return cols;
  }, [isTecnico]);

  return (
    <div className="space-y-6">
      {/* Filter & Navigation Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-800/80 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "scorecard", label: "Scorecard & Ranking", icon: Activity },
            { id: "commissions", label: "Mapa de Comissões", icon: Coins },
            ...(canManageCommissions
              ? [{ id: "rules", label: "Regras de Comissão", icon: ShieldCheck }]
              : []),
          ].map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id as any)}
              className={`px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                activeSection === sec.id
                  ? "bg-brand-primary text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              <sec.icon size={14} />
              {sec.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            <option value="all">Todos os Períodos</option>
            {availablePeriods.map((p) => (
              <option key={p} value={p}>
                Mês: {p}
              </option>
            ))}
          </select>

          {!isTecnico && (
            <select
              value={techFilter}
              onChange={(e) => setTechFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <option value="all">Todos os Técnicos</option>
              {rawStats.map((s) => (
                <option key={s.technicianId} value={s.technicianId}>
                  {s.technicianName}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title={isTecnico ? "Minhas OS Concluídas" : "OS Concluídas / Total"}
          value={`${kpis.totalCompleted} / ${kpis.totalAssigned}`}
          subtitle={`${kpis.totalOverdue} em atraso`}
          icon={<Wrench size={20} />}
          className="tabular-nums"
        />
        <KpiCard
          title="Taxa 1ª Resolução (FTF)"
          value={`${kpis.avgFTF.toFixed(1)}%`}
          subtitle="Concluídas sem retorno de garantia"
          icon={<CheckCircle2 size={20} />}
          className="tabular-nums"
        />
        {!isTecnico ? (
          <KpiCard
            title="Lucro Operacional Equipa"
            value={fmtKz(kpis.totalProfit)}
            subtitle="Sem dupla contagem por equipa"
            icon={<TrendingUp size={20} />}
            className="tabular-nums"
          />
        ) : (
          <KpiCard
            title="Pontuação de Qualidade"
            value={`${(visibleStats[0]?.qualityScore || 0).toFixed(0)} pts`}
            subtitle="Média operacional verificada"
            icon={<Star size={20} />}
            className="tabular-nums"
          />
        )}
        <KpiCard
          title="Comissões Apuradas"
          value={fmtKz(kpis.totalCommissions)}
          subtitle={`${visibleCommissionEntries.length} lançamento(s)`}
          icon={<Coins size={20} />}
          className="tabular-nums"
        />
      </div>

      {activeSection === "scorecard" && (
        <div className="space-y-6">
          {chartData.length > 0 && (
            <ChartCard
              id="technician-productivity-chart"
              title="Desempenho Comparativo por Técnico"
              subtitle="OS concluídas, taxa FTF (%) e índice composto de qualidade"
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e2e8f0"
                    />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="concluidas"
                      name="OS Concluídas"
                      fill={AMATEC_CHART_COLORS[0]}
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="ftf"
                      name="FTF (%)"
                      fill={AMATEC_CHART_COLORS[2]}
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="qualidade"
                      name="Qualidade (pts)"
                      fill={AMATEC_CHART_COLORS[1]}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          )}

          <Card
            title="Scorecard Operacional de Técnicos"
            subtitle="Participação normalizada de equipa para impedir dupla contagem de receita e lucro"
          >
            <DenseTable data={visibleStats} columns={scorecardColumns} />
          </Card>
        </div>
      )}

      {activeSection === "commissions" && (
        <Card
          title="Comissões Calculadas e Aprovações"
          subtitle="Baseado em OS concluídas, participação normalizada e regras ativas (nunca negativo em OS deficitárias)"
        >
          {canManageCommissions && (
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-100 dark:border-slate-700/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pré-visualização automática combinada com lançamentos gravados em{" "}
                <span className="font-bold">commission_entries</span>.
              </p>
              <button
                type="button"
                onClick={handleSyncCommissions}
                disabled={syncingCommissions}
                className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:brightness-110 disabled:opacity-50 flex items-center gap-2"
              >
                <Award size={14} />
                {syncingCommissions
                  ? "A sincronizar..."
                  : "Gravar / Sincronizar Comissões"}
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="erp-table-dense min-w-full">
              <thead>
                <tr>
                  <th>OS</th>
                  <th>Técnico</th>
                  <th>Regra</th>
                  <th className="text-right">Partic.</th>
                  {!isTecnico && <th className="text-right">Base Prorrateada</th>}
                  <th className="text-right">Comissão</th>
                  <th>Estado</th>
                  {canManageCommissions && <th className="text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/60 dark:divide-slate-800/60 tabular-nums">
                {visibleCommissionEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="text-center py-8 text-slate-400 font-bold uppercase text-xs"
                    >
                      Nenhuma comissão apurada para os critérios selecionados.
                    </td>
                  </tr>
                ) : (
                  visibleCommissionEntries.map((entry) => {
                    const isPersisted = savedEntriesMap.has(entry.id);
                    return (
                      <tr key={entry.id}>
                        <td className="font-bold">{entry.osNumber || entry.serviceOrderId}</td>
                        <td>{entry.technicianName}</td>
                        <td>
                          <span className="text-xs font-medium">{entry.ruleName}</span>
                          {!isPersisted && (
                            <span className="ml-1.5 text-[10px] text-amber-500 font-bold">
                              (pré-cálculo)
                            </span>
                          )}
                        </td>
                        <td className="text-right tabular-nums">
                          {entry.participationPercentage.toFixed(0)}%
                        </td>
                        {!isTecnico && (
                          <td className="text-right tabular-nums">
                            {fmtKz(entry.baseAmount)}
                          </td>
                        )}
                        <td className="text-right font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {fmtKz(entry.commissionAmount)}
                        </td>
                        <td>
                          <Badge
                            variant={
                              entry.status === "paid"
                                ? "success"
                                : entry.status === "approved"
                                  ? "info"
                                  : entry.status === "cancelled"
                                    ? "error"
                                    : "warning"
                            }
                          >
                            {entry.status === "paid"
                              ? "Pago"
                              : entry.status === "approved"
                                ? "Aprovado"
                                : entry.status === "cancelled"
                                  ? "Cancelado"
                                  : "Pendente"}
                          </Badge>
                        </td>
                        {canManageCommissions && (
                          <td className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {entry.status === "pending" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateCommissionStatus(entry, "approved")
                                  }
                                  className="px-2 py-1 rounded-lg bg-brand-primary/10 text-brand-primary text-[10px] font-black uppercase hover:bg-brand-primary/20"
                                >
                                  Aprovar
                                </button>
                              )}
                              {entry.status !== "paid" && entry.status !== "cancelled" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateCommissionStatus(entry, "paid")
                                  }
                                  className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 text-[10px] font-black uppercase hover:bg-emerald-500/20"
                                >
                                  Pagar
                                </button>
                              )}
                              {entry.status !== "cancelled" && entry.status !== "paid" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateCommissionStatus(entry, "cancelled")
                                  }
                                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                                  title="Cancelar"
                                >
                                  <XCircle size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeSection === "rules" && canManageCommissions && (
        <div className="space-y-4">
          <Card
            title="Regras Configuráveis de Comissão"
            subtitle="Configure percentagens ou valores fixos por serviço, participação, produtividade ou qualidade"
          >
            <div className="flex justify-end mb-4">
              <button
                type="button"
                onClick={() => setShowRuleForm((prev) => !prev)}
                className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
              >
                <Plus size={14} />
                {showRuleForm ? "Fechar Formulário" : "Nova Regra"}
              </button>
            </div>

            {showRuleForm && (
              <form
                onSubmit={handleCreateRule}
                className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 mb-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700"
              >
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Nome da Regra *
                  </label>
                  <input
                    type="text"
                    required
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="Ex: 10% sobre Lucro Operacional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Tipo de Regra
                  </label>
                  <select
                    value={ruleType}
                    onChange={(e) => setRuleType(e.target.value as CommissionRuleType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {Object.entries(RULE_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Base de Cálculo
                  </label>
                  <select
                    value={ruleBase}
                    onChange={(e) =>
                      setRuleBase(e.target.value as CommissionCalculationBase)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {Object.entries(BASE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Percentagem (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={rulePercentage}
                    onChange={(e) => setRulePercentage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Valor Fixo (Kz)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={ruleFixedAmount}
                    onChange={(e) => setRuleFixedAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Categoria de Serviço
                  </label>
                  <select
                    value={ruleCategory}
                    onChange={(e) => setRuleCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="all">Todas</option>
                    <option value="diagnostico">Diagnóstico</option>
                    <option value="reparacao">Reparação</option>
                    <option value="manutencao">Manutenção</option>
                    <option value="instalacao">Instalação</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Meta Mínima OS Concluídas
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={ruleMonthlyTarget}
                    onChange={(e) => setRuleMonthlyTarget(e.target.value)}
                    placeholder="Opcional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    FTF Mínimo (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={ruleMinFTF}
                    onChange={(e) => setRuleMinFTF(e.target.value)}
                    placeholder="Ex: 85"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Avaliação Mínima (1-5)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    step="0.5"
                    value={ruleMinRating}
                    onChange={(e) => setRuleMinRating(e.target.value)}
                    placeholder="Ex: 4"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                  />
                </div>
                <div className="md:col-span-3 flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={savingRule}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-wider disabled:opacity-50"
                  >
                    {savingRule ? "A guardar..." : "Guardar Regra"}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {commissionRules.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8 font-bold uppercase">
                  Nenhuma regra configurada. Crie a primeira regra para ativar o cálculo automático.
                </p>
              ) : (
                commissionRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {rule.name}
                        </span>
                        <Badge variant={rule.active ? "success" : "neutral"}>
                          {rule.active ? "Ativa" : "Inativa"}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {RULE_TYPE_LABELS[rule.type]} • Base:{" "}
                        {BASE_LABELS[rule.calculationBase]} •{" "}
                        {rule.percentage ? `${rule.percentage}%` : ""}{" "}
                        {rule.fixedAmount ? `+ ${fmtKz(rule.fixedAmount)}` : ""}
                        {rule.monthlyOrderTarget
                          ? ` • Meta: ${rule.monthlyOrderTarget} OS`
                          : ""}
                        {rule.minFirstTimeFixRate
                          ? ` • FTF >= ${rule.minFirstTimeFixRate}%`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleRule(rule)}
                        className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-bold"
                      >
                        {rule.active ? "Desativar" : "Ativar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(rule.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                        title="Remover regra"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
