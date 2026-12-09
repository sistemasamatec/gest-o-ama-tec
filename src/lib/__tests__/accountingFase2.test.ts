import { describe, expect, it } from "vitest";
import type {
  AccountingPeriodLock,
  Client,
  CompanyInfo,
  Invoice,
  SupplierInvoice,
  Transaction,
} from "../../types";
import {
  computeTrialBalance,
  computeVatSummary,
  computeWithholdingSummary,
} from "../accountingFase1";
import {
  assertAccountingPeriodOpen,
  calculateSupplierInvoiceTotals,
  classifyAgingBucket,
  computeDaysOverdue,
  computePayablesAging,
  computeReceivablesAging,
  getPeriodFromDate,
  isAccountingPeriodClosed,
} from "../accountingFase2";

const exclusivityCompany: CompanyInfo = {
  name: "Ama Tec",
  nif: "5000000001",
  address: "Luanda",
  phone: "900000000",
  email: "info@amatec.ao",
  iban: "AO06000000000000000000001",
  bankName: "BAI",
  taxRegime: "exclusao",
};

const generalRegimeCompany: CompanyInfo = {
  ...exclusivityCompany,
  taxRegime: "geral",
};

describe("Fase 2 — Faturas de Fornecedores (Conta 32)", () => {
  it("respeita o regime 0% Exclusão por omissão e calcula retenção 6.5% corretamente", () => {
    const res = calculateSupplierInvoiceTotals({
      baseAmount: 100_000,
      hasRetention: true,
      companyInfo: exclusivityCompany,
    });

    expect(res.vatRate).toBe(0);
    expect(res.vatDeductibleAmount).toBe(0);
    expect(res.totalAmount).toBe(100_000);
    expect(res.retentionRate).toBe(6.5);
    expect(res.retentionAmount).toBe(6_500);
    expect(res.netPayableToSupplier).toBe(93_500);
    expect(res.paidAmount).toBe(0);
    expect(res.remainingBalance).toBe(93_500);
    expect(res.status).toBe("pendente");
  });

  it("calcula IVA dedutível 14%, liquidação parcial e total com limite no saldo", () => {
    const partial = calculateSupplierInvoiceTotals({
      baseAmount: 200_000,
      vatRate: 14,
      isVatDeductible: true,
      hasRetention: true,
      paidAmount: 100_000,
      companyInfo: generalRegimeCompany,
    });

    expect(partial.vatDeductibleAmount).toBe(28_000);
    expect(partial.totalAmount).toBe(228_000);
    expect(partial.retentionAmount).toBe(13_000);
    expect(partial.netPayableToSupplier).toBe(215_000);
    expect(partial.remainingBalance).toBe(115_000);
    expect(partial.status).toBe("pago_parcial");

    const overpaid = calculateSupplierInvoiceTotals({
      baseAmount: 200_000,
      vatRate: 14,
      hasRetention: false,
      paidAmount: 999_999,
      companyInfo: generalRegimeCompany,
    });

    expect(overpaid.paidAmount).toBe(228_000);
    expect(overpaid.remainingBalance).toBe(0);
    expect(overpaid.status).toBe("pago");
  });

  it("integra IVA dedutível, retenções e Balancete sem dupla contagem ao liquidar", () => {
    const supplierInvoices: SupplierInvoice[] = [
      {
        id: "si-1",
        supplierName: "Fornecedor Alpha",
        supplierNif: "5400001111",
        invoiceNumber: "FT F/2026/001",
        issueDate: "2026-04-10",
        dueDate: "2026-04-25",
        category: "Serviços Técnicos",
        expenseNature: "servico",
        baseAmount: 100_000,
        vatRate: 14,
        vatDeductibleAmount: 14_000,
        isVatDeductible: true,
        hasRetention: true,
        retentionRate: 6.5,
        retentionAmount: 6_500,
        totalAmount: 114_000,
        netPayableToSupplier: 107_500,
        paidAmount: 50_000,
        remainingBalance: 57_500,
        status: "pago_parcial",
      },
      {
        id: "si-2",
        supplierName: "Equipamentos Beta",
        invoiceNumber: "FT F/2026/002",
        issueDate: "2026-04-12",
        dueDate: "2026-04-30",
        category: "Equipamento Informático",
        expenseNature: "imobilizado",
        baseAmount: 50_000,
        vatRate: 14,
        vatDeductibleAmount: 7_000,
        isVatDeductible: true,
        hasRetention: false,
        retentionRate: 0,
        retentionAmount: 0,
        totalAmount: 57_000,
        netPayableToSupplier: 57_000,
        paidAmount: 0,
        remainingBalance: 57_000,
        status: "pendente",
      },
      {
        id: "si-annulled",
        supplierName: "Anulada Lda",
        invoiceNumber: "FT F/2026/999",
        issueDate: "2026-04-15",
        dueDate: "2026-04-30",
        category: "Outros",
        baseAmount: 999_000,
        vatRate: 14,
        vatDeductibleAmount: 139_860,
        isVatDeductible: true,
        hasRetention: true,
        retentionRate: 6.5,
        retentionAmount: 64_935,
        totalAmount: 1_138_860,
        netPayableToSupplier: 1_073_925,
        paidAmount: 0,
        remainingBalance: 0,
        status: "anulado",
      },
    ];

    const transactions: Transaction[] = [
      {
        id: "tx-si-pay-1",
        type: "expense",
        amount: -50_000,
        date: "2026-04-20",
        category: "Serviços Técnicos",
        description: "Liquidação parcial FT F/2026/001",
        sourceType: "supplier_invoice",
        sourceId: "si-1",
        supplierInvoiceId: "si-1",
        status: "completed",
      },
    ];

    const vat = computeVatSummary([], transactions, generalRegimeCompany, "2026-04", supplierInvoices);
    expect(vat.ivaDedutivel).toBe(21_000);
    expect(vat.compras).toBe(150_000);

    const wh = computeWithholdingSummary([], transactions, "2026-04", supplierInvoices);
    expect(wh.retencoesATerceiros).toBe(6_500);
    expect(wh.expenseRetentionCount).toBe(1);

    const tb = computeTrialBalance([], transactions, [], generalRegimeCompany, "2026-04", supplierInvoices);
    // Débitos === Créditos na partida dobrada
    expect(Math.abs(tb.totals.periodDebit - tb.totals.periodCredit)).toBeLessThan(0.01);
    expect(Math.abs(tb.totals.saldoAcumuladoDevedor - tb.totals.saldoAcumuladoCredor)).toBeLessThan(0.01);

    const acct62 = tb.rows.find((r) => r.code === "62");
    const acct11 = tb.rows.find((r) => r.code === "11");
    const acct32 = tb.rows.find((r) => r.code === "32");
    const acct352 = tb.rows.find((r) => r.code === "35.2");
    const acct354 = tb.rows.find((r) => r.code === "35.4");
    const acct43 = tb.rows.find((r) => r.code === "43");

    expect(acct62?.periodDebit).toBe(100_000);
    expect(acct11?.periodDebit).toBe(50_000);
    expect(acct352?.periodDebit).toBe(21_000);
    expect(acct354?.periodCredit).toBe(6_500);
    // Fornecedores: 107.500 + 57.000 = 164.500 crédito - 50.000 pago = 114.500 saldo credor em aberto
    expect(acct32?.saldoAcumuladoCredor).toBe(114_500);
    expect(acct43?.periodCredit).toBe(50_000);
  });
});

describe("Fase 2 — Mapa de Antiguidade de Saldos (Aging)", () => {
  it("classifica corretamente todas as faixas de dias vencidos", () => {
    expect(computeDaysOverdue("2026-05-10", "2026-05-01")).toBe(-9);
    expect(classifyAgingBucket(-9)).toBe("a_vencer");
    expect(classifyAgingBucket(0)).toBe("a_vencer");
    expect(classifyAgingBucket(1)).toBe("d1_30");
    expect(classifyAgingBucket(30)).toBe("d1_30");
    expect(classifyAgingBucket(31)).toBe("d31_60");
    expect(classifyAgingBucket(60)).toBe("d31_60");
    expect(classifyAgingBucket(61)).toBe("d61_90");
    expect(classifyAgingBucket(90)).toBe("d61_90");
    expect(classifyAgingBucket(91)).toBe("d90_plus");
  });

  it("calcula Aging de Contas a Receber com notas de crédito, pagamentos parciais e exclusão de proformas", () => {
    const clients: Client[] = [
      {
        id: "c1",
        name: "Empresa A",
        nif: "5001111111",
        phone: "923000001",
        email: "a@empresa.ao",
        whatsapp: "923000001",
        clientType: "empresa",
        province: "Luanda",
        neighborhood: "Maianga",
        address: "Luanda",
        createdAt: "2026-01-01",
      },
      {
        id: "c2",
        name: "Empresa B",
        nif: "5002222222",
        phone: "923000002",
        email: "b@empresa.ao",
        whatsapp: "923000002",
        clientType: "empresa",
        province: "Luanda",
        neighborhood: "Maianga",
        address: "Luanda",
        createdAt: "2026-01-01",
      },
    ];

    const invoices: Invoice[] = [
      {
        id: "inv-future",
        invoiceNumber: "FT 2026/01",
        clientId: "c1",
        clientName: "Empresa A",
        date: "2026-05-01",
        dueDate: "2026-05-20",
        status: "pendente",
        items: [],
        subtotal: 50_000,
        taxAmount: 0,
        totalAmount: 50_000,
      },
      {
        id: "inv-45d",
        invoiceNumber: "FT 2026/02",
        clientId: "c1",
        clientName: "Empresa A",
        date: "2026-03-01",
        dueDate: "2026-03-17",
        status: "pendente",
        items: [],
        subtotal: 100_000,
        taxAmount: 0,
        totalAmount: 100_000,
        retentionAmount: 6_500, // líquido esperado = 93.500
      },
      {
        id: "nc-inv-45d",
        invoiceNumber: "NC 2026/01",
        invoiceType: "Nota de Crédito",
        clientId: "c1",
        clientName: "Empresa A",
        date: "2026-03-20",
        status: "pago",
        items: [],
        subtotal: 13_500,
        taxAmount: 0,
        totalAmount: 13_500,
        refInvoiceId: "inv-45d",
      } as any,
      {
        id: "inv-95d",
        invoiceNumber: "FT 2026/03",
        clientId: "c2",
        clientName: "Empresa B",
        date: "2026-01-10",
        dueDate: "2026-01-20",
        status: "parcialmente_paga" as any,
        items: [],
        subtotal: 80_000,
        taxAmount: 0,
        totalAmount: 80_000,
        paidAmount: 20_000,
      } as any,
      {
        id: "pp-ignored",
        invoiceNumber: "PP 2026/01",
        invoiceType: "Pro forma",
        clientId: "c2",
        date: "2026-01-01",
        dueDate: "2026-01-05",
        status: "pendente",
        items: [],
        subtotal: 500_000,
        taxAmount: 0,
        totalAmount: 500_000,
      },
    ];

    const report = computeReceivablesAging(invoices, clients, "2026-05-01");
    // Empresa A: 50.000 (a_vencer) + (93.500 - 13.500 = 80.000 em d31_60 pois 17/03 -> 01/05 = 45 dias)
    // Empresa B: 80.000 - 20.000 = 60.000 em d90_plus (20/01 -> 01/05 = 101 dias)
    expect(report.buckets.a_vencer).toBe(50_000);
    expect(report.buckets.d31_60).toBe(80_000);
    expect(report.buckets.d90_plus).toBe(60_000);
    expect(report.buckets.total).toBe(190_000);
    expect(report.buckets.overdueTotal).toBe(140_000);
    expect(report.totalDocuments).toBe(3);
    expect(report.overdueDocuments).toBe(2);
  });

  it("calcula Aging de Contas a Pagar a partir de faturas de fornecedores em aberto", () => {
    const supplierInvoices: SupplierInvoice[] = [
      {
        id: "si-1",
        supplierName: "Fornecedor 15d",
        invoiceNumber: "F1",
        issueDate: "2026-04-01",
        dueDate: "2026-04-16",
        category: "Serviços",
        baseAmount: 40_000,
        vatRate: 0,
        vatDeductibleAmount: 0,
        hasRetention: false,
        retentionRate: 0,
        retentionAmount: 0,
        totalAmount: 40_000,
        netPayableToSupplier: 40_000,
        paidAmount: 10_000,
        remainingBalance: 30_000,
        status: "pago_parcial",
      },
      {
        id: "si-paid",
        supplierName: "Fornecedor Liquidado",
        invoiceNumber: "F2",
        issueDate: "2026-03-01",
        dueDate: "2026-03-10",
        category: "Serviços",
        baseAmount: 50_000,
        vatRate: 0,
        vatDeductibleAmount: 0,
        hasRetention: false,
        retentionRate: 0,
        retentionAmount: 0,
        totalAmount: 50_000,
        netPayableToSupplier: 50_000,
        paidAmount: 50_000,
        remainingBalance: 0,
        status: "pago",
      },
    ];

    const report = computePayablesAging(supplierInvoices, "2026-05-01");
    expect(report.buckets.d1_30).toBe(30_000);
    expect(report.buckets.total).toBe(30_000);
    expect(report.totalDocuments).toBe(1);
  });
});

describe("Fase 2 — Bloqueio de Períodos Contabilísticos", () => {
  const locks: AccountingPeriodLock[] = [
    { id: "amatec_2026-03", period: "2026-03", status: "closed", closedBy: "Admin" },
    { id: "amatec_2026-04", period: "2026-04", status: "open" },
  ];

  it("extrai YYYY-MM de diferentes formatos e valida períodos fechados", () => {
    expect(getPeriodFromDate("2026-03-15")).toBe("2026-03");
    expect(getPeriodFromDate("2026-03-15T14:30:00Z")).toBe("2026-03");
    expect(getPeriodFromDate("2026-03")).toBe("2026-03");

    expect(isAccountingPeriodClosed("2026-03-28", locks)).toBe(true);
    expect(isAccountingPeriodClosed("2026-04-02", locks)).toBe(false);
    expect(isAccountingPeriodClosed("2026-05-01", locks)).toBe(false);

    expect(() =>
      assertAccountingPeriodOpen("2026-03-10", locks, "emitir fatura"),
    ).toThrow(/2026-03/);

    expect(() =>
      assertAccountingPeriodOpen("2026-04-10", locks, "emitir fatura"),
    ).not.toThrow();
  });
});
