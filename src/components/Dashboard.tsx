import React, { useState, useMemo, useEffect } from "react";
import { calculateAccountBalances, DEFAULT_ACCOUNTS } from "../lib/financialAccounts";
import { safeFmt } from "../lib/utils";
import { DEFAULT_WEEKLY_TARGET, getMonthlyTarget } from "../constants/targets";
import {
  TrendingUp,
  TrendingDown,
  FileText,
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  Filter,
  LayoutDashboard,
  CheckCircle2,
  X,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Database,
  Cloud,
  Activity,
  FileWarning,
  Clock,
  UserCheck,
  Rocket,
  Target,
  Award,
  BrainCircuit,
  BarChart3,
  Briefcase,
  Coins,
  Landmark,
  Layers,
  PackageCheck,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  Legend,
} from "recharts";
import {
  StockItem,
  DashboardWidget,
  Invoice,
  ServiceOrder,
  Employee,
  Transaction,
  StockMovement,
  StockRequisition,
  MaintenanceContract,
  PreventiveMaintenanceTask,
  PurchaseOrder,
  Payroll,
  FinancialAccount,
  CashReconciliationSession,
  ExpenseBudget,
  CommissionEntry,
  Tab,
} from "../types";
import {
  aggregateProfitabilityByOS,
  summarizeProfitability,
} from "../lib/osProfitability";
import {
  calculateContractKPIs,
  evaluatePreventiveAlerts,
} from "../lib/preventiveMaintenance";
import { analyzeStockIntelligence } from "../lib/stockIntelligence";
import {
  computeTreasuryForecastHorizons,
  detectTreasurySmartAlerts,
  evaluateCostCenterBudgets,
} from "../lib/treasuryForecast";
import { computeTechnicianProductivity } from "../lib/technicianProductivity";
import { safeStringDate } from "../lib/utils";
import {
  DenseTable,
  Badge,
  Card,
  Button,
  PageHeader,
  KpiCard,
  GoalProgress,
  ChartCard,
  StatusBadge,
} from "../ui";

const formatYAxisValue = (value: number) => {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1).replace(/\.0$/, "")}M Kz`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k Kz`;
  }
  return `${value} Kz`;
};

const CustomWeeklyTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const current = payload.find((p: any) => p.dataKey === "revenue")?.value || 0;
    const previous = payload.find((p: any) => p.dataKey === "prevRevenue")?.value || 0;
    
    let diffPercent = 0;
    if (previous > 0) {
      diffPercent = ((current - previous) / previous) * 100;
    } else if (current > 0) {
      diffPercent = 100;
    }

    return (
      <div className="glass-panel bg-white/92 dark:bg-[#0f172a]/90 p-4 rounded-2xl space-y-2 text-slate-800 dark:text-slate-100 tabular-nums">
        <p className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider">{label}</p>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-8">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Esta Semana:</span>
            <span className="text-sm font-black text-emerald-500">Kz {safeFmt(current)}</span>
          </div>
          <div className="flex items-center justify-between gap-8">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Semana Anterior:</span>
            <span className="text-sm font-black text-slate-500 dark:text-slate-400">Kz {safeFmt(previous)}</span>
          </div>
          {(previous > 0 || current > 0) && (
            <div className="pt-1.5 border-t border-slate-200/50 dark:border-white/10 flex items-center justify-between gap-8">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Variação:</span>
              <span className={`text-xs font-black px-1.5 py-0.5 rounded-md ${diffPercent >= 0 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'}`}>
                {diffPercent >= 0 ? `+${diffPercent.toFixed(1)}%` : `${diffPercent.toFixed(1)}%`}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }
  return null;
};

const CustomAnnualTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const currentReceitas = payload.find((p: any) => p.dataKey === "receitas")?.value || 0;
    const currentDespesas = payload.find((p: any) => p.dataKey === "despesas")?.value || 0;
    
    const rawData = payload[0]?.payload;
    const previousReceitas = rawData?.prevReceitas || 0;
    const previousDespesas = rawData?.prevDespesas || 0;

    let recDiffPercent = 0;
    if (previousReceitas > 0) {
      recDiffPercent = ((currentReceitas - previousReceitas) / previousReceitas) * 100;
    } else if (currentReceitas > 0) {
      recDiffPercent = 100;
    }

    let desDiffPercent = 0;
    if (previousDespesas > 0) {
      desDiffPercent = ((currentDespesas - previousDespesas) / previousDespesas) * 100;
    } else if (currentDespesas > 0) {
      desDiffPercent = 100;
    }

    return (
      <div className="glass-panel bg-white/92 dark:bg-[#0f172a]/90 p-4 rounded-2xl space-y-3 text-slate-800 dark:text-slate-100 tabular-nums">
        <p className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider">{label}</p>
        
        <div className="space-y-2">
          {/* Receitas row */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-8">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Receitas:</span>
              <span className="text-sm font-black text-emerald-500">Kz {safeFmt(currentReceitas)}</span>
            </div>
            {(previousReceitas > 0 || currentReceitas > 0) && (
              <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-400 mt-0.5">
                <span>Período Anterior:</span>
                <span className={`font-bold ${recDiffPercent >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {recDiffPercent >= 0 ? `+${recDiffPercent.toFixed(1)}%` : `${recDiffPercent.toFixed(1)}%`}
                </span>
              </div>
            )}
          </div>

          {/* Despesas row */}
          <div className="pt-1.5 border-t border-slate-200/50 dark:border-white/10 flex flex-col">
            <div className="flex items-center justify-between gap-8">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Despesas:</span>
              <span className="text-sm font-black text-rose-500">Kz {safeFmt(currentDespesas)}</span>
            </div>
            {(previousDespesas > 0 || currentDespesas > 0) && (
              <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-400 mt-0.5">
                <span>Período Anterior:</span>
                <span className={`font-bold ${desDiffPercent >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                  {desDiffPercent >= 0 ? `+${desDiffPercent.toFixed(1)}%` : `${desDiffPercent.toFixed(1)}%`}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
  return null;
};

interface DashboardProps {
  stats?: any;
  stock?: StockItem[];
  widgets?: DashboardWidget[];
  onUpdateWidgets: (widgets: DashboardWidget[]) => void;
  bankBalance: number;
  cutoffSettings?: { cutOffDate: string, balances: Record<string, number> };
  companyInfo?: any;
  userName?: string;
  equipment?: any[];
  clients?: any[];
  invoices?: Invoice[];
  orders?: ServiceOrder[];
  employees?: Employee[];
  transactions?: Transaction[];
  onAddIncome?: () => void;
  onAddExpense?: () => void;
  onAddInvoice?: () => void;
  onAiInsights?: () => void;
  loading?: boolean;
  stockMovements?: StockMovement[];
  stockRequisitions?: StockRequisition[];
  maintenanceContracts?: MaintenanceContract[];
  preventiveTasks?: PreventiveMaintenanceTask[];
  purchaseOrders?: PurchaseOrder[];
  payrolls?: Payroll[];
  financialAccounts?: FinancialAccount[];
  cashReconciliations?: CashReconciliationSession[];
  expenseBudgets?: ExpenseBudget[];
  commissionEntries?: CommissionEntry[];
  onNavigateTab?: (tab: Tab, subTab?: string) => void;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Title Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-56 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded-xl" />
          <div className="h-3.5 w-72 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded-md" />
        </div>
        <div className="h-10 w-44 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded-xl" />
      </div>

      {/* Motivational Hero Skeleton */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 relative overflow-hidden">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
          <div className="xl:col-span-5 space-y-3">
            <div className="h-5 w-36 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded-full" />
            <div className="space-y-2">
              <div className="h-8 w-4/5 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded-xl" />
              <div className="h-4 w-3/4 skeleton-shimmer bg-slate-300/50 dark:bg-white/5 rounded-md" />
            </div>
          </div>
          <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
            <div className="bg-white/60 dark:bg-white/[0.05] rounded-2xl p-4 border border-slate-200/50 dark:border-white/10 space-y-3">
              <div className="flex justify-between items-center">
                <div className="h-3 w-20 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
                <div className="h-3 w-8 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
              </div>
              <div className="h-2 w-full skeleton-shimmer bg-slate-300/50 dark:bg-white/10 rounded-full" />
              <div className="h-3 w-32 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
            </div>
            <div className="bg-white/60 dark:bg-white/[0.05] rounded-2xl p-4 border border-slate-200/50 dark:border-white/10 space-y-3">
              <div className="flex justify-between items-center">
                <div className="h-3 w-20 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
                <div className="h-3 w-8 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
              </div>
              <div className="h-2 w-full skeleton-shimmer bg-slate-300/50 dark:bg-white/10 rounded-full" />
              <div className="h-3 w-32 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Skeleton (4 cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="glass-card p-4 rounded-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded" />
              <div className="h-2.5 w-40 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded" />
            </div>
            <div className="flex justify-between items-end pt-2">
              <div className="h-7 w-32 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded-lg" />
              <div className="h-5 w-16 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded-lg" />
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions Skeleton (3 buttons) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="glass-card p-5 rounded-2xl flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl skeleton-shimmer bg-slate-200/80 dark:bg-white/10 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-28 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded" />
              <div className="h-3 w-40 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid Skeleton (2 charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="glass-card p-5 rounded-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/10">
              <div className="space-y-1.5">
                <div className="h-4 w-36 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded" />
                <div className="h-2.5 w-52 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded" />
              </div>
              <div className="h-7 w-24 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded-xl" />
            </div>
            <div className="h-[220px] w-full bg-white/40 dark:bg-white/[0.03] rounded-xl flex items-end justify-between p-6 gap-3">
              {[40, 65, 30, 85, 50, 95, 70].map((h, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                  <div
                    className="w-full max-w-[28px] skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded-t-md"
                    style={{ height: `${h}%` }}
                  />
                  <div className="h-2.5 w-6 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Dashboard({
  companyInfo,
  userName,
  equipment = [],
  clients = [],
  stats = {},
  stock = [],
  widgets = ["motivational", "chart", "annual_chart"],
  onUpdateWidgets,
  bankBalance,
  cutoffSettings,
  invoices = [],
  orders = [],
  employees = [],
  transactions = [],
  onAddIncome,
  onAddExpense,
  onAddInvoice,
  onAiInsights,
  loading,
  stockMovements = [],
  stockRequisitions = [],
  maintenanceContracts = [],
  preventiveTasks = [],
  purchaseOrders = [],
  payrolls = [],
  financialAccounts = [],
  cashReconciliations = [],
  expenseBudgets = [],
  commissionEntries = [],
  onNavigateTab,
}: DashboardProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [selectedYearTab, setSelectedYearTab] = useState<"current" | "previous">("current");
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [execPeriod, setExecPeriod] = useState<string>("all");
  const [execTech, setExecTech] = useState<string>("all");
  const [execClient, setExecClient] = useState<string>("all");
  const [execCategory, setExecCategory] = useState<string>("all");
  const [execStatus, setExecStatus] = useState<string>("all");

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return "Bom dia";
    if (hr < 19) return "Boa tarde";
    return "Boa noite";
  }, []);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData =
      (transactions && transactions.length > 0) ||
      (orders && orders.length > 0) ||
      (invoices && invoices.length > 0) ||
      (stock && stock.length > 0) ||
      (equipment && equipment.length > 0) ||
      (clients && clients.length > 0) ||
      (stats && (Number(stats.monthlyRevenue || 0) > 0 || Number(stats.totalRevenue || 0) > 0 || Number(stats.totalOrders || 0) > 0));

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [transactions, orders, invoices, stock, equipment, clients, stats]);

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  // Sanitize data inputs: exclude test data / simulated data from stats and KPIs
  const realTransactions = useMemo(() => transactions.filter(t => !t.isTestData && !t.isSimulated), [transactions]);
  const realOrders = useMemo(() => orders.filter(o => !o.isTestData && !o.isSimulated), [orders]);
  const realInvoices = useMemo(() => invoices.filter(i => !i.isTestData && !i.isSimulated), [invoices]);
  const realClients = useMemo(() => clients.filter(c => !c.isTestData && !c.isSimulated), [clients]);

  const execPeriodOptions = useMemo(() => {
    const periods = new Set<string>();
    realOrders.forEach((o) => {
      const d = safeStringDate(o.createdAt);
      if (d && d.length >= 7) periods.add(d.slice(0, 7));
    });
    realTransactions.forEach((t) => {
      const d = safeStringDate(t.date);
      if (d && d.length >= 7) periods.add(d.slice(0, 7));
    });
    return Array.from(periods).sort((a, b) => b.localeCompare(a));
  }, [realOrders, realTransactions]);

  const execCategories = useMemo(() => {
    const cats = new Set<string>();
    realOrders.forEach((o) => {
      if (o.equipmentType) cats.add(o.equipmentType);
    });
    return Array.from(cats).sort();
  }, [realOrders]);

  const execTechOptions = useMemo(() => {
    const names = new Set<string>();
    realOrders.forEach((o) => {
      if (o.technician) names.add(o.technician);
    });
    return Array.from(names).sort();
  }, [realOrders]);

  const filteredExecOrders = useMemo(() => {
    return realOrders.filter((o) => {
      if (execPeriod !== "all") {
        const d = safeStringDate(o.createdAt);
        if (!d || !d.startsWith(execPeriod)) return false;
      }
      if (execTech !== "all") {
        const matchesMain = o.technician === execTech || o.secondaryTechnician === execTech;
        const matchesTeam = Array.isArray(o.team) && o.team.some((m) => m.name === execTech);
        if (!matchesMain && !matchesTeam) return false;
      }
      if (execClient !== "all" && o.clientId !== execClient) return false;
      if (execCategory !== "all" && o.equipmentType !== execCategory) return false;
      if (execStatus !== "all" && o.status !== execStatus) return false;
      return true;
    });
  }, [realOrders, execPeriod, execTech, execClient, execCategory, execStatus]);

  const executivePillars = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);

    // Pilar 1: Rentabilidade OS
    const osMetrics = aggregateProfitabilityByOS(filteredExecOrders, {
      stock,
      invoices: realInvoices,
      transactions: realTransactions,
      clients: realClients,
    });
    const profSummary = summarizeProfitability(osMetrics);

    // Pilar 2: Manutenção Preventiva & Contratos
    const cleanContracts = maintenanceContracts.filter(
      (c) => !c.isTestData && !c.isSimulated && (execClient === "all" || c.clientId === execClient),
    );
    const cleanTasks = preventiveTasks.filter(
      (t) => !t.isTestData && !t.isSimulated && (execClient === "all" || t.clientId === execClient),
    );
    const contractReport = calculateContractKPIs(
      cleanContracts,
      cleanTasks,
      filteredExecOrders,
      todayIso,
    );
    const preventiveAlerts = evaluatePreventiveAlerts(
      cleanContracts,
      cleanTasks,
      equipment,
      filteredExecOrders,
      todayIso,
    );

    // Pilar 3: Stock Inteligente
    const stockSummary = analyzeStockIntelligence({
      stock,
      movements: stockMovements,
      orders: filteredExecOrders,
      referenceDateStr: todayIso,
    });
    const pendingRequisitions = stockRequisitions.filter(
      (r) => r.status === "pending",
    ).length;

    // Pilar 4: Tesouraria & Previsão 30/90d
    const forecastBuckets = computeTreasuryForecastHorizons({
      currentCashBalance: Number(bankBalance) || 0,
      transactions: realTransactions,
      invoices: realInvoices,
      purchaseOrders,
      payrolls,
      maintenanceContracts: cleanContracts,
      orders: filteredExecOrders,
      referenceDateStr: todayIso,
    });
    const forecast30 = forecastBuckets.find((b) => b.horizonDays === 30);
    const forecast90 = forecastBuckets.find((b) => b.horizonDays === 90);
    const budgetStatuses = evaluateCostCenterBudgets(
      expenseBudgets,
      realTransactions,
      execPeriod === "all" ? todayIso.slice(0, 7) : execPeriod,
    );
    const treasuryAlerts = detectTreasurySmartAlerts({
      forecasts: forecastBuckets,
      budgetStatuses,
      transactions: realTransactions,
      invoices: realInvoices,
      purchaseOrders,
      payrolls,
      accounts: financialAccounts,
      cashReconciliations,
      referenceDateStr: todayIso,
    });

    // Pilar 5: Produtividade Técnica & Comissões
    const techStats = computeTechnicianProductivity({
      orders: filteredExecOrders,
      stock,
      invoices: realInvoices,
      transactions: realTransactions,
      employees,
      period: execPeriod,
    });
    const topTech = techStats[0] || null;
    const totalCompletedByTech = techStats.reduce((s, t) => s + t.completedCount, 0);
    const totalFtfCount = techStats.reduce((s, t) => s + t.firstTimeFixCount, 0);
    const avgFtfPct =
      totalCompletedByTech > 0 ? (totalFtfCount / totalCompletedByTech) * 100 : 0;
    const activeCommissions = commissionEntries
      .filter(
        (c) =>
          !c.isTestData &&
          !c.isSimulated &&
          c.status !== "cancelled" &&
          (execPeriod === "all" || c.period === execPeriod),
      )
      .reduce((s, c) => s + (Number(c.commissionAmount) || 0), 0);

    return {
      profSummary,
      contractSummary: contractReport.summary,
      preventiveAlertCount: preventiveAlerts.length,
      stockSummary,
      pendingRequisitions,
      forecast30,
      forecast90,
      treasuryCriticalCount: treasuryAlerts.filter((a) => a.severity === "critical").length,
      treasuryAlertCount: treasuryAlerts.length,
      topTech,
      avgFtfPct,
      activeCommissions,
      activeTechCount: techStats.filter((t) => t.assignedCount > 0).length,
    };
  }, [
    filteredExecOrders,
    stock,
    realInvoices,
    realTransactions,
    realClients,
    maintenanceContracts,
    preventiveTasks,
    execClient,
    stockMovements,
    stockRequisitions,
    bankBalance,
    purchaseOrders,
    payrolls,
    financialAccounts,
    cashReconciliations,
    expenseBudgets,
    employees,
    execPeriod,
    commissionEntries,
  ]);

  const lowStockItems = stock.filter((s) => s.quantity <= s.minQuantity);
  
  const todayDate = new Date().toISOString().split("T")[0];
  const overdueEquipment = equipment.filter(
    (e) => e.preventiveMaintenanceEnabled && e.nextMaintenanceDate && e.nextMaintenanceDate < todayDate
  );
  const currentMonth = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(new Date());

  const { startOfWeek, endOfWeek, startOfYear, endOfYear, weeklyRevenue, yearlyRevenue } = useMemo(() => {
    const today = new Date();
    
    // Weekly calculations
    const startOfWeek = new Date(today);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    // Yearly calculations
    const startOfYear = new Date(today.getFullYear(), 0, 1);
    const endOfYear = new Date(today.getFullYear(), 11, 31, 23, 59, 59, 999);

    const weeklyTxs = realTransactions.filter(t => new Date(t.date) >= startOfWeek && new Date(t.date) <= endOfWeek);
    const weeklyBals = calculateAccountBalances(DEFAULT_ACCOUNTS, weeklyTxs, cutoffSettings);
    const weekly = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (weeklyBals[acc.id]?.totalIncome || 0), 0);

    const yearlyTxs = realTransactions.filter(t => new Date(t.date) >= startOfYear && new Date(t.date) <= endOfYear);
    const yearlyBals = calculateAccountBalances(DEFAULT_ACCOUNTS, yearlyTxs, cutoffSettings);
    const yearly = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (yearlyBals[acc.id]?.totalIncome || 0), 0);
      
    return { startOfWeek, endOfWeek, startOfYear, endOfYear, weeklyRevenue: weekly, yearlyRevenue: yearly };
  }, [realTransactions, cutoffSettings]);

  const weeklyTarget = DEFAULT_WEEKLY_TARGET;
  const monthlyTarget = getMonthlyTarget();
  const yearlyTarget = weeklyTarget * 52;

  // Intelligent Alerts Logic
  const alerts = useMemo(() => {
    const list = [];

    // 1. Invoices without NIF (Consumidor Final)
    const invoicesWithoutNif = realInvoices.filter(
      (inv) => !inv.clientNif || inv.clientNif === "999999999",
    ).length;
    if (invoicesWithoutNif > 0) {
      list.push({
        id: "no-nif",
        title: "Faturas sem NIF",
        description: `${invoicesWithoutNif} faturas emitidas como Consumidor Final.`,
        type: "warning",
        icon: FileWarning,
      });
    }

    // 2. OS stalled > 48h
    const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const stalledOS = realOrders.filter(
      (os) =>
        (os.status === "entrada" ||
          os.status === "diagnostico" ||
          os.status === "reparacao") &&
        new Date(os.updatedAt || os.createdAt) < fortyEightHoursAgo,
    ).length;
    if (stalledOS > 0) {
      list.push({
        id: "stalled-os",
        title: "OS Paradas > 48h",
        description: `${stalledOS} ordens de serviço sem atualização há mais de 2 dias.`,
        type: "danger",
        icon: Clock,
      });
    }

    // 3. Contracts expiring in < 30 days
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const expiringContracts = employees.filter(
      (emp) =>
        emp.contractExpirationDate &&
        new Date(emp.contractExpirationDate) < thirtyDaysFromNow &&
        new Date(emp.contractExpirationDate) > new Date(),
    ).length;
    if (expiringContracts > 0) {
      list.push({
        id: "expiring-contracts",
        title: "Contratos a Expirar",
        description: `${expiringContracts} funcionários com contrato a terminar nos próximos 30 dias.`,
        type: "info",
        icon: UserCheck,
      });
    }

    return list;
  }, [invoices, orders, employees]);

  // Chart Data (Last 7 days revenue, with comparison to previous 7 days)
  const chartData = useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d.toISOString().split("T")[0];
    });

    return last7Days.map((date) => {
      const dayTxs = transactions.filter(t => t.date === date);
      const dayBals = calculateAccountBalances(DEFAULT_ACCOUNTS, dayTxs, cutoffSettings);
      const dayRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (dayBals[acc.id]?.totalIncome || 0), 0);

      // Date 7 days ago for comparison
      const prevD = new Date(date);
      prevD.setDate(prevD.getDate() - 7);
      const prevDateStr = prevD.toISOString().split("T")[0];

      const prevDayTxs = transactions.filter(t => t.date === prevDateStr);
      const prevDayBals = calculateAccountBalances(DEFAULT_ACCOUNTS, prevDayTxs, cutoffSettings);
      const prevDayRevenue = DEFAULT_ACCOUNTS.reduce((sum, acc) => sum + (prevDayBals[acc.id]?.totalIncome || 0), 0);

      const dayName = new Date(date).toLocaleDateString("pt-PT", {
        weekday: "short",
      });
      return { 
        name: dayName, 
        revenue: dayRevenue, 
        prevRevenue: prevDayRevenue 
      };
    });
  }, [transactions, cutoffSettings]);

  // Annual Chart Data (Current Year vs Previous Year Income & Expenses)
  const annualChartData = useMemo(() => {
    const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const currentYear = new Date().getFullYear();
    const targetYear = selectedYearTab === "current" ? currentYear : currentYear - 1;
    const prevYear = targetYear - 1;

    const map = months.map(m => ({ 
      name: m, 
      receitas: 0, 
      despesas: 0,
      prevReceitas: 0,
      prevDespesas: 0
    }));
    
    transactions.forEach(t => {
       if (!t.date) return;
       const date = new Date(t.date);
       const yr = date.getFullYear();
       if (yr === targetYear) {
         if (t.type === 'income') map[date.getMonth()].receitas += (t.amount || 0);
         if (t.type === 'expense') map[date.getMonth()].despesas += (t.amount || 0);
       } else if (yr === prevYear) {
         if (t.type === 'income') map[date.getMonth()].prevReceitas += (t.amount || 0);
         if (t.type === 'expense') map[date.getMonth()].prevDespesas += (t.amount || 0);
       }
     });
     return map;
  }, [transactions, selectedYearTab]);

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10);
  }, [transactions]);

  const transactionColumns = [
    {
      header: "Data",
      accessor: (row) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {new Date(row.date).toLocaleDateString("pt-AO")}
        </span>
      ),
    },
    {
      header: "Tipo",
      accessor: (row) => (
        <StatusBadge
          status={row.type === "income" ? "aprovado" : "rejeitado"}
          customLabel={row.type === "income" ? "Receita" : "Despesa"}
        />
      ),
    },
    {
      header: "Descrição",
      accessor: (row) => (
        <span className="font-bold text-slate-800 dark:text-slate-200">
          {row.description}
        </span>
      ),
    },
    {
      header: "Categoria",
      accessor: (row) => (
        <span className="text-[11px] uppercase font-black text-slate-400 dark:text-slate-500 tracking-wider">
          {row.category || "Geral"}
        </span>
      ),
    },
    {
      header: "Valor",
      accessor: (row) => (
        <span className={`font-mono font-bold ${row.type === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
          {row.type === "income" ? "+" : "-"} Kz {safeFmt(row.amount)}
        </span>
      ),
    },
  ];

  const renderWidget = (type: DashboardWidget) => {
    switch (type) {
      case "motivational": {
        const profitThisMonth =
          (stats.monthlyRevenue || 0) - (stats.monthlyExpenses || 0);
        const profitLastMonth =
          (stats.lastMonthRevenue || 0) - (stats.lastMonthExpenses || 0);

        let revenueGrowth = 0;
        if (stats.lastMonthRevenue > 0) {
          revenueGrowth =
            ((stats.monthlyRevenue - stats.lastMonthRevenue) /
              stats.lastMonthRevenue) *
            100;
        } else if (stats.monthlyRevenue > 0) {
          revenueGrowth = 100;
        }

        return (
          <section
            key="motivational"
            className="animate-in fade-in slide-in-from-bottom-2 duration-200"
          >
            <div className="group/hero rounded-3xl p-5 sm:p-6 relative overflow-hidden backdrop-blur-2xl border border-white/85 dark:border-white/15 hover:border-brand-accent/35 dark:hover:border-sky-400/35 shadow-[0_16px_40px_rgba(15,23,42,0.08)] dark:shadow-[0_20px_50px_rgba(2,6,23,0.55)] hover:shadow-[0_22px_48px_rgba(37,99,235,0.12)] dark:hover:shadow-[0_24px_56px_rgba(14,165,233,0.18)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] bg-gradient-to-br from-white/90 via-sky-50/78 to-indigo-50/72 dark:from-[#0b132b]/92 dark:via-[#111c3a]/88 dark:to-[#172554]/86">
              <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-sky-400/22 dark:bg-sky-400/20 blur-3xl hero-ambient-glow group-hover/hero:scale-110 transition-transform duration-500" />
              <div className="pointer-events-none absolute -bottom-24 -left-12 w-56 h-56 rounded-full bg-indigo-400/16 dark:bg-indigo-500/22 blur-3xl hero-ambient-glow" />

              <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
                {/* Summary & Headline */}
                <div className="xl:col-span-5 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-brand-700 dark:text-sky-300">
                      <Rocket size={13} className="text-brand-600 dark:text-amber-300 shrink-0 transition-transform duration-200 group-hover/hero:translate-x-0.5 group-hover/hero:-translate-y-0.5" />
                      <span>Progresso Mensal</span>
                    </span>

                    {revenueGrowth > 0 && (
                      <>
                        <span className="text-slate-300 dark:text-white/25" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-300 tabular-nums">
                          <TrendingUp size={12} />
                          +{revenueGrowth.toFixed(1)}%
                        </span>
                      </>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-indigo-200/80 mb-1">
                      Faturação Acumulada · {currentMonth}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums leading-tight [text-wrap:balance]">
                      Faturou Kz {safeFmt(stats.monthlyRevenue)} este mês!
                    </h2>
                    <p className="text-slate-600 dark:text-indigo-100/85 text-xs sm:text-sm font-medium mt-2 leading-relaxed">
                      {revenueGrowth > 0 ? (
                        <>
                          O seu negócio cresceu{" "}
                          <strong className="text-slate-900 dark:text-white font-bold tabular-nums">
                            {revenueGrowth.toFixed(1)}%
                          </strong>{" "}
                          em receita este mês. Ótimo trabalho!
                        </>
                      ) : (
                        <>
                          Acompanhe as metas semanal e mensal em tempo real para acelerar os resultados do seu negócio.
                        </>
                      )}
                    </p>
                  </div>

                  {(onAddInvoice || onAddIncome) && (
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      {onAddInvoice && (
                        <button
                          type="button"
                          onClick={onAddInvoice}
                          className="group/cta inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-black uppercase tracking-wider shadow-sm shadow-brand-600/25 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer whitespace-nowrap"
                        >
                          <FileText size={14} />
                          <span>Emitir Fatura</span>
                          <ArrowRight size={14} className="transition-transform duration-200 group-hover/cta:translate-x-1" />
                        </button>
                      )}
                      {onAddIncome && (
                        <button
                          type="button"
                          onClick={onAddIncome}
                          className="group/cta2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/75 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-700 dark:text-slate-100 border border-slate-200/75 dark:border-white/15 hover:border-brand-accent/35 text-xs font-bold uppercase tracking-wider hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer whitespace-nowrap"
                        >
                          <TrendingUp size={14} className="text-emerald-600 dark:text-emerald-400" />
                          <span>Nova Receita</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Goal Progress Cards */}
                <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
                  <GoalProgress
                    id="dashboard-weekly-goal"
                    title="Meta Semanal"
                    current={weeklyRevenue}
                    target={weeklyTarget}
                    periodLabel="Semana Atual"
                    className="!bg-white/75 dark:!bg-white/[0.06] !border-slate-200/80 dark:!border-white/15 !shadow-xs"
                  />

                  <GoalProgress
                    id="dashboard-monthly-goal"
                    title="Meta Mensal"
                    current={stats.monthlyRevenue || 0}
                    target={monthlyTarget}
                    periodLabel="Mês Corrente"
                    className="!bg-white/75 dark:!bg-white/[0.06] !border-slate-200/80 dark:!border-white/15 !shadow-xs"
                  />
                </div>
              </div>
            </div>
          </section>
        );
      }

      case "chart": {
        const hasData = chartData.some(d => d.revenue > 0);
        return (
          <ChartCard
            key="chart"
            id="dashboard-weekly-chart"
            title="Receita Semanal"
            subtitle="Evolução comparativa semanal da faturação"
            headerActions={
              <div className="p-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg text-slate-400 dark:text-slate-500">
                <TrendingUp size={16} />
              </div>
            }
            isEmpty={!hasData}
            emptyMessage="Sem dados suficientes."
          >
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#6b7280" }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#6b7280" }} tickFormatter={formatYAxisValue} />
                  <Tooltip content={<CustomWeeklyTooltip />} />
                  <Legend verticalAlign="top" height={32} iconSize={8} />
                  <Area type="monotone" dataKey="revenue" name="Esta Semana" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                  <Area type="monotone" dataKey="prevRevenue" name="Semana Anterior" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="5 5" fill="none" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        );
      }

      case "annual_chart": {
        const hasAnnualData = annualChartData.some(d => d.receitas > 0 || d.despesas > 0);
        return (
          <ChartCard
            key="annual_chart"
            id="dashboard-annual-chart"
            title={`Receitas vs Despesas (${selectedYearTab === "current" ? "Este Ano" : "Ano Anterior"})`}
            subtitle="Comparativo anual de entradas e saídas operacionais"
            headerActions={
              <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSelectedYearTab("current")}
                  className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md transition-all cursor-pointer ${selectedYearTab === "current" ? "bg-white dark:bg-slate-700 text-slate-950 dark:text-white shadow-sm" : "text-slate-500 dark:text-slate-300"}`}
                >
                  Este Ano
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedYearTab("previous")}
                  className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md transition-all cursor-pointer ${selectedYearTab === "previous" ? "bg-white dark:bg-slate-700 text-slate-950 dark:text-white shadow-sm" : "text-slate-500 dark:text-slate-300"}`}
                >
                  Ano Anterior
                </button>
              </div>
            }
            isEmpty={!hasAnnualData}
            emptyMessage="Sem dados suficientes."
          >
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={annualChartData} barSize={16}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#6b7280" }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#6b7280" }} tickFormatter={formatYAxisValue} />
                  <Tooltip content={<CustomAnnualTooltip />} />
                  <Legend verticalAlign="top" height={32} iconSize={8} />
                  <Bar dataKey="receitas" name="Receitas" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="despesas" name="Despesas" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        );
      }

      default:
        return null;
    }
  };

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Title Header with greeting and date/time */}
      <PageHeader
        id="dashboard-header"
        title="Painel de Controlo"
        subtitle={`${greeting}${userName ? `, ${userName.split(" ")[0]}` : ""} • ${new Date().toLocaleDateString("pt-AO", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`}
        actions={
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white/75 dark:bg-white/[0.07] backdrop-blur-xl border border-slate-200/75 dark:border-white/12 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-200 shadow-xs hover:bg-white dark:hover:bg-white/[0.12] hover:shadow-md transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Filter size={14} />
            Personalizar Painel
          </button>
        }
      />

      {(!widgets || widgets.includes("motivational")) && renderWidget("motivational")}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <KpiCard
          id="kpi-faturado-mes"
          title="Faturado (Mês)"
          subtitle="Receita Bruta do Mês Corrente"
          value={`Kz ${safeFmt(stats.monthlyRevenue)}`}
          icon={<TrendingUp size={18} className="text-emerald-500" />}
          variation={
            stats.lastMonthRevenue > 0
              ? {
                  value: ((stats.monthlyRevenue - stats.lastMonthRevenue) / stats.lastMonthRevenue) * 100,
                  periodLabel: "vs mês anterior",
                }
              : { rawText: "Este Mês" }
          }
        />

        <KpiCard
          id="kpi-faturado-ano"
          title="Faturado (Ano)"
          subtitle="Receita Total do Ano Fiscal"
          value={`Kz ${safeFmt(yearlyRevenue)}`}
          icon={<Award size={18} className="text-brand-600 dark:text-sky-400" />}
          badge={
            <span className="text-[10px] font-black uppercase tracking-widest bg-brand-500/10 text-brand-500 px-2 py-0.5 rounded-lg">
              Ano Fiscal
            </span>
          }
        />

        <KpiCard
          id="kpi-faturas-pendentes"
          title="Faturas Pendentes (AGT)"
          subtitle="Sincronização de Contingência"
          value={invoices.filter(i => i.status === 'pendente').length}
          icon={
            <FileWarning
              size={18}
              className={invoices.filter(i => i.status === 'pendente').length > 0 ? "text-amber-500" : "text-slate-400"}
            />
          }
          badge={
            <StatusBadge
              status={invoices.filter(i => i.status === 'pendente').length > 0 ? "pendente" : "aprovado"}
              customLabel={invoices.filter(i => i.status === 'pendente').length > 0 ? "Sinc Pendente" : "Sincronizado"}
            />
          }
        />

        <KpiCard
          id="kpi-stock-alertas"
          title="Stock Alertas"
          subtitle="Itens com Stock Crítico"
          value={lowStockItems.length}
          icon={
            <AlertTriangle
              size={18}
              className={lowStockItems.length > 0 ? "text-red-500" : "text-slate-400"}
            />
          }
          badge={
            <StatusBadge
              status={lowStockItems.length > 0 ? "rejeitado" : "aprovado"}
              customLabel={lowStockItems.length > 0 ? "Repor Breve" : "Adequado"}
            />
          }
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
        <button
          onClick={onAddIncome}
          className="glass-card hover-lift-card p-5 rounded-2xl hover:border-emerald-500/40 hover:shadow-[0_14px_32px_rgba(16,185,129,0.12)] group flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/12 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-200 shrink-0">
              <TrendingUp size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Nova Receita
              </p>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Registar entrada de valor
              </p>
            </div>
          </div>
          <ArrowRight size={16} className="text-slate-400 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
        </button>

        <button
          onClick={onAddExpense}
          className="glass-card hover-lift-card p-5 rounded-2xl hover:border-red-500/40 hover:shadow-[0_14px_32px_rgba(239,68,68,0.12)] group flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-red-500/12 border border-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-200 shrink-0">
              <TrendingDown size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                Nova Despesa
              </p>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Registar saída de valor
              </p>
            </div>
          </div>
          <ArrowRight size={16} className="text-slate-400 group-hover:text-red-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
        </button>

        <button
          onClick={onAddInvoice}
          className="glass-card hover-lift-card p-5 rounded-2xl hover:border-brand-500/40 hover:shadow-[0_14px_32px_rgba(59,130,246,0.14)] group flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-brand-500/12 border border-brand-500/20 text-brand-600 dark:text-brand-400 flex items-center justify-center group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-200 shrink-0">
              <FileText size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider group-hover:text-brand-600 dark:group-hover:text-sky-400 transition-colors">
                Emitir Fatura
              </p>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Criar nova fatura/recibo
              </p>
            </div>
          </div>
          <ArrowRight size={16} className="text-slate-400 group-hover:text-brand-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
        </button>
      </div>

      {lowStockItems.length > 0 && (
        <div className="bg-red-500/10 dark:bg-red-500/10 backdrop-blur-xl border border-red-500/25 p-4 rounded-2xl flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="w-12 h-12 bg-red-500/15 border border-red-500/25 rounded-xl flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
            <AlertCircle size={24} />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-black text-red-900 dark:text-red-100 uppercase tracking-wider">
              Atenção: Stock Crítico
            </h3>
            <p className="text-xs text-red-700 dark:text-red-300 font-medium tabular-nums">
              Existem {lowStockItems.length} itens com stock abaixo do limite mínimo.
            </p>
          </div>
        </div>
      )}

      {overdueEquipment.length > 0 && (
        <div className="bg-orange-500/10 dark:bg-orange-500/10 backdrop-blur-xl border border-orange-500/25 p-4 rounded-2xl flex flex-col md:flex-row md:items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="w-12 h-12 bg-orange-500/15 border border-orange-500/25 rounded-xl flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
            <AlertCircle size={24} />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-black text-orange-900 dark:text-orange-100 uppercase tracking-wider">
              Atenção: Manutenção Preventiva Atrasada
            </h3>
            <p className="text-xs text-orange-700 dark:text-orange-300 font-medium mt-1 tabular-nums">
              Existem {overdueEquipment.length} equipamentos com manutenção preventiva em atraso.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 mt-3 md:mt-0">
            {overdueEquipment.slice(0, 3).map(eq => {
               const client = clients.find(c => c.id === eq.clientId);
               if (!client || (!client.phone && !client.whatsapp)) return null;
               const phone = client.whatsapp || client.phone;
               const cleanPhone = phone?.replace(/\D/g, '') || '';
               const formattedPhone = cleanPhone.startsWith('244') ? cleanPhone : `244${cleanPhone}`;
               const message = encodeURIComponent(`Olá ${client.name}, lembramos que o equipamento ${eq.brand} ${eq.model} tem uma manutenção preventiva pendente. Deseja agendar?`);
               return (
                 <a 
                   key={eq.id}
                   href={`https://wa.me/${formattedPhone}?text=${message}`}
                   target="_blank"
                   rel="noopener noreferrer"
                   className="text-[10px] font-black text-orange-600 dark:text-orange-300 uppercase tracking-widest bg-white/80 dark:bg-white/[0.08] px-3 py-1.5 rounded-lg border border-orange-200/70 dark:border-orange-500/30 shadow-xs transition-all hover:bg-white dark:hover:bg-orange-500/20 flex items-center gap-1 whitespace-nowrap"
                   title={`Contactar ${client.name}`}
                 >
                   WhatsApp {client.name.split(' ')[0]}
                 </a>
               );
            })}
          </div>
        </div>
      )}

      {/* Centro Executivo Integrado (5 Pilares Estratégicos) */}
      <section className="space-y-4">
        <div className="glass-card p-4 rounded-2xl flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <Layers size={16} className="text-brand-primary" />
              Centro Executivo Integrado · 5 Pilares
            </h2>
            <p className="text-[11px] font-bold text-slate-400">
              Indicadores consolidados em tempo real ({filteredExecOrders.length} OS no escopo)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={execPeriod}
              onChange={(e) => setExecPeriod(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700"
            >
              <option value="all">Período: Todos</option>
              {execPeriodOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={execTech}
              onChange={(e) => setExecTech(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700"
            >
              <option value="all">Técnico: Todos</option>
              {execTechOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={execClient}
              onChange={(e) => setExecClient(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 max-w-[160px]"
            >
              <option value="all">Cliente: Todos</option>
              {realClients.slice(0, 80).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={execCategory}
              onChange={(e) => setExecCategory(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700"
            >
              <option value="all">Categoria: Todas</option>
              {execCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              value={execStatus}
              onChange={(e) => setExecStatus(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700"
            >
              <option value="all">Estado: Todos</option>
              <option value="entrada">Entrada</option>
              <option value="diagnostico">Diagnóstico</option>
              <option value="reparacao">Em Reparação</option>
              <option value="concluido">Concluído</option>
              <option value="entregue">Entregue</option>
            </select>
            {(execPeriod !== "all" ||
              execTech !== "all" ||
              execClient !== "all" ||
              execCategory !== "all" ||
              execStatus !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setExecPeriod("all");
                  setExecTech("all");
                  setExecClient("all");
                  setExecCategory("all");
                  setExecStatus("all");
                }}
                className="px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
              >
                Limpar
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 tabular-nums">
          {/* Pilar 1 */}
          <div className="glass-card p-4 rounded-2xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-brand-primary">
                  Pilar 1 · Rentabilidade OS
                </span>
                <TrendingUp size={15} className="text-emerald-500" />
              </div>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-2">
                Kz {safeFmt(executivePillars.profSummary.totalOperatingResult)}
              </p>
              <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                Margem média:{" "}
                <span
                  className={
                    executivePillars.profSummary.averageMarginPercent >= 15
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-500"
                  }
                >
                  {executivePillars.profSummary.averageMarginPercent.toFixed(1)}%
                </span>
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                Rec: Kz {safeFmt(executivePillars.profSummary.totalNetRevenue)} •{" "}
                {executivePillars.profSummary.lossOrdersCount} OS em prejuízo
              </p>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab("finance", "rentabilidade")}
                className="text-[10px] font-black uppercase tracking-wider text-brand-primary hover:underline flex items-center gap-1"
              >
                Ver Rentabilidade <ArrowRight size={12} />
              </button>
            )}
          </div>

          {/* Pilar 2 */}
          <div className="glass-card p-4 rounded-2xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-brand-primary">
                  Pilar 2 · Preventiva
                </span>
                <ShieldCheck size={15} className="text-brand-accent" />
              </div>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-2">
                {executivePillars.contractSummary.activeContracts} Contratos
              </p>
              <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                Cumprimento: {executivePillars.contractSummary.overallComplianceRate.toFixed(0)}%
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                {executivePillars.contractSummary.overdueTasks} em atraso •{" "}
                {executivePillars.preventiveAlertCount} alerta(s) SLA
              </p>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab("maintenance")}
                className="text-[10px] font-black uppercase tracking-wider text-brand-primary hover:underline flex items-center gap-1"
              >
                Gerir Contratos <ArrowRight size={12} />
              </button>
            )}
          </div>

          {/* Pilar 3 */}
          <div className="glass-card p-4 rounded-2xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-brand-primary">
                  Pilar 3 · Stock Peças
                </span>
                <PackageCheck size={15} className="text-indigo-500" />
              </div>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-2">
                Kz {safeFmt(executivePillars.stockSummary.totalAcquisitionValue)}
              </p>
              <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                {executivePillars.stockSummary.totalUnits} unid. •{" "}
                {executivePillars.pendingRequisitions} req. pendentes
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                {executivePillars.stockSummary.lowStockItems.length} críticos •{" "}
                {executivePillars.stockSummary.reorderSuggestions.length} p/ repor
              </p>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab("stock")}
                className="text-[10px] font-black uppercase tracking-wider text-brand-primary hover:underline flex items-center gap-1"
              >
                Abrir Armazém <ArrowRight size={12} />
              </button>
            )}
          </div>

          {/* Pilar 4 */}
          <div className="glass-card p-4 rounded-2xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-brand-primary">
                  Pilar 4 · Tesouraria 30/90d
                </span>
                <Landmark size={15} className="text-emerald-500" />
              </div>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-2">
                Kz {safeFmt(bankBalance)}
              </p>
              <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                30d: Kz {safeFmt(executivePillars.forecast30?.projectedClosingBalance || bankBalance)}
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                90d: Kz {safeFmt(executivePillars.forecast90?.projectedClosingBalance || bankBalance)} •{" "}
                {executivePillars.treasuryAlertCount} alerta(s)
              </p>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab("finance", "tesouraria")}
                className="text-[10px] font-black uppercase tracking-wider text-brand-primary hover:underline flex items-center gap-1"
              >
                Previsão Caixa <ArrowRight size={12} />
              </button>
            )}
          </div>

          {/* Pilar 5 */}
          <div className="glass-card p-4 rounded-2xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-brand-primary">
                  Pilar 5 · Produtividade
                </span>
                <Wrench size={15} className="text-amber-500" />
              </div>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-2">
                {executivePillars.avgFtfPct.toFixed(1)}% FTF
              </p>
              <p className="text-[11px] font-bold text-slate-500 mt-0.5 truncate">
                Top:{" "}
                {executivePillars.topTech
                  ? executivePillars.topTech.technicianName
                  : "Sem dados no período"}
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                {executivePillars.activeTechCount} técnicos • Comissões: Kz{" "}
                {safeFmt(executivePillars.activeCommissions)}
              </p>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab("hr", "produtividade")}
                className="text-[10px] font-black uppercase tracking-wider text-brand-primary hover:underline flex items-center gap-1"
              >
                Produtividade RH <ArrowRight size={12} />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Grid containing Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderWidget("chart")}
        {renderWidget("annual_chart")}
      </div>

      {/* Recent Transactions & System Status Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <div className="xl:col-span-2 glass-card p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Transações Recentes
              </h2>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-400 mt-0.5">
                Histórico das últimas 10 transações do ERP
              </p>
            </div>
          </div>
          <DenseTable
            data={recentTransactions}
            columns={transactionColumns}
          />
        </div>

        {/* System Health / AGT Submissions */}
        <div className="glass-card p-5 rounded-2xl flex flex-col justify-between">
          <div>
            <h2 className="text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-4">
              Estado do Sistema & AGT
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <div className="flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                  <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-200">Modulo de Faturação AGT</span>
                </div>
                <Badge variant="success">ONLINE</Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <Database size={16} className="text-brand-accent shrink-0" />
                  <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-200">Base de Dados Firestore</span>
                </div>
                <Badge variant="neutral">LIGADO</Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <ShieldCheck size={16} className="text-emerald-500 shrink-0" />
                  <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-200">Regulamento Decretos 312/18 + 71/25</span>
                </div>
                <Badge variant="success">CERTIFICADO</Badge>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200/60 dark:border-white/10">
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest text-center">
              Sistema Ama Tec Gestão Tec • Angola
            </p>
          </div>
        </div>
      </div>

      {showSettings && (
        <DashboardSettingsModal
          currentWidgets={widgets}
          onClose={() => setShowSettings(false)}
          onSave={(newWidgets) => {
            onUpdateWidgets(newWidgets);
            setShowSettings(false);
          }}
        />
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  trend,
  color,
}: {
  label: string;
  value: string | number;
  trend: string;
  color: "brand" | "slate" | "danger" | "success" | "warning" | "emerald";
}) {
  const getIconColor = () => {
    switch (color) {
      case "brand":
        return "text-brand-600 bg-brand-500/12 border-brand-500/20 dark:text-brand-400";
      case "danger":
        return "text-red-600 bg-red-500/12 border-red-500/20 dark:text-red-400";
      case "success":
      case "emerald":
        return "text-emerald-600 bg-emerald-500/12 border-emerald-500/20 dark:text-emerald-400";
      case "warning":
        return "text-amber-600 bg-amber-500/12 border-amber-500/20 dark:text-amber-400";
      default:
        return "text-slate-600 bg-white/70 border-slate-200/60 dark:text-slate-300 dark:bg-white/[0.06] dark:border-white/10";
    }
  };

  return (
    <div
      className="glass-card p-6 rounded-2xl hover:-translate-y-0.5 hover:shadow-lg transition-all duration-300 flex flex-col justify-center min-h-[120px] relative overflow-hidden group tabular-nums"
    >
      <div className="flex items-start justify-between mb-2">
        <p className="text-[14px] font-[600] text-slate-500 dark:text-slate-400 tracking-[0.2px]">
          {label}
        </p>
        <div className={`p-2 rounded-xl border transition-colors ${getIconColor()}`}>
          {color === "danger" || color === "warning" ? (
            <AlertTriangle size={16} />
          ) : (
             <TrendingUp size={16} />
          )}
        </div>
      </div>
      <p className="text-[34px] font-[800] leading-tight text-slate-900 dark:text-slate-50">
        {value}
      </p>
      <div className="mt-2 flex items-center gap-1.5">
        <span className={`text-[12px] font-[500] ${color === 'danger' || color === 'warning' ? 'text-red-500' : 'text-emerald-500'}`}>
          {trend}
        </span>
      </div>
    </div>
  );
}

function DashboardSettingsModal({
  currentWidgets,
  onClose,
  onSave,
}: {
  currentWidgets: DashboardWidget[];
  onClose: () => void;
  onSave: (newWidgets: DashboardWidget[]) => void;
}) {
  const allWidgets = useMemo(() => [
    { id: "motivational" as DashboardWidget, label: "Mensagem Motivacional & Metas", icon: Rocket },
    { id: "chart" as DashboardWidget, label: "Receita Semanal (Gráfico)", icon: TrendingUp },
    { id: "annual_chart" as DashboardWidget, label: "Receitas vs Despesas (Gráfico)", icon: BarChart3 },
    { id: "stats" as DashboardWidget, label: "Estatísticas & Indicadores", icon: Target },
    { id: "alerts" as DashboardWidget, label: "Alertas de Stock & Manutenção", icon: AlertTriangle },
    { id: "health" as DashboardWidget, label: "Saúde Operacional & Sistema", icon: ShieldCheck },
  ], []);

  const [selected, setSelected] = useState<DashboardWidget[]>(() => {
    const validIds = allWidgets.map((w) => w.id);
    const initial = (currentWidgets || []).filter((id) => validIds.includes(id));
    return initial.length > 0 ? initial : ["motivational", "chart", "annual_chart"];
  });

  const toggleWidget = (id: DashboardWidget) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((w) => w !== id) : [...prev, id]
    );
  };

  const moveUp = (index: number) => {
    if (index === 0) return;
    setSelected((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[index - 1];
      copy[index - 1] = temp;
      return copy;
    });
  };

  const moveDown = (index: number) => {
    if (index === selected.length - 1) return;
    setSelected((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[index + 1];
      copy[index + 1] = temp;
      return copy;
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
      <div className="glass-panel bg-white/92 dark:bg-[#0f172a]/92 w-full max-w-lg rounded-3xl overflow-hidden">
        <div className="p-6 border-b border-slate-200/60 dark:border-white/10 flex items-center justify-between">
          <div>
            <h3 className="font-black text-sm uppercase tracking-wider text-slate-800 dark:text-slate-100">
              Personalizar Painel
            </h3>
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-400 mt-1">
              Escolha quais os cartões e gráficos quer ver no seu ecrã inicial
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100/80 dark:hover:bg-white/10 rounded-xl transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
          <div className="space-y-3">
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">
              Widgets Disponíveis
            </p>
            <div className="grid grid-cols-1 gap-2">
              {allWidgets.map((w) => {
                const isSelected = selected.includes(w.id);
                return (
                  <button
                    key={w.id}
                    onClick={() => toggleWidget(w.id)}
                    className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer ${isSelected ? "bg-brand-accent/10 border-brand-accent/35 text-brand-accent" : "bg-white/60 dark:bg-white/[0.04] border-slate-200/50 dark:border-white/10 text-slate-600 dark:text-slate-300"}`}
                  >
                    <div className="flex items-center gap-3">
                      <w.icon size={18} />
                      <span className="text-sm font-bold">{w.label}</span>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? "bg-brand-accent border-brand-accent" : "border-slate-300 dark:border-slate-600"}`}
                    >
                      {isSelected && (
                        <CheckCircle2 size={12} className="text-white" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selected.length > 0 && (
            <div className="space-y-3">
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">
                Ordem de Exibição
              </p>
              <div className="space-y-2">
                {selected.map((id, index) => {
                  const widget = allWidgets.find((w) => w.id === id);
                  const label = widget?.label || id;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between p-3 bg-white/75 dark:bg-white/[0.05] border border-slate-200/60 dark:border-white/10 rounded-xl shadow-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-6 h-6 bg-slate-100/80 dark:bg-white/10 rounded-lg flex items-center justify-center text-[10px] font-black text-slate-500 dark:text-slate-300 tabular-nums">
                          {index + 1}
                        </div>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          {label}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => moveUp(index)}
                          disabled={index === 0}
                          className="p-1.5 hover:bg-slate-100/80 dark:hover:bg-white/10 rounded-lg text-slate-400 disabled:opacity-30 transition-colors"
                        >
                          <ArrowLeft size={14} className="rotate-90" />
                        </button>
                        <button
                          onClick={() => moveDown(index)}
                          disabled={index === selected.length - 1}
                          className="p-1.5 hover:bg-slate-100/80 dark:hover:bg-white/10 rounded-lg text-slate-400 disabled:opacity-30 transition-colors"
                        >
                          <ArrowLeft size={14} className="-rotate-90" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="p-6 bg-white/40 dark:bg-white/[0.03] border-t border-slate-200/60 dark:border-white/10 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 text-sm font-black text-slate-500 dark:text-slate-300 uppercase tracking-widest hover:bg-white/70 dark:hover:bg-white/10 rounded-2xl transition-all cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={() => onSave(selected)}
            className="flex-1 py-3 bg-brand-gradient text-white text-sm font-black uppercase tracking-widest rounded-2xl shadow-lg shadow-brand-accent/20 active:scale-95 transition-all cursor-pointer"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
