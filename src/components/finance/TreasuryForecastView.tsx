import React, { useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Landmark,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Wallet,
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
import { db } from "../../firebase";
import type {
  CashReconciliationSession,
  CostCenter,
  ExpenseBudget,
  FinancialAccount,
  Invoice,
  MaintenanceContract,
  Payroll,
  PurchaseOrder,
  ServiceOrder,
  Transaction,
  UserRole,
} from "../../types";
import {
  calculateAccountBalances,
  DEFAULT_ACCOUNTS,
  isTransactionReversal,
  isTransactionCancelledOrReversed,
  getReversedOriginalTransactionIds,
} from "../../lib/financialAccounts";
import { AMATEC_CHART_COLORS } from "../../lib/financeAnalytics";
import {
  computeConsolidatedCashflowStatement,
  computeTreasuryForecastHorizons,
  detectTreasurySmartAlerts,
  evaluateCostCenterBudgets,
} from "../../lib/treasuryForecast";
import { canPerformAction } from "../../utils/rbac";
import { Card } from "../../ui/Card";
import { ChartCard } from "../../ui/ChartCard";
import { KpiCard } from "../../ui/KpiCard";
import { PageHeader } from "../../ui/PageHeader";

const fmtKz = (v: number) => `Kz ${Math.round(Number(v) || 0).toLocaleString("pt-PT")}`;

const COST_CENTERS: CostCenter[] = [
  "Assistência Técnica",
  "Oficina",
  "Administrativo",
  "Comercial",
  "Logística",
  "Stock",
  "RH",
  "Filial",
  "Projeto",
];

interface TreasuryForecastViewProps {
  transactions: Transaction[];
  invoices: Invoice[];
  purchaseOrders?: PurchaseOrder[];
  payrolls?: Payroll[];
  maintenanceContracts?: MaintenanceContract[];
  orders?: ServiceOrder[];
  accounts?: FinancialAccount[];
  cashReconciliations?: CashReconciliationSession[];
  expenseBudgets?: ExpenseBudget[];
  bankBalance?: number;
  branchId?: string | null;
  currentUserRole?: UserRole | string;
  currentUserName?: string;
  onUpdateTransaction?: (id: string, updates: any) => Promise<void> | void;
}

export function TreasuryForecastView({
  transactions,
  invoices,
  purchaseOrders = [],
  payrolls = [],
  maintenanceContracts = [],
  orders = [],
  accounts = [],
  cashReconciliations = [],
  expenseBudgets = [],
  bankBalance = 0,
  branchId = null,
  currentUserRole,
  currentUserName = "Gestor",
  onUpdateTransaction,
}: TreasuryForecastViewProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<string>(() =>
    new Date().toISOString().slice(0, 7),
  );
  const [budgetCostCenter, setBudgetCostCenter] = useState<string>("Assistência Técnica");
  const [budgetAmount, setBudgetAmount] = useState<number>(300000);
  const [budgetThreshold, setBudgetThreshold] = useState<number>(150000);
  const [savingBudget, setSavingBudget] = useState(false);

  const canManageBudgets = canPerformAction(currentUserRole, "manage_budgets");
  const canApproveExpenses = canPerformAction(currentUserRole, "approve_expenses");

  const calculatedAccountBalances = useMemo(
    () => calculateAccountBalances(accounts.length > 0 ? accounts : DEFAULT_ACCOUNTS, transactions),
    [accounts, transactions],
  );

  const statement = useMemo(
    () =>
      computeConsolidatedCashflowStatement({
        transactions,
        invoices,
        purchaseOrders,
        payrolls,
        maintenanceContracts,
        orders,
        accounts,
        bankBalanceFallback: bankBalance,
        period: selectedPeriod,
      }),
    [
      transactions,
      invoices,
      purchaseOrders,
      payrolls,
      maintenanceContracts,
      orders,
      accounts,
      bankBalance,
      selectedPeriod,
    ],
  );

  const effectiveCashBalance = useMemo(() => {
    if (accounts.length > 0) {
      return accounts.reduce((s, a) => s + (Number(a.currentBalance) || 0), 0);
    }
    return bankBalance || statement.closingBalance;
  }, [accounts, bankBalance, statement.closingBalance]);

  const forecasts = useMemo(
    () =>
      computeTreasuryForecastHorizons({
        currentCashBalance: effectiveCashBalance,
        transactions,
        invoices,
        purchaseOrders,
        payrolls,
        maintenanceContracts,
        orders,
      }),
    [
      effectiveCashBalance,
      transactions,
      invoices,
      purchaseOrders,
      payrolls,
      maintenanceContracts,
      orders,
    ],
  );

  const budgetStatuses = useMemo(
    () => evaluateCostCenterBudgets(expenseBudgets, transactions, selectedPeriod),
    [expenseBudgets, transactions, selectedPeriod],
  );

  const alerts = useMemo(
    () =>
      detectTreasurySmartAlerts({
        forecasts,
        budgetStatuses,
        transactions,
        invoices,
        purchaseOrders,
        payrolls,
        accounts,
        cashReconciliations,
        calculatedAccountBalances,
      }),
    [
      forecasts,
      budgetStatuses,
      transactions,
      invoices,
      purchaseOrders,
      payrolls,
      accounts,
      cashReconciliations,
      calculatedAccountBalances,
    ],
  );

  const pendingApprovals = useMemo(() => {
    const reversedOriginalIds = getReversedOriginalTransactionIds(transactions);
    return transactions.filter(
      (t) =>
        !t.isTestData &&
        !t.isSimulated &&
        !isTransactionReversal(t) &&
        !isTransactionCancelledOrReversed(t, reversedOriginalIds) &&
        (t.type === "expense" || t.type === "despesa") &&
        (t.approvalStatus === "pending_approval" || t.status === "pending"),
    );
  }, [transactions]);

  const chartData = useMemo(
    () =>
      forecasts.map((f) => ({
        horizonte: f.label,
        Confirmado: Math.round(f.confirmedInflows),
        Previsto: Math.round(f.predictedInflows),
        Estimado: Math.round(f.estimatedInflows),
        Saidas: Math.round(f.totalExpectedOutflows),
        SaldoProjetado: Math.round(f.projectedClosingBalance),
      })),
    [forecasts],
  );

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageBudgets) return;
    if (budgetAmount <= 0) {
      toast.warning("Informe um teto orçamental superior a zero.");
      return;
    }
    setSavingBudget(true);
    try {
      const existing = expenseBudgets.find(
        (b) =>
          b.period === selectedPeriod &&
          String(b.costCenter).toLowerCase() === budgetCostCenter.toLowerCase(),
      );
      const now = new Date().toISOString();
      if (existing) {
        await updateDoc(doc(db, "expense_budgets", existing.id), {
          budgetAmount: Number(budgetAmount),
          approvalThreshold: Number(budgetThreshold) || 0,
          updatedAt: now,
        });
        toast.success(`Orçamento atualizado para ${budgetCostCenter} (${selectedPeriod}).`);
      } else {
        await addDoc(collection(db, "expense_budgets"), {
          companyId: "amatec",
          branchId: branchId || null,
          period: selectedPeriod,
          costCenter: budgetCostCenter,
          budgetAmount: Number(budgetAmount),
          approvalThreshold: Number(budgetThreshold) || 0,
          createdBy: currentUserName,
          createdAt: now,
          updatedAt: now,
        });
        toast.success(`Orçamento definido para ${budgetCostCenter} (${selectedPeriod}).`);
      }
    } catch (err) {
      console.error(err);
      toast.error("Erro ao guardar orçamento.");
    } finally {
      setSavingBudget(false);
    }
  };

  const handleDecision = async (tx: Transaction, decision: "approved" | "rejected") => {
    if (!canApproveExpenses || !onUpdateTransaction) return;
    try {
      await onUpdateTransaction(tx.id, {
        status: decision === "approved" ? "approved" : "rejected",
        approvalStatus: decision,
        approvedBy: currentUserName,
        approvedAt: new Date().toISOString(),
      });
      toast.success(
        decision === "approved"
          ? `Despesa aprovada: ${tx.description}`
          : `Despesa rejeitada: ${tx.description}`,
      );
    } catch (err) {
      console.error(err);
      toast.error("Erro ao processar aprovação da despesa.");
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <PageHeader
        icon={<Landmark className="text-indigo-500" size={20} />}
        title="Controlo de Tesouraria & Previsão Financeira"
        subtitle="Mapa consolidado de liquidez, projeção multi-horizonte (7–90 dias), orçamentos e alertas inteligentes"
        actions={
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase text-slate-400">Período:</span>
            <input
              type="month"
              value={selectedPeriod === "all" ? new Date().toISOString().slice(0, 7) : selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value || "all")}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
            />
          </div>
        }
      />

      {/* KPIs Consolidados */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <KpiCard
          title="Disponibilidade Atual"
          subtitle={`Saldo inicial período: ${fmtKz(statement.openingBalance)}`}
          value={fmtKz(effectiveCashBalance)}
          icon={<Wallet size={18} className="text-indigo-500" />}
        />
        <KpiCard
          title="Efetivamente Recebido"
          subtitle={`Saldo líquido período: ${fmtKz(statement.netRealizedCashflow)}`}
          value={fmtKz(statement.realizedInflows)}
          icon={<ArrowUpRight size={18} className="text-emerald-500" />}
        />
        <KpiCard
          title="A Receber (Confirmado)"
          subtitle={`Contratos prev.: ${fmtKz(statement.predictedContractReceivables)}`}
          value={fmtKz(statement.confirmedReceivables)}
          icon={<TrendingUp size={18} className="text-sky-500" />}
        />
        <KpiCard
          title="A Pagar (Compromissos)"
          subtitle={`Saídas realizadas: ${fmtKz(statement.realizedOutflows)}`}
          value={fmtKz(statement.confirmedPayables)}
          icon={<ArrowDownRight size={18} className="text-amber-500" />}
        />
      </div>

      {/* Smart Alerts */}
      {alerts.length > 0 && (
        <Card
          title={`Alertas Inteligentes de Tesouraria (${alerts.length})`}
          subtitle="Deteção automática de risco de caixa, desvios orçamentais, vencimentos e duplicações"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 tabular-nums">
            {alerts.map((al) => (
              <div
                key={al.id}
                className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                  al.severity === "critical"
                    ? "bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-900/50"
                    : al.severity === "warning"
                      ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50"
                      : "bg-sky-50/70 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900/50"
                }`}
              >
                <AlertTriangle
                  size={18}
                  className={
                    al.severity === "critical"
                      ? "text-red-600 shrink-0 mt-0.5"
                      : al.severity === "warning"
                        ? "text-amber-600 shrink-0 mt-0.5"
                        : "text-sky-600 shrink-0 mt-0.5"
                  }
                />
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900 dark:text-white">{al.title}</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    {al.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Previsão 7-90 dias */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <div className="xl:col-span-3">
          <Card
            title="Previsão de Caixa por Horizonte (7, 15, 30, 60 e 90 dias)"
            subtitle="Separação rigorosa entre receitas confirmadas, previstas (contratos), estimadas e saídas comprometidas"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-2.5 px-2">Horizonte</th>
                    <th className="py-2.5 px-2 text-right">Confirmado (In)</th>
                    <th className="py-2.5 px-2 text-right">Previsto (In)</th>
                    <th className="py-2.5 px-2 text-right">Estimado (In)</th>
                    <th className="py-2.5 px-2 text-right">Saídas Totais</th>
                    <th className="py-2.5 px-2 text-right">Saldo Projetado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {forecasts.map((f) => (
                    <tr key={f.horizonDays} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-2 font-bold flex items-center gap-1.5">
                        <CalendarClock size={14} className="text-indigo-500" />
                        <span>{f.label}</span>
                        <span className="text-[10px] text-slate-400 font-normal">({f.endDate})</span>
                      </td>
                      <td className="py-2.5 px-2 text-right text-emerald-600 font-semibold">
                        {fmtKz(f.confirmedInflows)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-sky-600 font-semibold">
                        {fmtKz(f.predictedInflows)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-500">
                        {fmtKz(f.estimatedInflows)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-red-500 font-semibold">
                        {fmtKz(f.totalExpectedOutflows)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-black ${
                          f.projectedClosingBalance < 0 ? "text-red-600" : "text-indigo-600 dark:text-indigo-400"
                        }`}
                      >
                        {fmtKz(f.projectedClosingBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="xl:col-span-2">
          <ChartCard id="treasury-forecast-chart" title="Projeção Entradas × Saídas" subtitle="Horizonte até 90 dias">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="horizonte" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: any) => fmtKz(Number(v))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Confirmado" stackId="in" fill={AMATEC_CHART_COLORS[2]} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Previsto" stackId="in" fill={AMATEC_CHART_COLORS[0]} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Estimado" stackId="in" fill={AMATEC_CHART_COLORS[3]} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Saidas" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      </div>

      {/* Orçamentos por Centro de Custo & Aprovações */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card
          title="Orçamentos por Centro de Custo"
          subtitle={`Execução real no período ${selectedPeriod} vs teto definido`}
        >
          {canManageBudgets && (
            <form onSubmit={handleSaveBudget} className="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-4 text-xs">
              <select
                value={budgetCostCenter}
                onChange={(e) => setBudgetCostCenter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                {COST_CENTERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(Number(e.target.value))}
                placeholder="Orçamento (Kz)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={budgetThreshold}
                onChange={(e) => setBudgetThreshold(Number(e.target.value))}
                placeholder="Limite aprovação (Kz)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 tabular-nums"
              />
              <button
                type="submit"
                disabled={savingBudget}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-brand-gradient text-white font-bold"
              >
                <Plus size={14} /> Definir
              </button>
            </form>
          )}

          <div className="space-y-2.5 text-xs tabular-nums">
            {budgetStatuses.map((bs) => (
              <div
                key={bs.budget.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700/60 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {bs.budget.costCenter}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-black ${
                        bs.status === "exceeded"
                          ? "text-red-600"
                          : bs.status === "warning"
                            ? "text-amber-600"
                            : "text-emerald-600"
                      }`}
                    >
                      {bs.utilizationPct}% ({fmtKz(bs.actualSpent)} / {fmtKz(bs.budget.budgetAmount)})
                    </span>
                    {canManageBudgets && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, "expense_budgets", bs.budget.id));
                          toast.info("Orçamento removido.");
                        }}
                        className="text-slate-400 hover:text-red-500"
                        title="Remover orçamento"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full ${
                      bs.status === "exceeded"
                        ? "bg-red-500"
                        : bs.status === "warning"
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(100, bs.utilizationPct)}%` }}
                  />
                </div>
              </div>
            ))}
            {budgetStatuses.length === 0 && (
              <p className="py-6 text-center text-slate-400">
                Nenhum orçamento configurado para {selectedPeriod}.
              </p>
            )}
          </div>
        </Card>

        <Card
          title={`Aprovação de Despesas (${pendingApprovals.length})`}
          subtitle="Despesas acima do limite ou pendentes aguardando autorização financeira"
        >
          <div className="space-y-2 text-xs tabular-nums max-h-72 overflow-y-auto">
            {pendingApprovals.map((tx) => (
              <div
                key={tx.id}
                className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white truncate">
                    {tx.description}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {tx.date} • {tx.costCenter || tx.category} • {fmtKz(Math.abs(tx.amount))}
                  </p>
                </div>
                {canApproveExpenses && onUpdateTransaction ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDecision(tx, "approved")}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1"
                    >
                      <CheckCircle2 size={13} /> Aprovar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(tx, "rejected")}
                      className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-900/30 text-red-600 font-bold"
                    >
                      Recusar
                    </button>
                  </div>
                ) : (
                  <span className="text-[10px] font-bold uppercase text-amber-600">
                    Aguardando
                  </span>
                )}
              </div>
            ))}
            {pendingApprovals.length === 0 && (
              <p className="py-8 text-center text-slate-400 flex items-center justify-center gap-2">
                <ShieldCheck size={16} /> Nenhuma despesa pendente de aprovação.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
