import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRightLeft,
  ArrowUpRight,
  BarChart3,
  Building2,
  CreditCard,
  Landmark,
  Percent,
  PiggyBank,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import type { CompanyInfo, FinancialGoal, Invoice, Transaction } from "../../types";
import { db } from "../../firebase";
import { cleanForFirestore } from "../../firebaseUtils";
import {
  DEFAULT_ACCOUNTS,
  calculateAccountBalances,
  isValidTransaction,
} from "../../lib/financialAccounts";
import {
  buildExpenseCategoryBreakdown,
  buildMonthlyFinanceSeries,
  computeExecutiveSummaryKPIs,
  computeGoalsOverview,
  computePaymentChannelSummaries,
} from "../../lib/financeAnalytics";
import { StatCard } from "./StatCard";

export type ExecutiveHubSubView =
  | "resumo"
  | "metas"
  | "contas"
  | "relatorios"
  | "configuracoes";

interface FinanceExecutiveHubProps {
  transactions: Transaction[];
  invoices: Invoice[];
  stats?: any;
  bankBalance: number;
  cutoffSettings?: { cutOffDate: string; balances: Record<string, number> };
  companyInfo: CompanyInfo;
  currentUser?: any;
  initialView?: ExecutiveHubSubView;
  onAddIncome?: () => void;
  onAddExpense?: () => void;
  onAddInvoice?: () => void;
  onOpenOperationalAccounts?: () => void;
  onOpenSettings?: () => void;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

const GOALS_LOCAL_KEY = "amatec_financial_goals_v1";

const COST_CENTER_OPTIONS = [
  "Assistência Técnica",
  "Oficina",
  "Stock & Peças",
  "Reserva Fiscal AGT",
  "Administrativo",
  "Expansão & Filiais",
  "Comercial",
];

function fmtKz(val: number | undefined | null): string {
  const num = Number(val) || 0;
  return `${num.toLocaleString("pt-AO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })} Kz`;
}

export const FinanceExecutiveHub: React.FC<FinanceExecutiveHubProps> = ({
  transactions,
  invoices,
  stats,
  bankBalance,
  cutoffSettings,
  companyInfo,
  currentUser,
  initialView = "resumo",
  onAddIncome,
  onAddExpense,
  onAddInvoice,
  onOpenOperationalAccounts,
  onOpenSettings,
  showToast,
}) => {
  const [subView, setSubView] = useState<ExecutiveHubSubView>(initialView);
  const [quickQuery, setQuickQuery] = useState("");
  const [chartMonths, setChartMonths] = useState<6 | 12>(6);
  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>("all");
  const [goals, setGoals] = useState<FinancialGoal[]>(() => {
    if (Array.isArray(companyInfo?.financialGoals) && companyInfo.financialGoals.length > 0) {
      return companyInfo.financialGoals;
    }
    try {
      const cached = localStorage.getItem(GOALS_LOCAL_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore local storage error
    }
    return [];
  });

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [aporteGoal, setAporteGoal] = useState<FinancialGoal | null>(null);
  const [aporteAmount, setAporteAmount] = useState("");
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalForm, setGoalForm] = useState({
    title: "",
    costCenter: COST_CENTER_OPTIONS[0],
    currentAmount: "0",
    targetAmount: "",
    deadline: "",
    description: "",
  });

  useEffect(() => {
    setSubView(initialView);
  }, [initialView]);

  useEffect(() => {
    if (Array.isArray(companyInfo?.financialGoals)) {
      setGoals(companyInfo.financialGoals);
      try {
        localStorage.setItem(GOALS_LOCAL_KEY, JSON.stringify(companyInfo.financialGoals));
      } catch {
        // ignore
      }
    }
  }, [companyInfo?.financialGoals]);

  const userName =
    currentUser?.name ||
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "Gestor";

  const accountBalances = useMemo(
    () => calculateAccountBalances(DEFAULT_ACCOUNTS, transactions || [], cutoffSettings),
    [transactions, cutoffSettings],
  );

  const enterpriseBalance = accountBalances["conta_empresarial"]?.balance ?? 0;
  const operationalBalance = accountBalances["conta_gestao_operacional"]?.balance ?? 0;
  const consolidatedCash =
    enterpriseBalance + operationalBalance !== 0
      ? enterpriseBalance + operationalBalance
      : Number(bankBalance) || 0;

  const kpis = useMemo(
    () => computeExecutiveSummaryKPIs(transactions || [], invoices || [], stats),
    [transactions, invoices, stats],
  );

  const monthlySeries = useMemo(
    () => buildMonthlyFinanceSeries(transactions || [], invoices || [], chartMonths),
    [transactions, invoices, chartMonths],
  );

  const categoryBreakdown = useMemo(
    () => buildExpenseCategoryBreakdown(transactions || [], 5),
    [transactions],
  );

  const paymentChannels = useMemo(
    () => computePaymentChannelSummaries(transactions || []),
    [transactions],
  );

  const goalsOverview = useMemo(() => computeGoalsOverview(goals), [goals]);

  const recentMovements = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    return [...(transactions || [])]
      .filter((t) => isValidTransaction(t))
      .filter((t) => {
        if (selectedAccountFilter !== "all") {
          const acc = t.accountId || "conta_gestao_operacional";
          if (acc !== selectedAccountFilter) return false;
        }
        if (!q) return true;
        return (
          String(t.description || "").toLowerCase().includes(q) ||
          String(t.category || "").toLowerCase().includes(q) ||
          String(t.paymentMethod || "").toLowerCase().includes(q) ||
          String(t.costCenter || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
      .slice(0, 12);
  }, [transactions, quickQuery, selectedAccountFilter]);

  const persistGoals = async (nextGoals: FinancialGoal[], successMessage: string) => {
    setSavingGoal(true);
    setGoals(nextGoals);
    try {
      localStorage.setItem(GOALS_LOCAL_KEY, JSON.stringify(nextGoals));
    } catch {
      // ignore local storage error
    }

    try {
      await setDoc(
        doc(db, "companies", "amatec"),
        {
          companyId: "amatec",
          financialGoals: cleanForFirestore(nextGoals),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      showToast?.(successMessage, "success");
    } catch (err) {
      console.warn("[FinanceExecutiveHub] Falha ao sincronizar metas no Firestore, mantido localmente:", err);
      showToast?.(`${successMessage} (guardado localmente)`, "info");
    } finally {
      setSavingGoal(false);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetVal = Number(goalForm.targetAmount);
    const currentVal = Math.max(0, Number(goalForm.currentAmount) || 0);
    if (!goalForm.title.trim() || !targetVal || targetVal <= 0) {
      showToast?.("Indique um título e um valor alvo superior a zero.", "warning");
      return;
    }

    const now = new Date().toISOString();
    const newGoal: FinancialGoal = {
      id: `goal_${Date.now()}`,
      title: goalForm.title.trim(),
      costCenter: goalForm.costCenter,
      currentAmount: currentVal,
      targetAmount: targetVal,
      deadline: goalForm.deadline || undefined,
      description: goalForm.description.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };

    const nextGoals = [newGoal, ...goals];
    await persistGoals(nextGoals, "Meta orçamentária criada com sucesso!");
    setGoalModalOpen(false);
    setGoalForm({
      title: "",
      costCenter: COST_CENTER_OPTIONS[0],
      currentAmount: "0",
      targetAmount: "",
      deadline: "",
      description: "",
    });
  };

  const handleConfirmAporte = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aporteGoal) return;
    const val = Number(aporteAmount);
    if (!val || val <= 0) {
      showToast?.("Introduza um valor de aporte válido.", "warning");
      return;
    }

    const now = new Date().toISOString();
    const nextGoals = goals.map((g) =>
      g.id === aporteGoal.id
        ? { ...g, currentAmount: (Number(g.currentAmount) || 0) + val, updatedAt: now }
        : g,
    );

    await persistGoals(nextGoals, `Aporte de ${fmtKz(val)} registado em "${aporteGoal.title}".`);
    setAporteGoal(null);
    setAporteAmount("");
  };

  const handleSeedStarterGoals = async () => {
    const now = new Date().toISOString();
    const starter: FinancialGoal[] = [
      {
        id: `goal_fiscal_${Date.now()}`,
        title: "Reserva Fiscal & Obrigações AGT",
        costCenter: "Reserva Fiscal AGT",
        currentAmount: 0,
        targetAmount: 1500000,
        description: "Fundo preventivo para cumprimento fiscal e retenções.",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `goal_stock_${Date.now() + 1}`,
        title: "Fundo de Reposição de Peças",
        costCenter: "Stock & Peças",
        currentAmount: 0,
        targetAmount: 2500000,
        description: "Capital de giro reservado para peças críticas de reparação.",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `goal_oficina_${Date.now() + 2}`,
        title: "Modernização de Bancadas & Ferramentas",
        costCenter: "Oficina",
        currentAmount: 0,
        targetAmount: 1000000,
        description: "Investimento contínuo em instrumentação técnica.",
        createdAt: now,
        updatedAt: now,
      },
    ];
    await persistGoals(starter, "Modelos de metas orçamentárias criados! Pode ajustar valores ou fazer aportes.");
  };

  const handleDeleteGoal = async (goal: FinancialGoal) => {
    const nextGoals = goals.filter((g) => g.id !== goal.id);
    await persistGoals(nextGoals, `Meta "${goal.title}" removida.`);
  };

  const navTabs: Array<{ id: ExecutiveHubSubView; label: string; icon: React.ReactNode }> = [
    { id: "resumo", label: "Resumo Financeiro", icon: <Wallet size={15} /> },
    { id: "metas", label: "Metas & Reservas", icon: <Target size={15} /> },
    { id: "contas", label: "Contas & Bancos", icon: <CreditCard size={15} /> },
    { id: "relatorios", label: "Relatórios Executivos", icon: <BarChart3 size={15} /> },
    { id: "configuracoes", label: "Governança & Regras", icon: <SlidersHorizontal size={15} /> },
  ];

  const totalCategoryExpenses = categoryBreakdown.reduce((s, c) => s + c.value, 0);

  return (
    <section className="space-y-6 max-w-[1600px] mx-auto">
      {/* Internal 5-View Sub-navigation Bar (Dashboard V2 adapted to Ama Tec 365) */}
      <div className="glass-panel rounded-2xl p-2 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {navTabs.map((item) => {
            const active = subView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubView(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? "bg-brand-primary text-white dark:bg-brand-accent shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 px-1">
          <div className="relative flex-1 lg:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Pesquisar lançamentos..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl text-xs font-medium bg-white/80 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/12 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-accent"
            />
            {quickQuery && (
              <button
                type="button"
                onClick={() => setQuickQuery("")}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 1. RESUMO FINANCEIRO */}
      {subView === "resumo" && (
        <div className="space-y-6">
          {/* Greeting + Consolidated Cash Hero */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-7 glass-card rounded-2xl p-6 flex flex-col justify-between gap-6 relative overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-accent/12 text-brand-600 dark:text-sky-300 text-[11px] font-bold">
                    <ShieldCheck size={13} />
                    {companyInfo?.name || "Ama Tec"} · Isenção 0% IVA
                  </span>
                  <h3 className="mt-3 text-xl sm:text-2xl font-display font-black text-slate-900 dark:text-white tracking-tight">
                    Olá, {userName}
                  </h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    Saldo consolidado de tesouraria e movimentos operacionais em tempo real
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {onAddIncome && (
                    <button
                      type="button"
                      onClick={onAddIncome}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus size={14} /> Receita
                    </button>
                  )}
                  {onAddExpense && (
                    <button
                      type="button"
                      onClick={onAddExpense}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/15 border border-slate-200 dark:border-white/15 text-slate-800 dark:text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <TrendingDown size={14} /> Despesa
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200/70 dark:border-white/10">
                <div className="sm:col-span-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Saldo Consolidado
                  </p>
                  <p className="mt-1 text-2xl sm:text-3xl font-display font-black text-slate-900 dark:text-white tabular-nums">
                    {fmtKz(consolidatedCash)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Conta Empresarial
                  </p>
                  <p className="mt-1 text-base sm:text-lg font-bold text-brand-600 dark:text-sky-300 tabular-nums">
                    {fmtKz(enterpriseBalance)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Caixa Operacional
                  </p>
                  <p className="mt-1 text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {fmtKz(operationalBalance)}
                  </p>
                </div>
              </div>
            </div>

            {/* Summary Cards: Entradas, Saídas, Transferências */}
            <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-3">
              <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 flex items-center justify-center shrink-0">
                    <ArrowUpRight size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Entradas (Mês)
                    </p>
                    <p className="text-lg font-display font-black text-slate-900 dark:text-white tabular-nums truncate">
                      {fmtKz(kpis.monthlyIncome)}
                    </p>
                  </div>
                </div>
                {kpis.incomeDeltaPct !== null && (
                  <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {kpis.incomeDeltaPct > 0 ? "+" : ""}
                    {kpis.incomeDeltaPct}%
                  </span>
                )}
              </div>

              <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-red-500/12 text-red-600 dark:text-red-300 border border-red-500/20 flex items-center justify-center shrink-0">
                    <ArrowDownRight size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Saídas (Mês)
                    </p>
                    <p className="text-lg font-display font-black text-slate-900 dark:text-white tabular-nums truncate">
                      {fmtKz(kpis.monthlyExpenses)}
                    </p>
                  </div>
                </div>
                {kpis.expenseDeltaPct !== null && (
                  <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
                    {kpis.expenseDeltaPct > 0 ? "+" : ""}
                    {kpis.expenseDeltaPct}%
                  </span>
                )}
              </div>

              <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-brand-accent/12 text-brand-600 dark:text-sky-300 border border-brand-accent/20 flex items-center justify-center shrink-0">
                    <ArrowRightLeft size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Transferências & Fluxo
                    </p>
                    <p className="text-lg font-display font-black text-slate-900 dark:text-white tabular-nums truncate">
                      {kpis.transfersCount} <span className="text-xs font-semibold text-slate-500">({fmtKz(kpis.transfersTotal)})</span>
                    </p>
                  </div>
                </div>
                {onAddInvoice && (
                  <button
                    type="button"
                    onClick={onAddInvoice}
                    className="px-2.5 py-1.5 rounded-lg bg-brand-primary text-white text-[11px] font-bold whitespace-nowrap hover:bg-brand-accent transition-colors cursor-pointer"
                  >
                    + Fatura
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Recent Movements Table */}
          <div className="glass-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Lançamentos Recentes
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Últimos movimentos válidos ordenados cronologicamente
                </p>
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                {recentMovements.length} registos exibidos
              </span>
            </div>

            {recentMovements.length === 0 ? (
              <div className="py-10 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                Nenhum lançamento encontrado para os critérios atuais.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4">Data</th>
                      <th className="py-2.5 pr-4">Descrição</th>
                      <th className="py-2.5 pr-4">Categoria / Centro</th>
                      <th className="py-2.5 pr-4">Meio</th>
                      <th className="py-2.5 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-white/8 text-xs">
                    {recentMovements.map((tx) => {
                      const isIncome = String(tx.type || "").toLowerCase() === "income";
                      const isTransfer = String(tx.type || "").toLowerCase() === "transfer" || (tx as any).isInternalTransfer;
                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-3 pr-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {tx.date || "—"}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-slate-800 dark:text-slate-100 max-w-[280px] truncate">
                            {tx.description || "Movimento sem descrição"}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {tx.category || tx.costCenter || "Geral"}
                          </td>
                          <td className="py-3 pr-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {tx.paymentMethod || (tx.accountId === "conta_empresarial" ? "Conta Empresarial" : "Caixa")}
                          </td>
                          <td
                            className={`py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                              isTransfer
                                ? "text-brand-600 dark:text-sky-300"
                                : isIncome
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-red-600 dark:text-red-400"
                            }`}
                          >
                            {isTransfer ? "" : isIncome ? "+" : "-"}
                            {fmtKz(tx.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. METAS & RESERVAS ORÇAMENTÁRIAS */}
      {subView === "metas" && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Acumulado / Reservado
              </p>
              <div className="flex flex-wrap items-baseline gap-3">
                <h3 className="text-2xl sm:text-3xl font-display font-black text-slate-900 dark:text-white tabular-nums">
                  {fmtKz(goalsOverview.totalCurrent)}
                </h3>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                  de {fmtKz(goalsOverview.totalTarget)} ({goalsOverview.overallPercentage}%)
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {goalsOverview.activeCount} metas ativas · {goalsOverview.completedCount} concluídas
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {goals.length === 0 && (
                <button
                  type="button"
                  onClick={handleSeedStarterGoals}
                  disabled={savingGoal}
                  className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/15 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles size={14} className="text-brand-accent" />
                  Carregar Modelos Ama Tec
                </button>
              )}
              <button
                type="button"
                onClick={() => setGoalModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-xs font-bold flex items-center gap-2 transition-colors shadow-sm cursor-pointer"
              >
                <Plus size={15} />
                Nova Meta
              </button>
            </div>
          </div>

          {goals.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-brand-accent/12 text-brand-600 dark:text-sky-300 mx-auto flex items-center justify-center">
                <PiggyBank size={24} />
              </div>
              <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Sem metas orçamentárias definidas
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Crie reservas orçamentárias por centro de custo (Stock, Oficina, Reserva Fiscal AGT) para acompanhar aportes e objetivos financeiros da empresa.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0
                    ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                    : 0;
                const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
                const done = goal.targetAmount > 0 && goal.currentAmount >= goal.targetAmount;

                return (
                  <div
                    key={goal.id}
                    className="glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-brand-accent/35 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-sky-300 bg-brand-accent/10 px-2 py-0.5 rounded-md">
                          {goal.costCenter}
                        </span>
                        <h4 className="mt-2 text-sm font-black text-slate-900 dark:text-white truncate">
                          {goal.title}
                        </h4>
                        {goal.description && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {goal.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-xs font-black tabular-nums px-2 py-1 rounded-lg ${
                            done
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-slate-900/5 dark:bg-white/10 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {pct}%
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteGoal(goal)}
                          disabled={savingGoal}
                          title={`Remover meta ${goal.title}`}
                          aria-label={`Remover meta ${goal.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2 tabular-nums">
                        <span className="text-lg font-display font-black text-slate-900 dark:text-white">
                          {fmtKz(goal.currentAmount)}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Meta: {fmtKz(goal.targetAmount)}
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            done ? "bg-emerald-500" : "bg-brand-accent"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between pt-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{done ? "Meta atingida" : `Falta ${fmtKz(remaining)}`}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setAporteGoal(goal);
                            setAporteAmount("");
                          }}
                          className="px-2.5 py-1 rounded-lg bg-brand-accent/12 hover:bg-brand-accent/20 text-brand-700 dark:text-sky-300 font-bold transition-colors cursor-pointer"
                        >
                          + Novo Aporte
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. CONTAS & MEIOS DE PAGAMENTO */}
      {subView === "contas" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DEFAULT_ACCOUNTS.map((acc) => {
              const bal = accountBalances[acc.id] || {
                balance: 0,
                totalIncome: 0,
                totalExpense: 0,
                totalTransfersIn: 0,
                totalTransfersOut: 0,
              };
              const isSelected = selectedAccountFilter === acc.id;
              return (
                <div
                  key={acc.id}
                  onClick={() =>
                    setSelectedAccountFilter((prev) => (prev === acc.id ? "all" : acc.id))
                  }
                  className={`glass-card rounded-2xl p-6 cursor-pointer transition-all ${
                    isSelected
                      ? "ring-2 ring-brand-accent border-brand-accent/50"
                      : "hover:border-brand-accent/35"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
                          acc.id === "conta_empresarial"
                            ? "bg-brand-accent/12 border-brand-accent/25 text-brand-600 dark:text-sky-300"
                            : "bg-emerald-500/12 border-emerald-500/25 text-emerald-600 dark:text-emerald-300"
                        }`}
                      >
                        {acc.id === "conta_empresarial" ? (
                          <Landmark size={20} />
                        ) : (
                          <Wallet size={20} />
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                          {acc.name}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {acc.id === "conta_empresarial"
                            ? `${companyInfo?.bankName || "Banco"} · ${companyInfo?.iban || "IBAN configurado"}`
                            : "Tesouraria Interna · Numerário"}
                        </p>
                      </div>
                    </div>

                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                      {acc.currency}
                    </span>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Saldo Atual
                      </p>
                      <p className="text-2xl font-display font-black text-slate-900 dark:text-white tabular-nums">
                        {fmtKz(bal.balance)}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs tabular-nums">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-bold uppercase">
                          Entradas
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          +{fmtKz(bal.totalIncome)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-bold uppercase">
                          Saídas
                        </span>
                        <span className="font-bold text-red-600 dark:text-red-400">
                          -{fmtKz(bal.totalExpense)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Payment Channels & Limits */}
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Meios de Pagamento & Limites Operacionais
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Limite de aprovação automática de despesas:{" "}
                  <strong className="tabular-nums text-slate-800 dark:text-slate-200">
                    {fmtKz(companyInfo?.expenseApprovalThreshold || 0)}
                  </strong>
                </p>
              </div>
              {onOpenOperationalAccounts && (
                <button
                  type="button"
                  onClick={onOpenOperationalAccounts}
                  className="px-3.5 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowRightLeft size={14} />
                  Transferir / Reconciliar Caixa
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {paymentChannels.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-xl p-4 bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {ch.label}
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                      {ch.count} mov.
                    </span>
                  </div>
                  <p className="text-lg font-display font-black text-slate-900 dark:text-white tabular-nums">
                    {fmtKz(ch.net)}
                  </p>
                  <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +{fmtKz(ch.income)}
                    </span>
                    <span className="text-red-600 dark:text-red-400">
                      -{fmtKz(ch.expense)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Account Filtered Recent Movements */}
          <div className="glass-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Movimentação Recente por Conta
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedAccountFilter === "all"
                    ? "Clique num cartão de conta acima para filtrar os movimentos dessa conta."
                    : `A filtrar por: ${
                        DEFAULT_ACCOUNTS.find((a) => a.id === selectedAccountFilter)?.name ||
                        selectedAccountFilter
                      }`}
                </p>
              </div>
              {selectedAccountFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedAccountFilter("all")}
                  className="px-3 py-1.5 rounded-lg bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Mostrar Todas as Contas
                </button>
              )}
            </div>

            {recentMovements.length === 0 ? (
              <div className="py-8 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                Sem movimentos registados para esta conta.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4">Data</th>
                      <th className="py-2.5 pr-4">Descrição</th>
                      <th className="py-2.5 pr-4">Conta</th>
                      <th className="py-2.5 pr-4">Meio</th>
                      <th className="py-2.5 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-white/8 text-xs">
                    {recentMovements.map((tx) => {
                      const txType = String(tx.type || "").toLowerCase();
                      const isIncome = txType === "income" || txType === "receita";
                      const isTransfer =
                        txType === "transfer" ||
                        txType === "transfer_in" ||
                        txType === "transfer_out" ||
                        (tx as any).isInternalTransfer;
                      const accLabel =
                        tx.accountId === "conta_empresarial"
                          ? "Conta Empresarial"
                          : "Caixa Operacional";
                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-3 pr-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {tx.date || "—"}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-slate-800 dark:text-slate-100 max-w-[260px] truncate">
                            {tx.description || "Movimento"}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {accLabel}
                          </td>
                          <td className="py-3 pr-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {tx.paymentMethod || "—"}
                          </td>
                          <td
                            className={`py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                              isTransfer
                                ? "text-brand-600 dark:text-sky-300"
                                : isIncome
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-red-600 dark:text-red-400"
                            }`}
                          >
                            {isTransfer ? "" : isIncome ? "+" : "-"}
                            {fmtKz(tx.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. RELATÓRIOS EXECUTIVOS */}
      {subView === "relatorios" && (
        <div className="space-y-6">
          {/* Row of 4 KPI StatCards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              id="exec-stat-revenue"
              label="Receita Total"
              value={fmtKz(kpis.totalIncome)}
              subtitle={`Mês atual: ${fmtKz(kpis.monthlyIncome)}`}
              icon={<TrendingUp size={18} />}
              delta={kpis.incomeDeltaPct}
              accent="success"
            />
            <StatCard
              id="exec-stat-expenses"
              label="Despesas Totais"
              value={fmtKz(kpis.totalExpenses)}
              subtitle={`Mês atual: ${fmtKz(kpis.monthlyExpenses)}`}
              icon={<TrendingDown size={18} />}
              delta={kpis.expenseDeltaPct}
              isPositiveGood={false}
              accent="danger"
            />
            <StatCard
              id="exec-stat-net"
              label="Saldo Líquido"
              value={fmtKz(kpis.netBalance)}
              subtitle={`Resultado mês: ${fmtKz(kpis.monthlyNet)}`}
              icon={<Wallet size={18} />}
              delta={kpis.marginDeltaPts}
              deltaSuffix=" pp"
              accent="primary"
            />
            <StatCard
              id="exec-stat-margin"
              label="Margem Operacional"
              value={`${kpis.operatingMarginPct.toFixed(1)}%`}
              subtitle={`Meta despesas: ${companyInfo?.targetExpensePercentage || 0}%`}
              icon={<Percent size={18} />}
              delta={kpis.marginDeltaPts}
              deltaSuffix=" pp"
              accent="indigo"
            />
          </div>

          {/* Charts Grid: AreaChart + Donut PieChart */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-7 glass-card rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    Receitas vs. Despesas
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Evolução mensal comparativa (Regime 0% Isenção)
                  </p>
                </div>
                <div className="flex items-center gap-1.5 bg-slate-900/5 dark:bg-white/8 p-1 rounded-xl">
                  {([6, 12] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setChartMonths(m)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        chartMonths === m
                          ? "bg-white dark:bg-slate-700 text-brand-600 dark:text-white shadow-xs"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {m}M
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                  <AreaChart data={monthlySeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="amatecIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="amatecExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickFormatter={(v) => `${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0B0F19",
                        borderColor: "rgba(255,255,255,0.12)",
                        borderRadius: "12px",
                        color: "#f8fafc",
                        fontSize: "12px",
                      }}
                      formatter={(val: any, name: string) => [
                        fmtKz(Number(val)),
                        name === "income" ? "Receitas" : "Despesas",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="income"
                      name="income"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#amatecIncomeGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      name="expense"
                      stroke="#ef4444"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#amatecExpenseGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-5 glass-card rounded-2xl p-5 flex flex-col justify-between">
              <div className="mb-4">
                <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Gastos por Categoria
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Distribuição percentual das despesas por categoria / centro
                </p>
              </div>

              {categoryBreakdown.length === 0 ? (
                <div className="h-[260px] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  Ainda não existem despesas categorizadas no histórico.
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row xl:flex-col 2xl:flex-row items-center gap-4">
                  <div className="h-[210px] w-[210px] shrink-0 relative">
                    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                      <PieChart>
                        <Pie
                          data={categoryBreakdown}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={58}
                          outerRadius={86}
                          paddingAngle={3}
                        >
                          {categoryBreakdown.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: any) => [fmtKz(Number(val)), "Total"]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Total
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white tabular-nums">
                        {fmtKz(totalCategoryExpenses)}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 w-full space-y-2.5">
                    {categoryBreakdown.map((cat) => (
                      <div
                        key={cat.name}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {cat.name}
                          </span>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {cat.percentage}%
                          </span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            {fmtKz(cat.value)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. GOVERNANÇA & CONFIGURAÇÕES FINANCEIRAS */}
      {subView === "configuracoes" && (
        <div className="glass-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-white/10">
            <div>
              <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Parâmetros Fiscais & Governança Financeira
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Resumo das políticas ativas da Ama Tec 365 (editáveis nas Definições do sistema)
              </p>
            </div>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Settings size={15} />
                Abrir Definições Completas
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="p-4 rounded-xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Regime de IVA
              </p>
              <p className="mt-1 text-base font-black text-slate-900 dark:text-white">
                {companyInfo?.taxRegime === "geral"
                  ? "Geral (14%)"
                  : companyInfo?.taxRegime === "simplificado"
                    ? "Simplificado (7%)"
                    : "Exclusão / Isenção (0%)"}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Código: {companyInfo?.defaultExemptionCode || "M02"}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Provisão Fiscal Automática
              </p>
              <p className="mt-1 text-base font-black text-slate-900 dark:text-white">
                {companyInfo?.taxProvisionPercentage || 0}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Reserva sobre receita faturada
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Alvo Ideal de Despesas
              </p>
              <p className="mt-1 text-base font-black text-slate-900 dark:text-white">
                {companyInfo?.targetExpensePercentage || 0}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Teto operacional recomendado
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Aprovação Automática
              </p>
              <p className="mt-1 text-base font-black text-slate-900 dark:text-white">
                {fmtKz(companyInfo?.expenseApprovalThreshold || 0)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Acima exige validação superior
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 rounded-xl bg-brand-accent/8 border border-brand-accent/20 text-xs text-slate-700 dark:text-slate-200">
            <Building2 size={18} className="text-brand-accent shrink-0" />
            <span>
              Banco principal configurado: <strong>{companyInfo?.bankName || "—"}</strong> · IBAN{" "}
              <strong className="font-mono">{companyInfo?.iban || "—"}</strong>
            </span>
          </div>
        </div>
      )}

      {/* Modal: Nova Meta Orçamentária */}
      {goalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="glass-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Nova Meta / Reserva Orçamentária
              </h4>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateGoal} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Título da Meta *
                </label>
                <input
                  type="text"
                  required
                  value={goalForm.title}
                  onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
                  placeholder="Ex: Reserva de Stock Crítico"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-brand-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Centro de Custo
                  </label>
                  <select
                    value={goalForm.costCenter}
                    onChange={(e) => setGoalForm({ ...goalForm, costCenter: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-brand-accent"
                  >
                    {COST_CENTER_OPTIONS.map((cc) => (
                      <option key={cc} value={cc}>
                        {cc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Prazo (Opcional)
                  </label>
                  <input
                    type="date"
                    value={goalForm.deadline}
                    onChange={(e) => setGoalForm({ ...goalForm, deadline: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-brand-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Valor Inicial (Kz)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={goalForm.currentAmount}
                    onChange={(e) => setGoalForm({ ...goalForm, currentAmount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white tabular-nums outline-none focus:border-brand-accent"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Meta Alvo (Kz) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={goalForm.targetAmount}
                    onChange={(e) => setGoalForm({ ...goalForm, targetAmount: e.target.value })}
                    placeholder="1000000"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white tabular-nums outline-none focus:border-brand-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Observações
                </label>
                <textarea
                  rows={2}
                  value={goalForm.description}
                  onChange={(e) => setGoalForm({ ...goalForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white outline-none focus:border-brand-accent"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingGoal}
                  className="px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingGoal ? "A guardar..." : "Criar Meta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Novo Aporte */}
      {aporteGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="glass-card w-full max-w-sm rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Registar Aporte
              </h4>
              <button
                type="button"
                onClick={() => setAporteGoal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Destino: <strong className="text-slate-800 dark:text-white">{aporteGoal.title}</strong>
            </p>
            <form onSubmit={handleConfirmAporte} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Valor do Aporte (Kz)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  autoFocus
                  value={aporteAmount}
                  onChange={(e) => setAporteAmount(e.target.value)}
                  placeholder="Ex: 150000"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold tabular-nums text-slate-900 dark:text-white outline-none focus:border-brand-accent"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAporteGoal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingGoal}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingGoal ? "A registar..." : "Confirmar Aporte"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
