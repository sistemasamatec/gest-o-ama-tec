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
} from "../types";
import { DenseTable } from "../ui/DenseTable";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";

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
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xl space-y-2 text-slate-800 dark:text-slate-100">
        <p className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">{label}</p>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-8">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Esta Semana:</span>
            <span className="text-sm font-black text-emerald-500">Kz {safeFmt(current)}</span>
          </div>
          <div className="flex items-center justify-between gap-8">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Semana Anterior:</span>
            <span className="text-sm font-black text-slate-450 dark:text-slate-400">Kz {safeFmt(previous)}</span>
          </div>
          {(previous > 0 || current > 0) && (
            <div className="pt-1.5 border-t border-slate-50 dark:border-slate-700/50 flex items-center justify-between gap-8">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Variação:</span>
              <span className={`text-xs font-black px-1.5 py-0.5 rounded-md ${diffPercent >= 0 ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'}`}>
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
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xl space-y-3 text-slate-800 dark:text-slate-100">
        <p className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">{label}</p>
        
        <div className="space-y-2">
          {/* Receitas row */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-8">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Receitas:</span>
              <span className="text-sm font-black text-emerald-500">Kz {safeFmt(currentReceitas)}</span>
            </div>
            {(previousReceitas > 0 || currentReceitas > 0) && (
              <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                <span>Período Anterior:</span>
                <span className={`font-bold ${recDiffPercent >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {recDiffPercent >= 0 ? `+${recDiffPercent.toFixed(1)}%` : `${recDiffPercent.toFixed(1)}%`}
                </span>
              </div>
            )}
          </div>

          {/* Despesas row */}
          <div className="pt-1.5 border-t border-slate-50 dark:border-slate-700/50 flex flex-col">
            <div className="flex items-center justify-between gap-8">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Despesas:</span>
              <span className="text-sm font-black text-rose-500">Kz {safeFmt(currentDespesas)}</span>
            </div>
            {(previousDespesas > 0 || currentDespesas > 0) && (
              <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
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
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Title Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-56 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="h-3.5 w-72 bg-slate-100 dark:bg-slate-800/60 rounded-md" />
        </div>
        <div className="h-10 w-44 bg-slate-200 dark:bg-slate-800 rounded-xl" />
      </div>

      {/* Motivational Banner Skeleton */}
      <div className="bg-slate-200/80 dark:bg-[#161c28] border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
          <div className="space-y-4 flex-1 w-full">
            <div className="h-5 w-36 bg-slate-300 dark:bg-slate-700/80 rounded-full" />
            <div className="space-y-2">
              <div className="h-8 w-3/4 max-w-md bg-slate-300 dark:bg-slate-700 rounded-xl" />
              <div className="h-4 w-1/2 max-w-sm bg-slate-300/60 dark:bg-slate-700/50 rounded-md" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 w-full max-w-2xl">
              <div className="bg-white/60 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200/50 dark:border-slate-700/50 space-y-3">
                <div className="flex justify-between items-center">
                  <div className="h-3 w-20 bg-slate-300 dark:bg-slate-700 rounded" />
                  <div className="h-3 w-8 bg-slate-300 dark:bg-slate-700 rounded" />
                </div>
                <div className="h-1.5 w-full bg-slate-300/50 dark:bg-slate-700/50 rounded-full" />
                <div className="h-3 w-32 bg-slate-300 dark:bg-slate-700 rounded" />
              </div>
              <div className="bg-white/60 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200/50 dark:border-slate-700/50 space-y-3">
                <div className="flex justify-between items-center">
                  <div className="h-3 w-20 bg-slate-300 dark:bg-slate-700 rounded" />
                  <div className="h-3 w-8 bg-slate-300 dark:bg-slate-700 rounded" />
                </div>
                <div className="h-1.5 w-full bg-slate-300/50 dark:bg-slate-700/50 rounded-full" />
                <div className="h-3 w-32 bg-slate-300 dark:bg-slate-700 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Skeleton (4 cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-[#161c28] p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm space-y-4"
          >
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-2.5 w-40 bg-slate-100 dark:bg-slate-800/60 rounded" />
            </div>
            <div className="flex justify-between items-end pt-2">
              <div className="h-7 w-32 bg-slate-200 dark:bg-slate-800 rounded-lg" />
              <div className="h-5 w-16 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions Skeleton (3 buttons) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-3 w-40 bg-slate-100 dark:bg-slate-800/60 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid Skeleton (2 charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800/60">
              <div className="space-y-1.5">
                <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-2.5 w-52 bg-slate-100 dark:bg-slate-800/60 rounded" />
              </div>
              <div className="h-7 w-24 bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
            </div>
            <div className="h-[250px] w-full bg-slate-50 dark:bg-slate-800/20 rounded-xl flex items-end justify-between p-6 gap-3">
              {[40, 65, 30, 85, 50, 95, 70].map((h, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                  <div
                    className="w-full max-w-[28px] bg-slate-200 dark:bg-slate-800 rounded-t-md"
                    style={{ height: `${h}%` }}
                  />
                  <div className="h-2.5 w-6 bg-slate-200 dark:bg-slate-800 rounded" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Recent Transactions & System Status Grid Skeleton */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Transactions Skeleton */}
        <div className="xl:col-span-2 bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm space-y-4">
          <div className="space-y-1.5">
            <div className="h-4 w-44 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-2.5 w-60 bg-slate-100 dark:bg-slate-800/60 rounded" />
          </div>
          <div className="space-y-3 pt-2">
            <div className="h-8 w-full bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
            {[1, 2, 3, 4, 5].map((row) => (
              <div
                key={row}
                className="h-10 w-full bg-slate-50 dark:bg-slate-800/30 rounded-xl flex items-center justify-between px-3 gap-4"
              >
                <div className="h-3 w-16 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded-md" />
                <div className="h-3 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-20 bg-slate-100 dark:bg-slate-800/60 rounded" />
                <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
              </div>
            ))}
          </div>
        </div>

        {/* System Health Skeleton */}
        <div className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="h-4 w-44 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-12 w-full rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/40 p-3 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                  </div>
                  <div className="h-5 w-16 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-center">
            <div className="h-3 w-48 bg-slate-100 dark:bg-slate-800/60 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Dashboard({
  companyInfo,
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
}: DashboardProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [selectedYearTab, setSelectedYearTab] = useState<"current" | "previous">("current");
  const [isInitialLoading, setIsInitialLoading] = useState(true);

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

    // Fallback: dismiss skeleton after 1000ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, [transactions, orders, invoices, stock, equipment, clients, stats]);

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  // Sanitize data inputs: exclude test data / simulated data from stats and KPIs
  const realTransactions = useMemo(() => transactions.filter(t => !t.isTestData && !t.isSimulated), [transactions]);
  const realOrders = useMemo(() => orders.filter(o => !o.isTestData && !o.isSimulated), [orders]);
  const realInvoices = useMemo(() => invoices.filter(i => !i.isTestData && !i.isSimulated), [invoices]);
  const realClients = useMemo(() => clients.filter(c => !c.isTestData && !c.isSimulated), [clients]);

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
        <Badge variant={row.type === "income" ? "success" : "error"}>
          {row.type === "income" ? "Receita" : "Despesa"}
        </Badge>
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
            className="animate-in fade-in slide-in-from-bottom-4 duration-500"
          >
            <div className="bg-brand-primary rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
              <div className="relative z-10 flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
                <div className="space-y-4 flex-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-widest">
                    <Rocket size={12} className="text-amber-300 animate-bounce" />
                    <span>Progresso Mensal</span>
                  </div>

                  <div>
                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight mb-2">
                      Faturou Kz {safeFmt(stats.monthlyRevenue)} este mês!
                    </h2>
                    <p className="text-indigo-100/90 text-sm font-medium max-w-xl leading-relaxed">
                      {revenueGrowth > 0 ? (
                        <>
                          O seu negócio cresceu{" "}
                          <strong className="text-white font-bold">
                            {revenueGrowth.toFixed(1)}%
                          </strong>{" "}
                          em receita este mês. Ótimo trabalho!
                        </>
                      ) : (
                        <>
                          Continue acompanhando seus resultados para bater as metas e garantir o crescimento do seu negócio.
                        </>
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 w-full max-w-2xl">
                    <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-indigo-100">
                          Meta Semanal
                        </span>
                        <span className="text-[10px] font-bold text-white">
                          {Math.min(100, Math.round((weeklyRevenue / weeklyTarget) * 100))}%
                        </span>
                      </div>
                      <div className="w-full bg-white/20 rounded-full h-1.5 mb-2 overflow-hidden">
                        <div
                          className="bg-white h-1.5 rounded-full transition-all duration-1000"
                          style={{
                            width: `${Math.min(100, Math.round((weeklyRevenue / weeklyTarget) * 100))}%`,
                          }}
                        ></div>
                      </div>
                      <div className="flex justify-between items-center text-xs font-bold text-white">
                        <span>Kz {safeFmt(weeklyRevenue)}</span>
                        <span className="text-indigo-200 opacity-60 text-[10px]">/ Kz {safeFmt(weeklyTarget)}</span>
                      </div>
                    </div>

                    <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-indigo-100">
                          Meta Mensal
                        </span>
                        <span className="text-[10px] font-bold text-white">
                          {Math.min(100, Math.round(((stats.monthlyRevenue || 0) / monthlyTarget) * 100))}%
                        </span>
                      </div>
                      <div className="w-full bg-white/20 rounded-full h-1.5 mb-2 overflow-hidden">
                        <div
                          className="bg-white h-1.5 rounded-full transition-all duration-1000"
                          style={{
                            width: `${Math.min(100, Math.round(((stats.monthlyRevenue || 0) / monthlyTarget) * 100))}%`,
                          }}
                        ></div>
                      </div>
                      <div className="flex justify-between items-center text-xs font-bold text-white">
                        <span>Kz {safeFmt(stats.monthlyRevenue)}</span>
                        <span className="text-indigo-200 opacity-60 text-[10px]">/ Kz {safeFmt(monthlyTarget)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case "chart": {
        const hasData = chartData.some(d => d.revenue > 0);
        return (
          <div key="chart" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-widest">
                Receita Semanal
              </h2>
              <div className="p-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg text-slate-400 dark:text-slate-500">
                <TrendingUp size={16} />
              </div>
            </div>
            <div className="h-[250px] w-full flex items-center justify-center">
              {!hasData ? (
                <div className="flex flex-col items-center justify-center text-slate-400 space-y-2">
                  <BarChart3 size={32} className="opacity-20 mb-2" />
                  <p className="text-[14px] font-[500]">Sem dados suficientes.</p>
                </div>
              ) : (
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
              )}
            </div>
          </div>
        );
      }

      case "annual_chart": {
        const hasAnnualData = annualChartData.some(d => d.receitas > 0 || d.despesas > 0);
        return (
          <div key="annual_chart" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-widest">
                Receitas vs Despesas ({selectedYearTab === "current" ? "Este Ano" : "Ano Anterior"})
              </h2>
              <div className="flex items-center gap-2">
                <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                  <button
                    onClick={() => setSelectedYearTab("current")}
                    className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md transition-all ${selectedYearTab === "current" ? "bg-white dark:bg-slate-700 text-slate-950 dark:text-white shadow-sm" : "text-slate-500"}`}
                  >
                    Este Ano
                  </button>
                  <button
                    onClick={() => setSelectedYearTab("previous")}
                    className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md transition-all ${selectedYearTab === "previous" ? "bg-white dark:bg-slate-700 text-slate-950 dark:text-white shadow-sm" : "text-slate-500"}`}
                  >
                    Ano Anterior
                  </button>
                </div>
              </div>
            </div>
            <div className="h-[250px] w-full flex items-center justify-center">
              {!hasAnnualData ? (
                <div className="flex flex-col items-center justify-center text-slate-400 space-y-2">
                  <BarChart3 size={32} className="opacity-20 mb-2" />
                  <p className="text-[14px] font-[500]">Sem dados suficientes.</p>
                </div>
              ) : (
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
              )}
            </div>
          </div>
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
      {/* Title Header with date/time */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
            Painel de Controlo
          </h1>
          <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">
            {new Date().toLocaleDateString("pt-AO", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <button
          onClick={() => setShowSettings(true)}
          className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-400 shadow-sm hover:shadow-md transition-all active:scale-95"
        >
          <Filter size={14} />
          Personalizar Painel
        </button>
      </div>

      {(!widgets || widgets.includes("motivational")) && renderWidget("motivational")}

      {/* KPI Cards (DenseCard) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <Card
          title="Faturado (Mês)"
          subtitle="Receita Bruta do Mês Corrente"
          className="hover:scale-[1.01] transition-all"
        >
          <div className="flex justify-between items-end mt-1">
            <span className="text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight">
              Kz {safeFmt(stats.monthlyRevenue)}
            </span>
            <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-lg">
              {stats.lastMonthRevenue > 0 ? `+${((stats.monthlyRevenue - stats.lastMonthRevenue) / stats.lastMonthRevenue * 100).toFixed(0)}%` : "Este Mês"}
            </span>
          </div>
        </Card>

        <Card
          title="Faturado (Ano)"
          subtitle="Receita Total do Ano Fiscal"
          className="hover:scale-[1.01] transition-all"
        >
          <div className="flex justify-between items-end mt-1">
            <span className="text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight">
              Kz {safeFmt(yearlyRevenue)}
            </span>
            <span className="text-[10px] font-black uppercase tracking-widest bg-brand-500/10 text-brand-500 px-2 py-0.5 rounded-lg">
              Ano Fiscal
            </span>
          </div>
        </Card>

        <Card
          title="Faturas Pendentes (AGT)"
          subtitle="Sincronização de Contingência"
          className="hover:scale-[1.01] transition-all"
        >
          <div className="flex justify-between items-end mt-1">
            <span className={`text-2xl font-black tracking-tight ${invoices.filter(i => i.status === 'pendente').length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-50'}`}>
              {invoices.filter(i => i.status === 'pendente').length}
            </span>
            <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg ${invoices.filter(i => i.status === 'pendente').length > 0 ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 animate-pulse' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}>
              {invoices.filter(i => i.status === 'pendente').length > 0 ? 'Sinc Pendente' : 'Sincronizado'}
            </span>
          </div>
        </Card>

        <Card
          title="Stock Alertas"
          subtitle="Itens com Stock Crítico"
          className="hover:scale-[1.01] transition-all"
        >
          <div className="flex justify-between items-end mt-1">
            <span className={`text-2xl font-black tracking-tight ${lowStockItems.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-50'}`}>
              {lowStockItems.length}
            </span>
            <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg ${lowStockItems.length > 0 ? 'bg-red-500/10 text-red-600 dark:text-red-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}>
              {lowStockItems.length > 0 ? 'Repor Breve' : 'Adequado'}
            </span>
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <button
          onClick={onAddIncome}
          className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm hover:-translate-y-0.5 transition-all duration-300 group flex items-center gap-4 text-left cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform animate-none">
            <TrendingUp size={24} />
          </div>
          <div>
            <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Nova Receita
            </p>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
              Registar entrada de valor
            </p>
          </div>
        </button>

        <button
          onClick={onAddExpense}
          className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm hover:-translate-y-0.5 transition-all duration-300 group flex items-center gap-4 text-left cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-900/30 text-red-600 flex items-center justify-center group-hover:scale-110 transition-transform animate-none">
            <TrendingDown size={24} />
          </div>
          <div>
            <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Nova Despesa
            </p>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
              Registar saída de valor
            </p>
          </div>
        </button>

        <button
          onClick={onAddInvoice}
          className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm hover:-translate-y-0.5 transition-all duration-300 group flex items-center gap-4 text-left cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-brand-50 dark:bg-brand-900/30 text-brand-600 flex items-center justify-center group-hover:scale-110 transition-transform animate-none">
            <FileText size={24} />
          </div>
          <div>
            <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Emitir Fatura
            </p>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
              Criar nova fatura/recibo
            </p>
          </div>
        </button>
      </div>

      {lowStockItems.length > 0 && (
        <div className="bg-red-50/50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/30 p-4 rounded-2xl flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="w-12 h-12 bg-red-100 dark:bg-red-900/40 rounded-xl flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
            <AlertCircle size={24} />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-black text-red-900 dark:text-red-100 uppercase tracking-wider">
              Atenção: Stock Crítico
            </h3>
            <p className="text-xs text-red-700 dark:text-red-300 font-medium">
              Existem {lowStockItems.length} itens com stock abaixo do limite mínimo.
            </p>
          </div>
        </div>
      )}

      {overdueEquipment.length > 0 && (
        <div className="bg-orange-50/50 dark:bg-orange-900/10 border border-orange-100 dark:border-orange-900/30 p-4 rounded-2xl flex flex-col md:flex-row md:items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/40 rounded-xl flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
            <AlertCircle size={24} />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-black text-orange-900 dark:text-orange-100 uppercase tracking-wider">
              Atenção: Manutenção Preventiva Atrasada
            </h3>
            <p className="text-xs text-orange-700 dark:text-orange-300 font-medium mt-1">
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
                   className="text-[10px] font-black text-orange-600 dark:text-orange-400 uppercase tracking-widest bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-orange-100 dark:border-orange-900/30 shadow-sm transition-all hover:bg-orange-50 dark:hover:bg-orange-900/50 flex items-center gap-1"
                   title={`Contactar ${client.name}`}
                 >
                   WhatsApp {client.name.split(' ')[0]}
                 </a>
               );
            })}
          </div>
        </div>
      )}

      {/* Grid containing Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Receita Semanal Chart */}
        <div className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm">
          {renderWidget("chart")}
        </div>

        {/* Receitas vs Despesas Annual Chart */}
        <div className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm">
          {renderWidget("annual_chart")}
        </div>
      </div>

      {/* Recent Transactions & System Status Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <div className="xl:col-span-2 bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Transações Recentes
              </h2>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-0.5">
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
        <div className="bg-white dark:bg-[#161c28] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-4">
              Estado do Sistema & AGT
            </h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
                <div className="flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-300">Modulo de Faturação AGT</span>
                </div>
                <Badge variant="success">ONLINE</Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-500/5 border border-slate-500/10">
                <div className="flex items-center gap-3">
                  <Database size={16} className="text-brand-accent" />
                  <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-300">Base de Dados Firestore</span>
                </div>
                <Badge variant="neutral">LIGADO</Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-500/5 border border-slate-500/10">
                <div className="flex items-center gap-3">
                  <ShieldCheck size={16} className="text-emerald-500" />
                  <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-300">Regulamento Decretos 312/18 + 71/25</span>
                </div>
                <Badge variant="success">CERTIFICADO</Badge>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-center">
              Sistema AmaTec Gestão Tec • Angola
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
        return "text-brand-600 bg-brand-50 dark:text-brand-400 dark:bg-brand-900/30";
      case "danger":
        return "text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-900/30";
      case "success":
      case "emerald":
        return "text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-900/30";
      case "warning":
        return "text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-900/30";
      default:
        return "text-slate-600 bg-slate-50 dark:text-slate-400 dark:bg-slate-800/50";
    }
  };

  return (
    <div
      className="p-[24px] bg-white dark:bg-[#161c28] rounded-[16px] shadow-[0_4px_12px_rgba(0,0,0,0.05)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-center min-h-[120px] relative overflow-hidden group border border-slate-100 dark:border-slate-800"
    >
      <div className="flex items-start justify-between mb-2">
        <p className="text-[14px] font-[600] text-slate-500 dark:text-slate-400 tracking-[0.2px]">
          {label}
        </p>
        <div className={`p-2 rounded-xl transition-colors ${getIconColor()}`}>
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
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-black text-sm uppercase tracking-wider text-slate-800 dark:text-slate-100">
              Personalizar Painel
            </h3>
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-1">
              Escolha quais os cartões e gráficos quer ver no seu ecrã inicial
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
          <div className="space-y-3">
            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
              Widgets Disponíveis
            </p>
            <div className="grid grid-cols-1 gap-2">
              {allWidgets.map((w) => {
                const isSelected = selected.includes(w.id);
                return (
                  <button
                    key={w.id}
                    onClick={() => toggleWidget(w.id)}
                    className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer ${isSelected ? "bg-brand-accent/5 border-brand-accent/30 text-brand-accent" : "bg-slate-50 dark:bg-slate-800/50 border-transparent text-slate-600 dark:text-slate-400"}`}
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
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                Ordem de Exibição
              </p>
              <div className="space-y-2">
                {selected.map((id, index) => {
                  const widget = allWidgets.find((w) => w.id === id);
                  const label = widget?.label || id;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-6 h-6 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center text-[10px] font-black text-slate-500">
                          {index + 1}
                        </div>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {label}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => moveUp(index)}
                          disabled={index === 0}
                          className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 disabled:opacity-30 transition-colors"
                        >
                          <ArrowLeft size={14} className="rotate-90" />
                        </button>
                        <button
                          onClick={() => moveDown(index)}
                          disabled={index === selected.length - 1}
                          className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 disabled:opacity-30 transition-colors"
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

        <div className="p-6 bg-slate-50 dark:bg-slate-800/50 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 text-sm font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl transition-all cursor-pointer"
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
