import type {
  CashReconciliationSession,
  ExpenseBudget,
  FinancialAccount,
  Invoice,
  MaintenanceContract,
  Payroll,
  PurchaseOrder,
  ServiceOrder,
  Transaction,
} from "../types";
import { filterValidTransactions } from "./financialAccounts";
import { safeStringDate } from "./utils";

export type ForecastHorizonDays = 7 | 15 | 30 | 60 | 90;

export interface ConsolidatedCashflowStatement {
  period: string;
  openingBalance: number;
  realizedInflows: number; // efetivamente recebido no período
  realizedOutflows: number; // efetivamente pago no período
  netRealizedCashflow: number;
  closingBalance: number;
  efetivamenteRecebidoTotal: number;
  confirmedReceivables: number; // Faturas emitidas por receber
  confirmedPayables: number; // Compras/folhas/despesas pendentes confirmadas
  predictedContractReceivables: number; // Contratos de manutenção ativos
  estimatedOSReceivables: number; // OS em curso aprovadas ainda não faturadas
}

export interface HorizonForecastBucket {
  horizonDays: ForecastHorizonDays;
  label: string;
  endDate: string;
  startingBalance: number;
  efetivamenteRecebidoInPeriod: number;
  confirmedInflows: number; // Faturas emitidas com vencimento até horizonte (ou já vencidas por cobrar)
  predictedInflows: number; // Contratos de manutenção recorrentes previstos
  estimatedInflows: number; // Estimativa por histórico real / OS aprovadas em curso
  totalExpectedInflows: number;
  confirmedOutflows: number; // Encomendas pendentes + folhas/despesas pendentes
  predictedOutflows: number; // Folha mensal prevista / custos fixos recorrentes reais
  estimatedOutflows: number; // Estimativa por média histórica real (0 se sem histórico)
  totalExpectedOutflows: number;
  netProjectedDelta: number;
  projectedClosingBalance: number;
}

export interface CostCenterBudgetStatus {
  budget: ExpenseBudget;
  actualSpent: number;
  remaining: number;
  utilizationPct: number;
  status: "ok" | "warning" | "exceeded";
}

export type TreasuryAlertType =
  | "negative_projected_cash"
  | "budget_exceeded"
  | "overdue_receivable"
  | "upcoming_payable"
  | "duplicate_transaction"
  | "bank_reconciliation_divergence"
  | "abnormal_revenue_drop";

export interface TreasurySmartAlert {
  id: string;
  type: TreasuryAlertType;
  severity: "info" | "warning" | "critical";
  title: string;
  description: string;
  amount?: number;
  dueDate?: string;
}

const isRealRecord = (r: any): boolean =>
  Boolean(r) && r?.isTestData !== true && r?.isSimulated !== true;

const isInternalTransferTx = (tx: Transaction): boolean => {
  const t = String(tx.type || "").toLowerCase();
  return Boolean(tx.isInternalTransfer) || t === "transfer_in" || t === "transfer_out";
};

const isRealInvoice = (inv: Invoice): boolean => {
  if (!isRealRecord(inv)) return false;
  const docType = String(inv.type || inv.invoiceType || (inv as any).documentType || "").toLowerCase();
  const invNo = String((inv as any).invoiceNo || inv.invoiceNumber || "").toLowerCase();
  if (docType.includes("proforma") || docType.includes("pro forma") || docType === "fp" || docType === "pp") return false;
  if (
    docType === "nc" ||
    docType.includes("nota de crédito") ||
    docType.includes("nota de credito") ||
    docType === "ci" ||
    docType.includes("cancelamento interno") ||
    invNo.startsWith("nc ") ||
    invNo.startsWith("ci ")
  ) {
    return false;
  }
  const st = String(inv.status || "").toLowerCase();
  if (st === "anulado" || st === "cancelado" || st === "convertida" || st === "rascunho") {
    return false;
  }
  return true;
};

const addDaysIso = (baseIso: string, days: number): string => {
  const [y, m, d] = baseIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
};

const getInvoiceOpenBalance = (inv: Invoice): number => {
  if (!isRealInvoice(inv)) return 0;
  const st = String(inv.status || "").toLowerCase();
  if (st === "pago" || st === "paid") return 0;
  const total = Number(inv.totalAmount ?? inv.netTotal ?? 0) || 0;
  if (inv.remainingBalance !== undefined && inv.remainingBalance !== null) {
    return Math.max(0, Number(inv.remainingBalance) || 0);
  }
  const paid = Math.max(0, Number(inv.paidAmount) || 0);
  return Math.max(0, total - paid);
};

export function computeConsolidatedCashflowStatement(params: {
  transactions: Transaction[];
  invoices?: Invoice[];
  purchaseOrders?: PurchaseOrder[];
  payrolls?: Payroll[];
  maintenanceContracts?: MaintenanceContract[];
  orders?: ServiceOrder[];
  accounts?: FinancialAccount[];
  bankBalanceFallback?: number;
  period?: string; // YYYY-MM or 'all'
}): ConsolidatedCashflowStatement {
  const {
    transactions = [],
    invoices = [],
    purchaseOrders = [],
    payrolls = [],
    maintenanceContracts = [],
    orders = [],
    accounts = [],
    bankBalanceFallback = 0,
    period = "all",
  } = params;

  const validTxs = filterValidTransactions(transactions).filter((t) => isRealRecord(t));

  // Opening balance from accounts if provided, else derive from bankBalanceFallback
  const accountsOpening = accounts.reduce((s, a) => s + (Number(a.openingBalance) || 0), 0);
  const accountsCurrent = accounts.reduce((s, a) => s + (Number(a.currentBalance) || 0), 0);

  let priorNet = 0;
  let realizedInflows = 0;
  let realizedOutflows = 0;
  let totalAllTimeNet = 0;

  for (const tx of validTxs) {
    if (isInternalTransferTx(tx)) continue;
    const txDate = safeStringDate(tx.date || (tx as any).createdAt).slice(0, 10);
    const txPeriod = txDate.slice(0, 7);
    const amt = Math.abs(Number(tx.amount) || 0);
    const tType = String(tx.type || "").toLowerCase();
    const isIn = tType === "income" || tType === "receita";
    const isOut = tType === "expense" || tType === "despesa";

    if (isIn) totalAllTimeNet += amt;
    if (isOut) totalAllTimeNet -= amt;

    if (period === "all" || txPeriod === period) {
      if (isIn) realizedInflows += amt;
      if (isOut) realizedOutflows += amt;
    } else if (period !== "all" && txPeriod && txPeriod < period) {
      if (isIn) priorNet += amt;
      if (isOut) priorNet -= amt;
    }
  }

  // Paid payrolls that do not have an explicit transaction counterpart
  const txPayrollRefs = new Set(
    validTxs
      .filter((t) => t.sourceType === "payable" && t.sourceId)
      .map((t) => t.sourceId),
  );

  for (const p of payrolls.filter((x) => isRealRecord(x))) {
    if (txPayrollRefs.has(p.id)) continue;
    if (!p.transactionId) continue;
    const pDate = safeStringDate(p.createdAt).slice(0, 10);
    const pPeriod = (p.month || pDate).slice(0, 7);
    const netSal = Math.max(0, Number(p.netSalary) || 0);
    totalAllTimeNet -= netSal;
    if (period === "all" || pPeriod === period) {
      realizedOutflows += netSal;
    } else if (period !== "all" && pPeriod && pPeriod < period) {
      priorNet -= netSal;
    }
  }

  const baseOpening =
    accounts.length > 0
      ? accountsOpening
      : bankBalanceFallback - totalAllTimeNet;
  const openingBalance = period === "all" ? baseOpening : baseOpening + priorNet;
  const netRealizedCashflow = realizedInflows - realizedOutflows;
  const closingBalance =
    accounts.length > 0 && period === "all" && accountsCurrent !== 0
      ? accountsCurrent
      : openingBalance + netRealizedCashflow;

  const confirmedReceivables = invoices
    .filter(isRealInvoice)
    .reduce((sum, inv) => sum + getInvoiceOpenBalance(inv), 0);

  const pendingPOs = purchaseOrders
    .filter((po) => isRealRecord(po) && po.status === "pending")
    .reduce((sum, po) => sum + Math.max(0, Number(po.totalAmount) || 0), 0);

  const pendingPayrolls = payrolls
    .filter((p) => isRealRecord(p) && !p.transactionId)
    .reduce((sum, p) => sum + Math.max(0, Number(p.netSalary) || 0), 0);

  const pendingExpenseTxs = transactions
    .filter(
      (t) =>
        isRealRecord(t) &&
        !isInternalTransferTx(t) &&
        (t.status === "pending" || t.approvalStatus === "pending_approval") &&
        (t.type === "expense" || t.type === "despesa"),
    )
    .reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0);

  const confirmedPayables = pendingPOs + pendingPayrolls + pendingExpenseTxs;

  const predictedContractReceivables = maintenanceContracts
    .filter((c) => isRealRecord(c) && c.status === "active")
    .reduce((sum, c) => sum + Math.max(0, Number(c.monthlyValue) || 0), 0);

  const invoicedOsIds = new Set(
    invoices
      .filter(isRealInvoice)
      .map((i) => i.serviceOrderId || i.osId)
      .filter(Boolean),
  );

  const estimatedOSReceivables = orders
    .filter(
      (o) =>
        isRealRecord(o) &&
        !invoicedOsIds.has(o.id) &&
        ["aprovacao", "aprovado", "reparacao", "teste"].includes(String(o.status || "")),
    )
    .reduce((sum, o) => sum + Math.max(0, Number(o.priceCharged || o.total) || 0), 0);

  return {
    period,
    openingBalance,
    realizedInflows,
    realizedOutflows,
    netRealizedCashflow,
    closingBalance,
    efetivamenteRecebidoTotal: realizedInflows,
    confirmedReceivables,
    confirmedPayables,
    predictedContractReceivables,
    estimatedOSReceivables,
  };
}

export function computeTreasuryForecastHorizons(params: {
  currentCashBalance: number;
  transactions: Transaction[];
  invoices?: Invoice[];
  purchaseOrders?: PurchaseOrder[];
  payrolls?: Payroll[];
  maintenanceContracts?: MaintenanceContract[];
  orders?: ServiceOrder[];
  referenceDateStr?: string;
}): HorizonForecastBucket[] {
  const {
    currentCashBalance,
    transactions = [],
    invoices = [],
    purchaseOrders = [],
    payrolls = [],
    maintenanceContracts = [],
    orders = [],
    referenceDateStr = new Date().toISOString().slice(0, 10),
  } = params;

  const today = referenceDateStr.slice(0, 10);
  const horizons: ForecastHorizonDays[] = [7, 15, 30, 60, 90];

  // Historical 90-day daily average ONLY from real valid transactions (0 if no history)
  const validTxs = filterValidTransactions(transactions).filter((t) => isRealRecord(t) && !isInternalTransferTx(t));
  const lookbackStart = addDaysIso(today, -90);
  let histIncome90 = 0;
  let histExpense90 = 0;
  let receivedLast30 = 0;
  const lookback30Start = addDaysIso(today, -30);

  for (const tx of validTxs) {
    const d = safeStringDate(tx.date || (tx as any).createdAt).slice(0, 10);
    if (!d || d > today) continue;
    const amt = Math.abs(Number(tx.amount) || 0);
    const tType = String(tx.type || "").toLowerCase();
    if (d >= lookbackStart) {
      if (tType === "income" || tType === "receita") histIncome90 += amt;
      if (tType === "expense" || tType === "despesa") histExpense90 += amt;
    }
    if (d >= lookback30Start) {
      if (tType === "income" || tType === "receita") receivedLast30 += amt;
    }
  }

  // Subtract already-invoiced average from historical estimate to avoid double-counting confirmed invoices
  const avgDailyNonInvoicedIncome = Math.max(0, histIncome90 / 90) * 0.25;
  const avgDailyVariableExpense = Math.max(0, histExpense90 / 90) * 0.35;

  const invoicedOsIds = new Set(
    invoices
      .filter(isRealInvoice)
      .map((i) => i.serviceOrderId || i.osId)
      .filter(Boolean),
  );
  const activeApprovedOSValue = orders
    .filter(
      (o) =>
        isRealRecord(o) &&
        !invoicedOsIds.has(o.id) &&
        ["aprovacao", "aprovado", "reparacao", "teste"].includes(String(o.status || "")),
    )
    .reduce((sum, o) => sum + Math.max(0, Number(o.priceCharged || o.total) || 0), 0);

  return horizons.map((days) => {
    const endDate = addDaysIso(today, days);

    // 1. Confirmed inflows: unpaid issued invoices due on or before endDate (including overdue collectibles)
    const confirmedInflows = invoices.filter(isRealInvoice).reduce((sum, inv) => {
      const open = getInvoiceOpenBalance(inv);
      if (open <= 0) return sum;
      const due = safeStringDate(inv.dueDate || inv.date).slice(0, 10);
      if (!due || due <= endDate) return sum + open;
      return sum;
    }, 0);

    // 2. Predicted inflows: active maintenance contracts billing cycles falling within [today, endDate]
    const predictedInflows = maintenanceContracts
      .filter((c) => isRealRecord(c) && c.status === "active")
      .reduce((sum, c) => {
        const fee = Math.max(0, Number(c.monthlyValue) || 0);
        if (fee <= 0) return sum;
        const startIso = safeStringDate(c.startDate).slice(0, 10);
        const endIso = safeStringDate(c.endDate).slice(0, 10);
        if (endIso && endIso < today) return sum;
        if (!startIso || startIso <= endDate) {
          const monthsInHorizon = Math.floor(days / 30);
          return sum + fee * monthsInHorizon;
        }
        return sum;
      }, 0);

    // 3. Estimated inflows: active approved OS expected within 30d + historical baseline
    const osEst = days >= 15 ? activeApprovedOSValue : activeApprovedOSValue * 0.5;
    const estimatedInflows = Math.round(osEst + avgDailyNonInvoicedIncome * days);

    // 4. Confirmed outflows: pending purchase orders + pending payrolls + pending expense transactions
    const poOut = purchaseOrders
      .filter((po) => isRealRecord(po) && po.status === "pending")
      .reduce((sum, po) => {
        const d = safeStringDate(po.date || po.createdAt).slice(0, 10);
        if (!d || d <= endDate) return sum + Math.max(0, Number(po.totalAmount) || 0);
        return sum;
      }, 0);

    const payrollOut = payrolls
      .filter((p) => isRealRecord(p) && !p.transactionId)
      .reduce((sum, p) => sum + Math.max(0, Number(p.netSalary) || 0), 0);

    const pendingTxOut = transactions
      .filter(
        (t) =>
          isRealRecord(t) &&
          !isInternalTransferTx(t) &&
          (t.status === "pending" || t.approvalStatus === "pending_approval") &&
          (t.type === "expense" || t.type === "despesa"),
      )
      .reduce((sum, t) => {
        const d = safeStringDate(t.date).slice(0, 10);
        if (!d || d <= endDate) return sum + Math.abs(Number(t.amount) || 0);
        return sum;
      }, 0);

    const confirmedOutflows = poOut + payrollOut + pendingTxOut;

    // 5. Predicted outflows: monthly recurring payroll estimate for >30d horizons (from real paid payrolls)
    const latestMonthlyPayroll = payrolls
      .filter((p) => isRealRecord(p) && Boolean(p.transactionId))
      .reduce((maxMonth, p) => {
        const m = String(p.month || "").slice(0, 7);
        return m > maxMonth ? m : maxMonth;
      }, "");
    const monthlyPayrollBaseline = latestMonthlyPayroll
      ? payrolls
          .filter((p) => isRealRecord(p) && String(p.month || "").slice(0, 7) === latestMonthlyPayroll)
          .reduce((s, p) => s + Math.max(0, Number(p.netSalary) || 0), 0)
      : 0;

    const futurePayrollCycles = Math.max(0, Math.floor(days / 30) - (payrollOut > 0 ? 1 : 0));
    const predictedOutflows = monthlyPayrollBaseline * futurePayrollCycles;

    const estimatedOutflows = Math.round(avgDailyVariableExpense * days);

    const totalExpectedInflows = confirmedInflows + predictedInflows + estimatedInflows;
    const totalExpectedOutflows = confirmedOutflows + predictedOutflows + estimatedOutflows;
    const netProjectedDelta = totalExpectedInflows - totalExpectedOutflows;

    return {
      horizonDays: days,
      label: `${days} dias`,
      endDate,
      startingBalance: currentCashBalance,
      efetivamenteRecebidoInPeriod: receivedLast30,
      confirmedInflows,
      predictedInflows,
      estimatedInflows,
      totalExpectedInflows,
      confirmedOutflows,
      predictedOutflows,
      estimatedOutflows,
      totalExpectedOutflows,
      netProjectedDelta,
      projectedClosingBalance: currentCashBalance + netProjectedDelta,
    };
  });
}

export function evaluateCostCenterBudgets(
  budgets: ExpenseBudget[],
  transactions: Transaction[],
  period: string,
): CostCenterBudgetStatus[] {
  const validExpenses = filterValidTransactions(transactions).filter((t) =>
      isRealRecord(t) &&
      !isInternalTransferTx(t) &&
      (t.type === "expense" || t.type === "despesa") &&
      (!period || period === "all" || safeStringDate(t.date).startsWith(period)),
  );

  return budgets
    .filter((b) => isRealRecord(b) && (!period || period === "all" || b.period === period))
    .map((budget) => {
      const actualSpent = validExpenses
        .filter((t) => {
          const ccMatch =
            String(t.costCenter || "").trim().toLowerCase() ===
            String(budget.costCenter || "").trim().toLowerCase();
          if (!ccMatch) return false;
          if (budget.category) {
            return (
              String(t.category || "").trim().toLowerCase() ===
              String(budget.category || "").trim().toLowerCase()
            );
          }
          return true;
        })
        .reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0);

      const budgetAmt = Math.max(0, Number(budget.budgetAmount) || 0);
      const remaining = budgetAmt - actualSpent;
      const utilizationPct =
        budgetAmt > 0 ? Math.round((actualSpent / budgetAmt) * 1000) / 10 : actualSpent > 0 ? 100 : 0;

      const status: CostCenterBudgetStatus["status"] =
        actualSpent > budgetAmt ? "exceeded" : utilizationPct >= 85 ? "warning" : "ok";

      return {
        budget,
        actualSpent,
        remaining,
        utilizationPct,
        status,
      };
    });
}

export function checkExpenseApprovalRequirement(params: {
  amount: number;
  costCenter?: string;
  budgets?: ExpenseBudget[];
  defaultThreshold?: number;
}): { requiresApproval: boolean; thresholdUsed: number; reason?: string } {
  const amt = Math.abs(Number(params.amount) || 0);
  const matchingBudget = (params.budgets || []).find(
    (b) =>
      isRealRecord(b) &&
      params.costCenter &&
      String(b.costCenter || "").toLowerCase() === String(params.costCenter).toLowerCase() &&
      Number(b.approvalThreshold) > 0,
  );

  const thresholdUsed = Number(matchingBudget?.approvalThreshold || params.defaultThreshold || 250000);
  if (amt >= thresholdUsed) {
    return {
      requiresApproval: true,
      thresholdUsed,
      reason: `Despesa de Kz ${amt.toLocaleString("pt-PT")} atinge/ultrapassa o limite de aprovação (${thresholdUsed.toLocaleString("pt-PT")} Kz).`,
    };
  }
  return { requiresApproval: false, thresholdUsed };
}

export function guardConfirmedMovementMutation(tx: Pick<Transaction, "status" | "isLockedForAudit" | "isReversal">): {
  allowedDirectMutation: boolean;
  reason?: string;
} {
  if (tx.isLockedForAudit) {
    return {
      allowedDirectMutation: false,
      reason: "Movimento bloqueado por fecho/auditoria de caixa. Utilize um estorno rastreável.",
    };
  }
  if (tx.status === "completed" || tx.status === "approved") {
    return {
      allowedDirectMutation: false,
      reason: "Movimentos financeiros confirmados são imutáveis. Registe um ajuste/estorno rastreável.",
    };
  }
  return { allowedDirectMutation: true };
}

export function createReversalTransactionPayload(
  original: Transaction,
  reason: string,
  userName: string,
): Omit<Transaction, "id"> {
  const amt = Math.abs(Number(original.amount) || 0);
  const invertedType: Transaction["type"] =
    original.type === "income" || original.type === "receita" ? "expense" : "income";
  return {
    branchId: original.branchId,
    type: invertedType,
    amount: amt,
    date: new Date().toISOString().slice(0, 10),
    description: `[ESTORNO] ${original.description} — Motivo: ${reason}`,
    category: original.category || "Ajuste / Estorno",
    costCenter: original.costCenter,
    paymentMethod: original.paymentMethod,
    accountId: original.accountId,
    status: "completed",
    isReversal: true,
    isIvaDeductible: false,
    reversesTransactionId: original.id,
    responsibleUserName: userName,
    notes: reason,
  };
}

export function detectTreasurySmartAlerts(params: {
  forecasts: HorizonForecastBucket[];
  budgetStatuses: CostCenterBudgetStatus[];
  transactions: Transaction[];
  invoices: Invoice[];
  purchaseOrders?: PurchaseOrder[];
  payrolls?: Payroll[];
  accounts?: FinancialAccount[];
  cashReconciliations?: CashReconciliationSession[];
  calculatedAccountBalances?: Record<string, { balance: number }>;
  referenceDateStr?: string;
}): TreasurySmartAlert[] {
  const {
    forecasts,
    budgetStatuses,
    transactions,
    invoices,
    purchaseOrders = [],
    payrolls = [],
    accounts = [],
    cashReconciliations = [],
    calculatedAccountBalances,
    referenceDateStr = new Date().toISOString().slice(0, 10),
  } = params;

  const today = referenceDateStr.slice(0, 10);
  const alerts: TreasurySmartAlert[] = [];

  // 1. Projected negative cash
  const negativeHorizon = forecasts.find((f) => f.projectedClosingBalance < 0);
  if (negativeHorizon) {
    alerts.push({
      id: `neg_cash_${negativeHorizon.horizonDays}`,
      type: "negative_projected_cash",
      severity: "critical",
      title: `Caixa projetado negativo no horizonte de ${negativeHorizon.label}`,
      description: `Saldo projetado de Kz ${Math.round(negativeHorizon.projectedClosingBalance).toLocaleString("pt-PT")} até ${negativeHorizon.endDate}.`,
      amount: negativeHorizon.projectedClosingBalance,
      dueDate: negativeHorizon.endDate,
    });
  }

  // 2. Budget exceeded or near limit
  for (const bs of budgetStatuses) {
    if (bs.status === "exceeded") {
      alerts.push({
        id: `budget_exc_${bs.budget.id}`,
        type: "budget_exceeded",
        severity: "critical",
        title: `Orçamento ultrapassado: ${bs.budget.costCenter}`,
        description: `Gasto real de Kz ${Math.round(bs.actualSpent).toLocaleString("pt-PT")} face ao teto de Kz ${Math.round(bs.budget.budgetAmount).toLocaleString("pt-PT")} (${bs.utilizationPct}%).`,
        amount: bs.actualSpent - bs.budget.budgetAmount,
      });
    } else if (bs.status === "warning") {
      alerts.push({
        id: `budget_warn_${bs.budget.id}`,
        type: "budget_exceeded",
        severity: "warning",
        title: `Orçamento próximo do limite: ${bs.budget.costCenter}`,
        description: `Utilização em ${bs.utilizationPct}% (${Math.round(bs.actualSpent).toLocaleString("pt-PT")} / ${Math.round(bs.budget.budgetAmount).toLocaleString("pt-PT")} Kz).`,
        amount: bs.remaining,
      });
    }
  }

  // 3. Overdue receivables
  const overdueInvoices = invoices.filter((inv) => {
    const open = getInvoiceOpenBalance(inv);
    if (open <= 0) return false;
    const due = safeStringDate(inv.dueDate || inv.date).slice(0, 10);
    return Boolean(due) && due < today;
  });
  if (overdueInvoices.length > 0) {
    const totalOverdue = overdueInvoices.reduce((s, i) => s + getInvoiceOpenBalance(i), 0);
    alerts.push({
      id: "overdue_receivables",
      type: "overdue_receivable",
      severity: "warning",
      title: `${overdueInvoices.length} recebimento(s) vencido(s)`,
      description: `Faturas emitidas vencidas por cobrar totalizam Kz ${Math.round(totalOverdue).toLocaleString("pt-PT")}.`,
      amount: totalOverdue,
    });
  }

  // 4. Upcoming payables (pending POs + unpaid payrolls)
  const pendingPayablesTotal =
    purchaseOrders
      .filter((po) => isRealRecord(po) && po.status === "pending")
      .reduce((s, po) => s + Math.max(0, Number(po.totalAmount) || 0), 0) +
    payrolls
      .filter((p) => isRealRecord(p) && !p.transactionId)
      .reduce((s, p) => s + Math.max(0, Number(p.netSalary) || 0), 0);

  if (pendingPayablesTotal > 0) {
    alerts.push({
      id: "upcoming_payables",
      type: "upcoming_payable",
      severity: "info",
      title: "Compromissos de pagamento pendentes",
      description: `Compras a fornecedores e folhas salariais por liquidar somam Kz ${Math.round(pendingPayablesTotal).toLocaleString("pt-PT")}.`,
      amount: pendingPayablesTotal,
    });
  }

  // 5. Duplicate transactions
  const seenKeys = new Map<string, Transaction[]>();
  const validRealTxs = filterValidTransactions(transactions).filter(
    (t) => isRealRecord(t) && !isInternalTransferTx(t),
  );
  validRealTxs.forEach((t) => {
      const key = `${t.type}|${safeStringDate(t.date).slice(0, 10)}|${Math.round(Math.abs(Number(t.amount) || 0))}|${String(t.description || "").trim().toLowerCase()}`;
      const arr = seenKeys.get(key) || [];
      arr.push(t);
      seenKeys.set(key, arr);
    });

  for (const [k, group] of seenKeys.entries()) {
    if (group.length > 1) {
      alerts.push({
        id: `dup_tx_${k.slice(0, 24)}`,
        type: "duplicate_transaction",
        severity: "warning",
        title: `Possível transação duplicada (${group.length}x)`,
        description: `${group[0].description} em ${safeStringDate(group[0].date).slice(0, 10)} no valor de Kz ${Math.round(Math.abs(Number(group[0].amount) || 0)).toLocaleString("pt-PT")}.`,
        amount: Math.abs(Number(group[0].amount) || 0),
        dueDate: safeStringDate(group[0].date).slice(0, 10),
      });
    }
  }

  // 6. Bank reconciliation divergence
  if (calculatedAccountBalances && accounts.length > 0) {
    for (const acc of accounts) {
      const ledger = calculatedAccountBalances[acc.id]?.balance;
      if (ledger === undefined) continue;
      const diff = (Number(acc.currentBalance) || 0) - ledger;
      if (Math.abs(diff) > 1) {
        alerts.push({
          id: `bank_div_${acc.id}`,
          type: "bank_reconciliation_divergence",
          severity: "critical",
          title: `Divergência de conciliação na conta ${acc.name}`,
          description: `Saldo registado difere em Kz ${Math.round(diff).toLocaleString("pt-PT")} face ao razão de movimentos.`,
          amount: diff,
        });
      }
    }
  }
  cashReconciliations
    .filter((r) => isRealRecord(r) && Math.abs(Number(r.difference) || 0) > 1 && r.status !== "adjusted")
    .forEach((r) => {
      alerts.push({
        id: `cash_rec_div_${r.id}`,
        type: "bank_reconciliation_divergence",
        severity: "warning",
        title: `Quebra/Divergência no fecho ${r.sessionCode}`,
        description: `Diferença de Kz ${Math.round(r.difference).toLocaleString("pt-PT")} no fecho de ${r.closingDate}.`,
        amount: r.difference,
        dueDate: r.closingDate,
      });
    });

  // 7. Abnormal revenue drop (>= 35% drop in last 30d vs prior 30d, only if prior > 0)
  const curStart = addDaysIso(today, -30);
  const prevStart = addDaysIso(today, -60);
  let curRev = 0;
  let prevRev = 0;
  for (const t of validRealTxs) {
    const tType = String(t.type || "").toLowerCase();
    if (tType !== "income" && tType !== "receita") continue;
    const d = safeStringDate(t.date).slice(0, 10);
    if (!d || d > today) continue;
    if (d > curStart) curRev += Math.abs(Number(t.amount) || 0);
    else if (d >= prevStart && d <= curStart) prevRev += Math.abs(Number(t.amount) || 0);
  }
  if (prevRev > 0) {
    const dropPct = ((prevRev - curRev) / prevRev) * 100;
    if (dropPct >= 35) {
      alerts.push({
        id: "abnormal_rev_drop",
        type: "abnormal_revenue_drop",
        severity: "warning",
        title: `Queda anormal de receita (${Math.round(dropPct)}%)`,
        description: `Receita dos últimos 30 dias (Kz ${Math.round(curRev).toLocaleString("pt-PT")}) caiu ${Math.round(dropPct)}% face aos 30 dias anteriores (Kz ${Math.round(prevRev).toLocaleString("pt-PT")}).`,
        amount: prevRev - curRev,
      });
    }
  }

  return alerts;
}
