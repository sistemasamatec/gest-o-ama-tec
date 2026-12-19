import { describe, it, expect } from "vitest";
import {
  buildExpenseCategoryBreakdown,
  buildMonthlyFinanceSeries,
  computeExecutiveSummaryKPIs,
  computeGoalsOverview,
  computePaymentChannelSummaries,
} from "../financeAnalytics";
import {
  buildBranchSummaries,
  doesTabMatchSearch,
  normalizeSidebarSearch,
} from "../sidebarHelpers";
import type { Branch, FinancialGoal, Invoice, Transaction } from "../../types";

describe("financeAnalytics", () => {
  const sampleTransactions: Transaction[] = [
    {
      id: "t1",
      type: "income",
      amount: 300000,
      date: "2026-11-10",
      category: "Serviços",
      description: "Reparação Servidor",
      paymentMethod: "Multicaixa Express",
      accountId: "conta_empresarial",
      status: "completed",
    },
    {
      id: "t2",
      type: "expense",
      amount: 100000,
      date: "2026-11-12",
      category: "Peças & Stock",
      description: "Compra SSD NVMe",
      paymentMethod: "Transferência Bancária",
      accountId: "conta_empresarial",
      status: "completed",
    },
    {
      id: "t3",
      type: "income",
      amount: 200000,
      date: "2026-12-02",
      category: "Vendas",
      description: "Venda POS",
      paymentMethod: "Dinheiro em espécie",
      accountId: "conta_gestao_operacional",
      status: "completed",
    },
    {
      id: "t4",
      type: "expense",
      amount: 50000,
      date: "2026-12-03",
      category: "Energia & Internet",
      description: "Internet Fibra",
      paymentMethod: "TPA",
      accountId: "conta_empresarial",
      status: "completed",
    },
    {
      id: "t5_pending_ignored",
      type: "expense",
      amount: 999999,
      date: "2026-12-03",
      category: "Peças & Stock",
      description: "Pendente",
      status: "pending",
    },
    {
      id: "t6_transfer",
      type: "transfer_out",
      amount: 80000,
      date: "2026-12-03",
      category: "Transferência Interna",
      description: "Reforço Banco",
      status: "completed",
    },
  ];

  const sampleInvoices: Invoice[] = [
    {
      id: "inv1",
      invoiceNo: "FT 2026/001",
      clientId: "c1",
      clientName: "Cliente A",
      date: "2026-12-02",
      totalAmount: 200000,
      status: "pago",
      items: [],
    } as unknown as Invoice,
  ];

  it("aggregates monthly income, expense and net series excluding pending & internal transfers", () => {
    const refDate = new Date(2026, 11, 4); // Dec 2026
    const series = buildMonthlyFinanceSeries(sampleTransactions, sampleInvoices, 3, refDate);
    expect(series).toHaveLength(3);

    const nov = series.find((p) => p.key === "2026-11");
    const dec = series.find((p) => p.key === "2026-12");

    expect(nov?.income).toBe(300000);
    expect(nov?.expense).toBe(100000);
    expect(nov?.net).toBe(200000);

    expect(dec?.income).toBe(200000);
    expect(dec?.expense).toBe(50000);
    expect(dec?.net).toBe(150000);
    expect(dec?.sales).toBe(200000);
  });

  it("computes expense breakdown percentages summing to 100%", () => {
    const breakdown = buildExpenseCategoryBreakdown(sampleTransactions, 5);
    expect(breakdown).toHaveLength(2);
    expect(breakdown[0].name).toBe("Peças & Stock");
    expect(breakdown[0].value).toBe(100000);
    expect(breakdown[1].name).toBe("Energia & Internet");
    expect(breakdown[1].value).toBe(50000);

    const totalPct = breakdown.reduce((s, b) => s + b.percentage, 0);
    expect(Math.round(totalPct)).toBe(100);
  });

  it("computes executive KPIs and month-over-month deltas", () => {
    const refDate = new Date(2026, 11, 4);
    const kpis = computeExecutiveSummaryKPIs(sampleTransactions, sampleInvoices, undefined, refDate);
    expect(kpis.totalIncome).toBe(500000);
    expect(kpis.totalExpenses).toBe(150000);
    expect(kpis.netBalance).toBe(350000);
    expect(kpis.operatingMarginPct).toBe(70);
    expect(kpis.transfersCount).toBe(1);
    expect(kpis.transfersTotal).toBe(80000);
  });

  it("excludes orphaned reversed originals and respects explicit lower stats.totalRevenue", () => {
    const refDate = new Date(2026, 11, 16);
    const txsWithOrphanReversal: Transaction[] = [
      ...sampleTransactions,
      {
        id: "t_orphan_orig",
        type: "income",
        amount: 150000,
        date: "2026-12-15",
        category: "Vendas",
        description: "Venda bomba errada",
        accountId: "conta_empresarial",
      },
      {
        id: "t_orphan_rev",
        type: "expense",
        amount: 150000,
        date: "2026-12-16",
        category: "Estorno",
        description: "[ESTORNO] Venda bomba errada",
        accountId: "conta_empresarial",
        originalTransactionId: "t_orphan_orig",
      },
    ];
    const kpis = computeExecutiveSummaryKPIs(txsWithOrphanReversal, sampleInvoices, undefined, refDate);
    expect(kpis.totalIncome).toBe(500000);
    expect(kpis.monthlyIncome).toBe(200000);

    const kpisWithStats = computeExecutiveSummaryKPIs(
      txsWithOrphanReversal,
      sampleInvoices,
      { totalRevenue: 0, monthlyRevenue: 0, monthlyExpenses: 50000 },
      refDate,
    );
    expect(kpisWithStats.totalIncome).toBe(0);
    expect(kpisWithStats.monthlyIncome).toBe(0);
  });

  it("summarizes payment channels accurately", () => {
    const channels = computePaymentChannelSummaries(sampleTransactions);
    const express = channels.find((c) => c.id === "express");
    const transfer = channels.find((c) => c.id === "transferencia");
    const tpa = channels.find((c) => c.id === "tpa");
    const cash = channels.find((c) => c.id === "dinheiro");

    expect(express?.income).toBe(300000);
    expect(transfer?.expense).toBe(100000);
    expect(tpa?.expense).toBe(50000);
    expect(cash?.income).toBe(200000);
  });

  it("computes goals overview progress and completion count", () => {
    const goals: FinancialGoal[] = [
      { id: "g1", title: "Reserva Fiscal", costCenter: "Fiscal", currentAmount: 500000, targetAmount: 1000000 },
      { id: "g2", title: "Ferramentas", costCenter: "Oficina", currentAmount: 400000, targetAmount: 400000 },
    ];
    const overview = computeGoalsOverview(goals);
    expect(overview.totalCurrent).toBe(900000);
    expect(overview.totalTarget).toBe(1400000);
    expect(overview.completedCount).toBe(1);
    expect(overview.activeCount).toBe(2);
    expect(overview.overallPercentage).toBeCloseTo(64.3, 1);
  });
});

describe("sidebarHelpers", () => {
  it("normalizes Portuguese diacritics and matches module submenus", () => {
    expect(normalizeSidebarSearch("Definições")).toBe("definicoes");
    expect(
      doesTabMatchSearch(
        { id: "finance", label: "Financeiro", section: "BUKULU" },
        "Gestão",
        "metas",
      ),
    ).toBe(true);
    expect(
      doesTabMatchSearch(
        { id: "settings", label: "Definições", section: "KATUKESA" },
        "Sistema",
        "auditoria",
      ),
    ).toBe(true);
  });

  it("counts active branch records across orders and transactions", () => {
    const branches: Branch[] = [
      { id: "b1", name: "Sede Luanda", code: "LDA", status: "active", isMain: true } as Branch,
      { id: "b2", name: "Benguela", code: "BGL", status: "inactive", isMain: false } as Branch,
    ];
    const summaries = buildBranchSummaries(
      branches,
      [{ branchId: "b1" }, { branchId: "b1" }],
      [{ branchId: "b1" }],
    );
    expect(summaries).toHaveLength(1);
    expect(summaries[0].recordCount).toBe(3);
  });
});
