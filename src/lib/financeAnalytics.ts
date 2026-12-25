import type { FinancialGoal, Invoice, Transaction } from "../types";
import { filterValidTransactions } from "./financialAccounts";

export interface MonthlyFinancePoint {
  key: string;
  month: string;
  income: number;
  expense: number;
  net: number;
  sales: number;
}

export interface CategoryBreakdownItem {
  name: string;
  value: number;
  percentage: number;
  count: number;
  color: string;
}

export interface PaymentChannelSummary {
  id: string;
  label: string;
  accountId: "conta_empresarial" | "conta_gestao_operacional";
  income: number;
  expense: number;
  net: number;
  count: number;
}

export interface ExecutiveKPIsSummary {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  operatingMarginPct: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyNet: number;
  incomeDeltaPct: number | null;
  expenseDeltaPct: number | null;
  marginDeltaPts: number | null;
  transfersCount: number;
  transfersTotal: number;
}

export interface GoalsOverviewSummary {
  totalCurrent: number;
  totalTarget: number;
  overallPercentage: number;
  completedCount: number;
  activeCount: number;
}

const PT_SHORT_MONTHS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

// Ama Tec 365 semantic palette for charts (blue, indigo, emerald, sky, amber, slate)
export const AMATEC_CHART_COLORS = [
  "#3b82f6", // brand-accent
  "#4f46e5", // brand-indigo
  "#10b981", // brand-success
  "#0ea5e9", // sky-500
  "#f59e0b", // amber-500
  "#64748b", // slate-500
];

function parseSafeDate(raw: unknown): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) {
    return isNaN(raw.getTime()) ? null : raw;
  }
  if (typeof raw === "object" && raw !== null && "toDate" in raw && typeof (raw as any).toDate === "function") {
    const d = (raw as any).toDate();
    return d instanceof Date && !isNaN(d.getTime()) ? d : null;
  }
  const str = String(raw).trim();
  if (!str) return null;
  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export function buildMonthlyFinanceSeries(
  transactions: Transaction[],
  invoices: Invoice[] = [],
  monthsCount = 6,
  referenceDate: Date = new Date(),
): MonthlyFinancePoint[] {
  const safeCount = Math.max(1, Math.min(24, monthsCount));
  const buckets = new Map<string, MonthlyFinancePoint>();

  for (let i = safeCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    buckets.set(key, {
      key,
      month: `${PT_SHORT_MONTHS[d.getMonth()]}/${String(d.getFullYear()).slice(-2)}`,
      income: 0,
      expense: 0,
      net: 0,
      sales: 0,
    });
  }

  for (const tx of filterValidTransactions(transactions)) {
    const txType = String(tx.type || "").toLowerCase();
    if (
      txType === "transfer" ||
      txType === "transfer_in" ||
      txType === "transfer_out" ||
      (tx as any).isInternalTransfer
    ) {
      continue;
    }

    const d = parseSafeDate(tx.date || (tx as any).createdAt);
    if (!d) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = buckets.get(key);
    if (!bucket) continue;

    const amt = Number(tx.amount) || 0;
    if (txType === "income" || txType === "receita") {
      bucket.income += amt;
    } else if (txType === "expense" || txType === "despesa") {
      bucket.expense += amt;
    }
  }

  for (const inv of invoices || []) {
    if (!inv || inv.status === "anulado" || inv.status === "rascunho") continue;
    const rawType = String(inv.invoiceType || inv.type || (inv as any).documentType || "").toLowerCase();
    if (
      rawType.includes("proforma") ||
      rawType.includes("pro forma") ||
      rawType === "pp" ||
      rawType === "ci" ||
      rawType.includes("cancelamento")
    ) {
      continue;
    }
    if (inv.status !== "pago") continue;
    const d = parseSafeDate(inv.date || (inv as any).createdAt);
    if (!d) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = buckets.get(key);
    if (!bucket) continue;
    const isNC = rawType === "nc" || rawType.includes("crédito") || rawType.includes("credito");
    const invTotal = Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0;
    bucket.sales += isNC ? -invTotal : invTotal;
  }

  return Array.from(buckets.values()).map((b) => ({
    ...b,
    net: b.income - b.expense,
  }));
}

export function buildExpenseCategoryBreakdown(
  transactions: Transaction[],
  maxCategories = 5,
): CategoryBreakdownItem[] {
  const totals = new Map<string, { value: number; count: number }>();
  let grandTotal = 0;

  for (const tx of filterValidTransactions(transactions)) {
    const tType = String(tx.type || "").toLowerCase();
    if (tType !== "expense" && tType !== "despesa") continue;
    if ((tx as any).isInternalTransfer) continue;

    const amt = Math.abs(Number(tx.amount) || 0);
    if (amt <= 0) continue;

    const label =
      (tx.category && tx.category.trim()) ||
      (tx.costCenter && tx.costCenter.trim()) ||
      (tx.expenseType && tx.expenseType.trim()) ||
      "Outras Despesas";

    const current = totals.get(label) || { value: 0, count: 0 };
    current.value += amt;
    current.count += 1;
    totals.set(label, current);
    grandTotal += amt;
  }

  if (grandTotal <= 0) return [];

  const sorted = Array.from(totals.entries())
    .map(([name, info]) => ({ name, ...info }))
    .sort((a, b) => b.value - a.value);

  const head = sorted.slice(0, maxCategories);
  const tail = sorted.slice(maxCategories);

  if (tail.length > 0) {
    const tailValue = tail.reduce((sum, item) => sum + item.value, 0);
    const tailCount = tail.reduce((sum, item) => sum + item.count, 0);
    head.push({ name: "Outros", value: tailValue, count: tailCount });
  }

  return head.map((item, idx) => ({
    name: item.name,
    value: item.value,
    count: item.count,
    percentage: Math.round((item.value / grandTotal) * 1000) / 10,
    color: AMATEC_CHART_COLORS[idx % AMATEC_CHART_COLORS.length],
  }));
}

export function computeExecutiveSummaryKPIs(
  transactions: Transaction[],
  _invoices: Invoice[] = [],
  stats?: {
    monthlyRevenue?: number;
    monthlyExpenses?: number;
    lastMonthRevenue?: number;
    lastMonthExpenses?: number;
    totalRevenue?: number;
  },
  referenceDate: Date = new Date(),
): ExecutiveKPIsSummary {
  let totalIncome = 0;
  let totalExpenses = 0;
  let transfersCount = 0;
  let transfersTotal = 0;

  const curYear = referenceDate.getFullYear();
  const curMonth = referenceDate.getMonth();
  const prevDate = new Date(curYear, curMonth - 1, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonth = prevDate.getMonth();

  let calcCurIncome = 0;
  let calcCurExpense = 0;
  let calcPrevIncome = 0;
  let calcPrevExpense = 0;

  for (const tx of filterValidTransactions(transactions)) {
    const amt = Number(tx.amount) || 0;
    const txType = String(tx.type || "").toLowerCase();

    if (
      txType === "transfer" ||
      txType === "transfer_in" ||
      txType === "transfer_out" ||
      (tx as any).isInternalTransfer
    ) {
      if (txType !== "transfer_in") {
        transfersCount += 1;
        transfersTotal += Math.abs(amt);
      }
      continue;
    }

    const d = parseSafeDate(tx.date || (tx as any).createdAt);
    const isCurMonth = d ? d.getFullYear() === curYear && d.getMonth() === curMonth : false;
    const isPrevMonth = d ? d.getFullYear() === prevYear && d.getMonth() === prevMonth : false;

    if (txType === "income" || txType === "receita") {
      totalIncome += amt;
      if (isCurMonth) calcCurIncome += amt;
      if (isPrevMonth) calcPrevIncome += amt;
    } else if (txType === "expense" || txType === "despesa") {
      totalExpenses += amt;
      if (isCurMonth) calcCurExpense += amt;
      if (isPrevMonth) calcPrevExpense += amt;
    }
  }

  const monthlyIncome = stats?.monthlyRevenue !== undefined ? Number(stats.monthlyRevenue) || 0 : calcCurIncome;
  const monthlyExpenses = stats?.monthlyExpenses !== undefined ? Number(stats.monthlyExpenses) || 0 : calcCurExpense;
  const lastIncome = stats?.lastMonthRevenue !== undefined ? Number(stats.lastMonthRevenue) || 0 : calcPrevIncome;
  const lastExpense = stats?.lastMonthExpenses !== undefined ? Number(stats.lastMonthExpenses) || 0 : calcPrevExpense;

  const effectiveTotalIncome = stats?.totalRevenue !== undefined ? Number(stats.totalRevenue) || 0 : totalIncome;
  const netBalance = effectiveTotalIncome - totalExpenses;
  const operatingMarginPct =
    effectiveTotalIncome > 0
      ? Math.round(((effectiveTotalIncome - totalExpenses) / effectiveTotalIncome) * 1000) / 10
      : 0;

  const incomeDeltaPct =
    lastIncome > 0 ? Math.round(((monthlyIncome - lastIncome) / lastIncome) * 1000) / 10 : null;
  const expenseDeltaPct =
    lastExpense > 0 ? Math.round(((monthlyExpenses - lastExpense) / lastExpense) * 1000) / 10 : null;

  const curMargin = monthlyIncome > 0 ? ((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100 : 0;
  const prevMargin = lastIncome > 0 ? ((lastIncome - lastExpense) / lastIncome) * 100 : null;
  const marginDeltaPts = prevMargin !== null ? Math.round((curMargin - prevMargin) * 10) / 10 : null;

  return {
    totalIncome: effectiveTotalIncome,
    totalExpenses,
    netBalance,
    operatingMarginPct,
    monthlyIncome,
    monthlyExpenses,
    monthlyNet: monthlyIncome - monthlyExpenses,
    incomeDeltaPct,
    expenseDeltaPct,
    marginDeltaPts,
    transfersCount,
    transfersTotal,
  };
}

export function computePaymentChannelSummaries(
  transactions: Transaction[],
): PaymentChannelSummary[] {
  const channels: Record<string, PaymentChannelSummary> = {
    express: {
      id: "express",
      label: "Multicaixa Express",
      accountId: "conta_empresarial",
      income: 0,
      expense: 0,
      net: 0,
      count: 0,
    },
    transferencia: {
      id: "transferencia",
      label: "Transferência Bancária",
      accountId: "conta_empresarial",
      income: 0,
      expense: 0,
      net: 0,
      count: 0,
    },
    tpa: {
      id: "tpa",
      label: "TPA / Cartão",
      accountId: "conta_empresarial",
      income: 0,
      expense: 0,
      net: 0,
      count: 0,
    },
    dinheiro: {
      id: "dinheiro",
      label: "Caixa / Numerário",
      accountId: "conta_gestao_operacional",
      income: 0,
      expense: 0,
      net: 0,
      count: 0,
    },
  };

  for (const tx of filterValidTransactions(transactions)) {
    const txType = String(tx.type || "").toLowerCase();
    if (
      txType === "transfer" ||
      txType === "transfer_in" ||
      txType === "transfer_out" ||
      (tx as any).isInternalTransfer
    ) {
      continue;
    }

    const method = String(tx.paymentMethod || "").toLowerCase();
    let targetKey: keyof typeof channels = "dinheiro";
    if (method.includes("express")) {
      targetKey = "express";
    } else if (method.includes("tpa") || method.includes("cart") || method.includes("multicaixa")) {
      targetKey = "tpa";
    } else if (method.includes("transfer") || method.includes("banco") || method.includes("dep")) {
      targetKey = "transferencia";
    } else if (tx.accountId === "conta_empresarial") {
      targetKey = "transferencia";
    }

    const amt = Math.abs(Number(tx.amount) || 0);
    channels[targetKey].count += 1;
    if (txType === "income" || txType === "receita") {
      channels[targetKey].income += amt;
      channels[targetKey].net += amt;
    } else if (txType === "expense" || txType === "despesa") {
      channels[targetKey].expense += amt;
      channels[targetKey].net -= amt;
    }
  }

  return Object.values(channels);
}

export function computeGoalsOverview(goals: FinancialGoal[]): GoalsOverviewSummary {
  const safeGoals = Array.isArray(goals) ? goals : [];
  const totalCurrent = safeGoals.reduce((sum, g) => sum + Math.max(0, Number(g.currentAmount) || 0), 0);
  const totalTarget = safeGoals.reduce((sum, g) => sum + Math.max(0, Number(g.targetAmount) || 0), 0);
  const completedCount = safeGoals.filter(
    (g) => (Number(g.targetAmount) || 0) > 0 && (Number(g.currentAmount) || 0) >= (Number(g.targetAmount) || 0),
  ).length;
  const overallPercentage =
    totalTarget > 0 ? Math.min(100, Math.round((totalCurrent / totalTarget) * 1000) / 10) : 0;

  return {
    totalCurrent,
    totalTarget,
    overallPercentage,
    completedCount,
    activeCount: safeGoals.length,
  };
}
