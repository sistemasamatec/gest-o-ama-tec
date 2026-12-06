import { describe, expect, it } from "vitest";
import {
  checkExpenseApprovalRequirement,
  computeConsolidatedCashflowStatement,
  computeTreasuryForecastHorizons,
  createReversalTransactionPayload,
  detectTreasurySmartAlerts,
  evaluateCostCenterBudgets,
  guardConfirmedMovementMutation,
} from "../treasuryForecast";
import type {
  ExpenseBudget,
  FinancialAccount,
  Invoice,
  MaintenanceContract,
  PurchaseOrder,
  Transaction,
} from "../../types";

const makeInvoice = (overrides: Partial<Invoice>): Invoice => ({
  id: "inv-base",
  clientId: "c1",
  clientName: "Cliente A",
  date: "2026-12-01",
  dueDate: "2026-12-10",
  status: "emitido",
  type: "FT",
  subtotal: 80000,
  taxAmount: 0,
  discountAmount: 0,
  retentionAmount: 0,
  stampTaxAmount: 0,
  totalAmount: 80000,
  netTotal: 80000,
  items: [],
  invoiceType: "Fatura final",
  invoiceNo: "FT 2026/1",
  systemEntryDate: "2026-12-01T10:00:00Z",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
  ...overrides,
});

describe("treasuryForecast — Pilar 4", () => {
  it("computes consolidated cashflow excluding internal transfers, simulated records, proformas, and annulled invoices", () => {
    const accounts: FinancialAccount[] = [
      {
        id: "conta_empresarial",
        name: "Conta Empresarial",
        type: "empresarial",
        currency: "AOA",
        status: "active",
        openingBalance: 100000,
        currentBalance: 180000,
        isInternal: false,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: "tx1",
        type: "income",
        description: "Reparação Servidor",
        amount: 120000,
        date: "2026-12-01",
        category: "Serviços",
        status: "completed",
      },
      {
        id: "tx2",
        type: "expense",
        description: "Peça fornecedor",
        amount: 40000,
        date: "2026-12-02",
        category: "Material",
        costCenter: "Assistência Técnica",
        status: "completed",
      },
      {
        id: "tx-trf",
        type: "transfer_out",
        description: "Transferência interna",
        amount: -50000,
        date: "2026-12-02",
        category: "Transferência Interna",
        isInternalTransfer: true,
        status: "completed",
      },
      {
        id: "tx-sim",
        type: "income",
        description: "Fake",
        amount: 999999,
        date: "2026-12-02",
        category: "Serviços",
        isSimulated: true,
        status: "completed",
      },
    ];

    const invoices: Invoice[] = [
      makeInvoice({
        id: "inv-open",
        status: "emitido",
        totalAmount: 80000,
        netTotal: 80000,
        paidAmount: 20000,
        remainingBalance: 60000,
      }),
      makeInvoice({
        id: "inv-prof",
        type: "Proforma",
        totalAmount: 500000,
        netTotal: 500000,
      }),
      makeInvoice({
        id: "inv-ann",
        status: "anulado",
        totalAmount: 300000,
        netTotal: 300000,
      }),
    ];

    const purchaseOrders: PurchaseOrder[] = [
      {
        id: "po1",
        supplierId: "sup1",
        supplierName: "Fornecedor X",
        items: [],
        totalAmount: 35000,
        status: "pending",
        date: "2026-12-03",
        createdAt: "2026-12-03T10:00:00Z",
      },
    ];

    const statement = computeConsolidatedCashflowStatement({
      transactions,
      invoices,
      purchaseOrders,
      accounts,
      period: "2026-12",
    });

    expect(statement.realizedInflows).toBe(120000);
    expect(statement.realizedOutflows).toBe(40000);
    expect(statement.netRealizedCashflow).toBe(80000);
    expect(statement.confirmedReceivables).toBe(60000);
    expect(statement.confirmedPayables).toBe(35000);
  });

  it("produces 7, 15, 30, 60 and 90-day forecasts separating confirmed, predicted, and estimated flows", () => {
    const invoices: Invoice[] = [
      makeInvoice({
        id: "inv-7",
        dueDate: "2026-12-09",
        totalAmount: 100000,
        netTotal: 100000,
      }),
      makeInvoice({
        id: "inv-45",
        clientId: "c2",
        clientName: "Cliente B",
        dueDate: "2027-01-15",
        totalAmount: 200000,
        netTotal: 200000,
      }),
    ];

    const contracts: MaintenanceContract[] = [
      {
        id: "mc1",
        contractNumber: "CM-01",
        clientId: "c1",
        clientName: "Cliente A",
        title: "AVAC Mensal",
        status: "active",
        frequency: "monthly",
        startDate: "2026-11-01",
        endDate: "2027-11-01",
        monthlyValue: 50000,
        equipmentIds: [],
        checklistTemplate: [],
        slaHours: 24,
        createdAt: "2026-11-01T00:00:00Z",
        updatedAt: "2026-11-01T00:00:00Z",
      },
    ];

    const buckets = computeTreasuryForecastHorizons({
      currentCashBalance: 50000,
      transactions: [],
      invoices,
      maintenanceContracts: contracts,
      referenceDateStr: "2026-12-05",
    });

    expect(buckets.map((b) => b.horizonDays)).toEqual([7, 15, 30, 60, 90]);
    const h7 = buckets[0];
    const h30 = buckets[2];
    const h60 = buckets[3];
    expect(h7.confirmedInflows).toBe(100000);
    expect(h7.predictedInflows).toBe(0);
    expect(h30.predictedInflows).toBe(50000);
    expect(h60.confirmedInflows).toBe(300000);
    expect(h60.predictedInflows).toBe(100000);
  });

  it("evaluates cost-center budgets, approval thresholds, and enforces immutability on confirmed movements", () => {
    const budgets: ExpenseBudget[] = [
      {
        id: "b1",
        period: "2026-12",
        costCenter: "Assistência Técnica",
        budgetAmount: 100000,
        approvalThreshold: 60000,
        createdAt: "2026-12-01T00:00:00Z",
      },
    ];
    const txs: Transaction[] = [
      {
        id: "t1",
        type: "expense",
        description: "Compra peças",
        amount: 110000,
        date: "2026-12-03",
        category: "Material",
        costCenter: "Assistência Técnica",
        status: "completed",
      },
    ];

    const statuses = evaluateCostCenterBudgets(budgets, txs, "2026-12");
    expect(statuses[0].status).toBe("exceeded");
    expect(statuses[0].actualSpent).toBe(110000);

    const approvalCheck = checkExpenseApprovalRequirement({
      amount: 75000,
      costCenter: "Assistência Técnica",
      budgets,
    });
    expect(approvalCheck.requiresApproval).toBe(true);
    expect(approvalCheck.thresholdUsed).toBe(60000);

    const guard = guardConfirmedMovementMutation(txs[0]);
    expect(guard.allowedDirectMutation).toBe(false);

    const reversal = createReversalTransactionPayload(txs[0], "Lançamento duplicado", "Ana");
    expect(reversal.isReversal).toBe(true);
    expect(reversal.reversesTransactionId).toBe("t1");
    expect(reversal.type).toBe("income");
  });

  it("detects smart alerts: negative cash, overdue receivable, upcoming payable, duplicates, reconciliation divergence, and revenue drop", () => {
    const pos: PurchaseOrder[] = [
      {
        id: "po-big",
        supplierId: "s1",
        supplierName: "Sup",
        items: [],
        totalAmount: 150000,
        status: "pending",
        date: "2026-12-06",
        createdAt: "2026-12-05T10:00:00Z",
      },
    ];

    const forecasts = computeTreasuryForecastHorizons({
      currentCashBalance: 10000,
      transactions: [],
      purchaseOrders: pos,
      referenceDateStr: "2026-12-05",
    });

    const txs: Transaction[] = [
      {
        id: "prev-1",
        type: "income",
        description: "Contrato anterior",
        amount: 200000,
        date: "2026-10-20",
        category: "Serviços",
        status: "completed",
      },
      {
        id: "dup-1",
        type: "expense",
        description: "Combustível",
        amount: 10000,
        date: "2026-12-02",
        category: "Logística",
        status: "completed",
      },
      {
        id: "dup-2",
        type: "expense",
        description: "Combustível",
        amount: 10000,
        date: "2026-12-02",
        category: "Logística",
        status: "completed",
      },
      {
        id: "cur-rev",
        type: "income",
        description: "Diagnóstico",
        amount: 20000,
        date: "2026-12-03",
        category: "Serviços",
        status: "completed",
      },
    ];

    const invoices: Invoice[] = [
      makeInvoice({
        id: "inv-late",
        date: "2026-11-01",
        dueDate: "2026-11-15",
        status: "emitido",
        totalAmount: 40000,
        netTotal: 40000,
      }),
    ];

    const accounts: FinancialAccount[] = [
      {
        id: "conta_empresarial",
        name: "Conta Empresarial",
        type: "empresarial",
        currency: "AOA",
        status: "active",
        openingBalance: 0,
        currentBalance: 500000,
        isInternal: false,
      },
    ];

    const alerts = detectTreasurySmartAlerts({
      forecasts,
      budgetStatuses: [],
      transactions: txs,
      invoices,
      purchaseOrders: pos,
      accounts,
      calculatedAccountBalances: { conta_empresarial: { balance: 200000 } },
      referenceDateStr: "2026-12-05",
    });

    const types = new Set(alerts.map((a) => a.type));
    expect(types.has("negative_projected_cash")).toBe(true);
    expect(types.has("overdue_receivable")).toBe(true);
    expect(types.has("upcoming_payable")).toBe(true);
    expect(types.has("duplicate_transaction")).toBe(true);
    expect(types.has("bank_reconciliation_divergence")).toBe(true);
    expect(types.has("abnormal_revenue_drop")).toBe(true);
  });
});
